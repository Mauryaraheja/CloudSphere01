import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Wordmark } from '../components/Logo';
import { Spinner } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { MoonIcon, SunIcon } from '../components/Icons';

function Globe() {
  // Wireframe sphere: drawn, not imported. Rotates slowly by shifting meridians.
  const meridians = [0.15, 0.4, 0.65, 0.88];
  return (
    <svg viewBox="-110 -110 220 220" className="h-full w-full" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="0.6">
        <circle r="100" strokeWidth="1" />
        {[-75, -50, -25, 0, 25, 50, 75].map((y) => {
          const rx = Math.sqrt(100 * 100 - y * y);
          return <ellipse key={y} cy={y} rx={rx} ry={rx * 0.12} opacity={y === 0 ? 0.9 : 0.45} />;
        })}
        {meridians.map((m, i) => (
          <ellipse key={i} rx={100 * m} ry="100" opacity="0.55">
            <animate attributeName="rx" values={`${100 * m};${100 * (1 - m)};${100 * m}`} dur={`${18 + i * 3}s`} repeatCount="indefinite" />
          </ellipse>
        ))}
        <line x1="0" y1="-100" x2="0" y2="100" opacity="0.55" />
      </g>
      {[
        [-52, -38, 'AWS'],
        [46, 8, 'AZURE'],
        [-18, 58, 'GCP'],
      ].map(([x, y, t]) => (
        <g key={t} transform={`translate(${x} ${y})`}>
          <rect x="-2.5" y="-2.5" width="5" height="5" fill="currentColor" />
          <text x="7" y="3" fontSize="7" fontFamily="var(--font-mono)" fill="currentColor" letterSpacing="0.5">{t}</text>
        </g>
      ))}
    </svg>
  );
}

export default function Login() {
  const { status, login, notice, clearNotice } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (status === 'in') return <Navigate to={location.state?.from?.pathname || '/'} replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    clearNotice();
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Sign-in failed');
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Left: identity */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-fg p-10 text-bg lg:flex">
        <div className="relative">
          <Wordmark inverted />
        </div>
        <div className="pointer-events-none absolute -right-48 top-1/2 h-[620px] w-[620px] -translate-y-1/2 opacity-[0.28]">
          <Globe />
        </div>
        <div className="relative max-w-sm">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] opacity-60">Multi-cloud monitoring</p>
          <h2 className="mt-4 text-4xl font-semibold leading-[1.05] tracking-tight">
            Three clouds.
            <br />
            One place to watch them.
          </h2>
          <p className="mt-4 text-sm leading-relaxed opacity-70">
            CPU, memory and storage for AWS, Azure and GCP, checked against limits you set, with an alert the moment
            something crosses one.
          </p>
        </div>
        <dl className="relative grid max-w-sm grid-cols-3 border-t border-bg/20 pt-5 font-mono text-[11px]">
          {[['3', 'providers'], ['60s', 'refresh'], ['3', 'metrics']].map(([v, k]) => (
            <div key={k}>
              <dt className="sr-only">{k}</dt>
              <dd className="text-2xl font-medium">{v}</dd>
              <dd className="mt-1 uppercase tracking-wider opacity-60">{k}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Right: form */}
      <section className="flex flex-col px-4 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <span className="lg:invisible"><Wordmark /></span>
          <button
            type="button"
            onClick={toggle}
            className="flex h-8 w-8 items-center justify-center border border-line text-muted hover:border-fg hover:text-fg"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <div className="eyebrow mb-3">Sign in</div>
          <h1 className="text-3xl font-semibold tracking-tight">Welcome back.</h1>
          <p className="mt-2 text-sm text-muted">Use your CloudSphere account to see your providers.</p>

          {notice && !error && (
            <p role="status" className="mt-6 border-l-2 border-warn bg-surface px-3 py-2 text-sm">
              {notice}
            </p>
          )}

          <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field"
                placeholder="you@company.com"
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium">Password</label>
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-fg"
                  aria-controls="password"
                  aria-pressed={showPassword}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field"
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? 'login-error' : 'pw-hint'}
              />
              <p id="pw-hint" className="mt-1.5 text-xs text-muted">At least 6 characters.</p>
            </div>

            {error && (
              <p id="login-error" role="alert" className="flex items-start gap-2 text-sm text-crit">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-crit" aria-hidden="true" />
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-primary h-11 w-full" disabled={submitting || !email || !password}>
              {submitting ? (<><Spinner /> Signing in…</>) : 'Sign in'}
            </button>
          </form>

          <p className="mt-8 border-t border-dashed border-line pt-4 font-mono text-[11px] leading-relaxed text-muted">
            AWS metrics are live from CloudWatch. Azure and GCP are simulated.
          </p>
        </div>
      </section>
    </div>
  );
}
