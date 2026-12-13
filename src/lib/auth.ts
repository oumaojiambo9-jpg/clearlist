import type { SessionState } from '../types/todo';

export interface AuthFieldErrors {
  identifier?: string;
  password?: string;
}

export async function getSession(signal: AbortSignal): Promise<SessionState | null> {
  const response = await fetch('/api/auth/session', { signal });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('Session unavailable');
  return response.json();
}

export async function authenticate(mode: 'login' | 'signup', identifier: string, password: string) {
  const response = await fetch('/api/auth/' + mode, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  if (response.ok) return { ok: true, session: await response.json() as SessionState } as const;
  const body: { error?: string; fieldErrors?: AuthFieldErrors } = await response.json();
  return { ok: false, ...body } as const;
}

export async function logout() {
  const response = await fetch('/api/auth/logout', { method: 'POST' });
  if (response.status !== 204) throw new Error('Logout failed');
}
