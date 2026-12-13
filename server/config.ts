export function databaseUrl(value: string | undefined): string {
  if (value && URL.canParse(value)) {
    const url = new URL(value);
    if (['postgres:', 'postgresql:'].includes(url.protocol) && url.hostname && url.pathname.length > 1) {
      return value;
    }
  }
  throw new Error('Set DATABASE_URL to a PostgreSQL URL with a host and database name.');
}

export const loginBodyLimit = 8192;
export const minPasswordLength = 6;

export function identifierError(identifier: string) {
  if (!identifier) return 'Enter your email or username.';
  if (identifier.length < 3) return 'Use at least 3 characters.';
  if (identifier.length > 254 || identifier.includes('\0')) return 'Invalid email or username.';
}

export function superadminCredentials(env: NodeJS.ProcessEnv) {
  const identifier = env.SUPERADMIN_USERNAME?.trim();
  const password = env.SUPERADMIN_PASSWORD;
  if (!identifier && !password) return null;
  if (!identifier || !password?.trim()) {
    throw new Error('Set both SUPERADMIN_USERNAME and SUPERADMIN_PASSWORD.');
  }
  if (identifierError(identifier)) {
    throw new Error('SUPERADMIN_USERNAME must be 3 to 254 characters.');
  }
  if (password.length < minPasswordLength || Buffer.byteLength(JSON.stringify({ identifier, password })) > loginBodyLimit) {
    throw new Error(`SUPERADMIN_PASSWORD must have at least ${minPasswordLength} characters and fit the login request limit.`);
  }
  return { identifier, normalizedIdentifier: identifier.toLowerCase(), password };
}
