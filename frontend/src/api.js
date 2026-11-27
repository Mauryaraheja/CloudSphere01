/**
 * src/api.js — the only place the app touches data.
 *
 * Every component gets its data through the functions exported here. They call the
 * CloudSphere backend (API Gateway HTTP API + Lambda + DynamoDB) and sign in through
 * Amazon Cognito. Return shapes are the same ones the old mock layer produced, so no
 * page or component had to change.
 *
 * Configuration (Vite env vars, see .env.example):
 *   VITE_API_BASE_URL          API Gateway address, no trailing slash needed
 *   VITE_COGNITO_CLIENT_ID     Cognito app client ID (no secret)
 *   VITE_COGNITO_REGION        defaults to ap-southeast-2
 */

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const COGNITO_CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID ?? '';
const COGNITO_REGION = import.meta.env.VITE_COGNITO_REGION ?? 'ap-southeast-2';
const COGNITO_URL = `https://cognito-idp.${COGNITO_REGION}.amazonaws.com/`;

const PROVIDERS = ['aws', 'azure', 'gcp'];
const THRESHOLD_KEYS = ['cpuThreshold', 'memoryThreshold', 'storageThreshold'];

// ---------------------------------------------------------------------------
// 401 handling: the auth context subscribes here and logs the user out.
// ---------------------------------------------------------------------------
const unauthorizedListeners = new Set();

export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Wraps a call: on a 401, notify listeners and rethrow so callers can stop. */
async function request(run) {
  try {
    return await run();
  } catch (err) {
    if (err?.status === 401) unauthorizedListeners.forEach((fn) => fn(err));
    throw err;
  }
}

const SESSION_EXPIRED = 'Your session has expired. Sign in again.';

// ---------------------------------------------------------------------------
// Session: Cognito tokens, kept in localStorage so a page refresh stays signed in.
//   idToken       sent to the API as "Authorization: Bearer <idToken>" (lives 1 hour)
//   refreshToken  used to get a new idToken without asking for the password again
//   expiresAt     when idToken expires, in ms since epoch
// ---------------------------------------------------------------------------
const SESSION_KEY = 'cs-session';
let session = readSession();

function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    const s = raw ? JSON.parse(raw) : null;
    return s?.idToken ? s : null;
  } catch {
    return null;
  }
}

function writeSession(next) {
  session = next;
  try {
    if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage blocked — session lasts for this tab only */
  }
}

// ---------------------------------------------------------------------------
// Cognito (called directly over HTTPS, so no extra npm package is needed)
// ---------------------------------------------------------------------------
async function cognito(target, body) {
  let res;
  try {
    res = await fetch(COGNITO_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-amz-json-1.1',
        'X-Amz-Target': `AWSCognitoIdentityProviderService.${target}`,
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Could not reach the sign-in service.', 503);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const type = String(data.__type ?? '').split('#').pop();
    const err = new ApiError(data.message || 'Sign-in failed', res.status);
    err.code = type;
    throw err;
  }
  return data;
}

function sessionFromAuthResult(result, previousRefreshToken) {
  return {
    idToken: result.IdToken,
    // A refresh call does not return a new refresh token, so keep the old one.
    refreshToken: result.RefreshToken ?? previousRefreshToken ?? null,
    expiresAt: Date.now() + (result.ExpiresIn ?? 3600) * 1000,
  };
}

let refreshing = null; // one refresh at a time, even if several calls need it together

function refreshSession() {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        if (!session?.refreshToken) throw new ApiError(SESSION_EXPIRED, 401);
        const data = await cognito('InitiateAuth', {
          AuthFlow: 'REFRESH_TOKEN_AUTH',
          ClientId: COGNITO_CLIENT_ID,
          AuthParameters: { REFRESH_TOKEN: session.refreshToken },
        });
        writeSession(sessionFromAuthResult(data.AuthenticationResult, session.refreshToken));
      } catch (err) {
        // Refresh token expired or revoked, or no way to refresh: the user must sign in again.
        if (err?.status === 503) throw err; // network problem, not a sign-out
        writeSession(null);
        throw new ApiError(SESSION_EXPIRED, 401);
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

/** A valid ID token, refreshing it first if it is about to expire. Throws a 401 if there is none. */
async function getIdToken() {
  if (!session) throw new ApiError(SESSION_EXPIRED, 401);
  if (Date.now() > session.expiresAt - 60_000) await refreshSession();
  return session.idToken;
}

// ---------------------------------------------------------------------------
// API calls
// ---------------------------------------------------------------------------
async function apiFetch(path, { method = 'GET', body } = {}) {
  const token = await getIdToken();
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Could not reach the CloudSphere server.', 503);
  }

  if (res.status === 401) {
    writeSession(null); // the server rejected the token, so it is no use any more
    throw new ApiError(SESSION_EXPIRED, 401);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  return data;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Resolves with nothing on success; throws an Error with a message on failure. */
export function login(email, password) {
  return request(async () => {
    let data;
    try {
      data = await cognito('InitiateAuth', {
        AuthFlow: 'USER_PASSWORD_AUTH',
        ClientId: COGNITO_CLIENT_ID,
        AuthParameters: { USERNAME: String(email).trim(), PASSWORD: password },
      });
    } catch (err) {
      // Use 400 (not 401) so a wrong password is a form error, not a "session expired" sign-out.
      if (err.code === 'NotAuthorizedException' || err.code === 'UserNotFoundException') {
        throw new ApiError('Incorrect email or password', 400);
      }
      if (err.code === 'UserNotConfirmedException') {
        throw new ApiError('This account has not been confirmed yet.', 400);
      }
      throw err;
    }
    if (!data.AuthenticationResult) {
      // e.g. NEW_PASSWORD_REQUIRED for a user created by an admin with a temporary password
      throw new ApiError('This account needs a password change before it can sign in.', 400);
    }
    writeSession(sessionFromAuthResult(data.AuthenticationResult));
  });
}

export function logout() {
  return request(async () => {
    writeSession(null);
  });
}

/** -> { userId, username, email, emailVerified } */
export function getProfile() {
  return request(() => apiFetch('/profile'));
}

/** -> { aws: {...}, azure: {...}, gcp: {...} } latest values per provider; providers with no data are left out */
export function getMetrics() {
  return request(async () => {
    const data = await apiFetch('/metrics');
    return Object.fromEntries(PROVIDERS.filter((p) => data?.[p]).map((p) => [p, data[p]]));
  });
}

/** -> [{ timestamp, cpu, memory, storage, ... }], oldest first, ~one point per minute */
export function getHistory(provider, hours) {
  return request(async () => {
    const qs = new URLSearchParams({ provider: String(provider).toLowerCase(), hours: String(hours) });
    const data = await apiFetch(`/history?${qs}`);
    return data.items;
  });
}

/** -> alerts, newest first. `provider` is optional. */
export function getAlerts(provider, limit = 20) {
  return request(async () => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (provider) qs.set('provider', String(provider).toLowerCase());
    const data = await apiFetch(`/alerts?${qs}`);
    return data.items;
  });
}

/** -> { cpuThreshold, memoryThreshold, storageThreshold } */
export function getSettings() {
  return request(async () => {
    const data = await apiFetch('/settings');
    return Object.fromEntries(THRESHOLD_KEYS.map((k) => [k, data[k]]));
  });
}

/** changes: one or more of the three thresholds. -> thresholds after the change */
export function updateSettings(changes) {
  return request(async () => {
    const body = {};
    for (const key of THRESHOLD_KEYS) {
      if (!(key in changes)) continue;
      const n = Number(changes[key]);
      if (!Number.isFinite(n) || n < 1 || n > 100) {
        throw new ApiError(`${key} must be a number from 1 to 100`, 422);
      }
      body[key] = n;
    }
    await apiFetch('/settings', { method: 'POST', body });
    // Read the values back so the page always shows what is really stored.
    return getSettings();
  });
}
