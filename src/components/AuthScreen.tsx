import { useState, type FormEvent } from 'react';
import { CheckSquare, Eye, EyeOff } from 'lucide-react';
import { authenticate, type AuthFieldErrors } from '../lib/auth';
import type { SessionState } from '../types/todo';

export function AuthScreen({ onSuccess }: { onSuccess: (session: SessionState) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setFormError(null);
    setFieldErrors({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      const result = await authenticate(mode, identifier, password);
      if (result.ok) {
        onSuccess(result.session);
      } else {
        setFormError(result.error ?? null);
        setFieldErrors(result.fieldErrors ?? {});
      }
    } catch {
      setFormError('Could not reach Clearlist. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:grid lg:grid-cols-12">
      <section className="lg:col-span-6 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 px-6 py-10 sm:px-12 lg:px-16 lg:py-16 flex flex-col">
        <div className="max-w-md">
          <div className="flex items-center gap-2.5">
            <CheckSquare className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
            <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Clearlist
            </span>
          </div>

          <h1 className="mt-8 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
            Keep your day clear, one list at a time.
          </h1>
        </div>
      </section>

      <main className="lg:col-span-6 flex items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              disabled={submitting}
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`flex-1 py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              disabled={submitting}
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`flex-1 py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign up
            </button>
          </div>

          <div className="mt-6">
            <h2 className="text-xl font-semibold text-slate-900">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {mode === 'login'
                ? 'Enter your credentials to open your lists.'
                : 'Sign up with an email or username and password.'}
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="auth-identifier"
                className="block text-sm font-medium text-slate-700"
              >
                Email or username
              </label>
              <input
                id="auth-identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                aria-invalid={Boolean(fieldErrors.identifier)}
                aria-describedby={fieldErrors.identifier ? 'auth-identifier-error' : undefined}
                placeholder="alex@example.com or alex"
                className={`mt-1.5 w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
                  fieldErrors.identifier ? 'border-red-400 bg-red-50/40' : 'border-slate-300 bg-white'
                }`}
              />
              {fieldErrors.identifier && (
                <p id="auth-identifier-error" className="mt-1.5 text-xs text-red-600">
                  {fieldErrors.identifier}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                  className={`w-full rounded-lg border pl-3.5 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
                    fieldErrors.password ? 'border-red-400 bg-red-50/40' : 'border-slate-300 bg-white'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 rounded-md focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p id="auth-password-error" className="mt-1.5 text-xs text-red-600">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              {submitting
                ? mode === 'login'
                  ? 'Logging in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Log in'
                  : 'Create account'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
