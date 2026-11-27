const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const handler = async (event) => {
  const claims = event.requestContext?.authorizer?.jwt?.claims;
  if (!claims) {
    return json(401, { error: "Unauthorized" });
  }
  return json(200, {
    userId: claims.sub,
    username: claims["cognito:username"] ?? null,
    email: claims.email ?? null,
    emailVerified: claims.email_verified === "true",
  });
};