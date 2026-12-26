import { useState, type FormEvent } from 'react';
import type { AdminAuthStatus } from '../shared/types.ts';
import { loginAdmin, setupAdminPassword } from '../lib/api.ts';

interface AdminAuthGateProps {
  authStatus: AdminAuthStatus | null;
  loading: boolean;
  onAuthenticated: (token: string, status: AdminAuthStatus) => void;
  onBackToStore: () => void;
}

export function AdminAuthGate({
  authStatus,
  loading,
  onAuthenticated,
  onBackToStore,
}: AdminAuthGateProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSetup = authStatus?.mode === 'setup';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSetup) {
      if (password.trim().length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await setupAdminPassword(password);
        onAuthenticated(res.token, res.status);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to save password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginAdmin(password);
      onAuthenticated(res.token, res.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-5 py-16">
      <div className="w-full max-w-md bg-white border border-[#E2E0D9] p-8 sm:p-10">
        <p className="text-xs tracking-wide text-[#78756E] mb-3">Administrator Workspace</p>
        <h1 className="font-serif text-3xl text-[#181816] mb-2">
          {loading
            ? 'Checking access…'
            : isSetup
              ? 'Claim administrator access'
              : 'Sign in to Admin'}
        </h1>
        <p className="text-sm text-[#5C5A54] mb-8 leading-relaxed">
          {isSetup
            ? 'Create the initial password to secure inventory, category management, and order processing. This setup closes permanently once saved.'
            : authStatus?.mode === 'env'
              ? 'Enter the administrator passcode configured on the server.'
              : 'Enter your administrator password to manage hats, categories, and customer orders.'}
        </p>

        {!loading && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="p-3 bg-[#F6ECE9] border border-[#DFC2BA] text-sm text-[#7A3022]">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="admin-password" className="block text-xs text-[#5C5A54] mb-1.5">
                {isSetup ? 'New administrator password' : 'Password'}
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSetup ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full px-3 py-2.5 text-sm bg-[#F8F8F6] border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
              />
            </div>

            {isSetup && (
              <div>
                <label htmlFor="admin-password-confirm" className="block text-xs text-[#5C5A54] mb-1.5">
                  Confirm password
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3 py-2.5 text-sm bg-[#F8F8F6] border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Verifying…'
                : isSetup
                  ? 'Save Password & Enter'
                  : 'Sign In'}
            </button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-[#E2E0D9] flex items-center justify-between text-xs text-[#78756E]">
          <span>Session held in memory only</span>
          <button
            type="button"
            onClick={onBackToStore}
            className="text-[#181816] hover:underline underline-offset-4 cursor-pointer"
          >
            Return to store
          </button>
        </div>
      </div>
    </div>
  );
}
