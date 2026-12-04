import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../../components/AuthLayout';
import { PasswordStrength } from '../../components/PasswordStrength';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth';
import { evaluatePasswordPolicy } from '../../utils/validation';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();

  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!token.trim()) {
      setError('Reset token is required.');
      return;
    }

    const policy = evaluatePasswordPolicy(newPassword);
    if (!policy.isValid) {
      setError(
        'New password must be 12–128 characters and include at least 3 character types.',
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await authService.resetPassword({
        token: token.trim(),
        newPassword,
      });
      setCompleted(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Unable to reset password. Check that your token is valid and unexpired.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Paste your reset token and choose a strong replacement password."
      footer={
        <>
          <span>
            Need a new token? <Link to="/forgot-password">Request password reset</Link>
          </span>
          <span>
            Back to <Link to="/login">Sign in</Link>
          </span>
        </>
      }
    >
      {completed ? (
        <div className="form-stack">
          <div className="alert alert-success" role="status">
            Your password has been updated. All previous sessions have been cleared.
          </div>
          <Link to="/login" className="btn btn-primary btn-full">
            Continue to sign in
          </Link>
        </div>
      ) : (
        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <div className="field">
            <label htmlFor="reset-token">Reset Token</label>
            <input
              id="reset-token"
              className="input mono"
              type="text"
              placeholder="Paste the token from your reset email"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="reset-password">New Password</label>
            <div className="input-wrap">
              <input
                id="reset-password"
                className="input input-with-toggle"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Minimum 12 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={submitting}
                required
              />
              <button
                type="button"
                className="input-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <PasswordStrength password={newPassword} />

          <div className="field">
            <label htmlFor="reset-confirm">Confirm New Password</label>
            <input
              id="reset-confirm"
              className="input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? 'Updating password…' : 'Reset password'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}

export default ResetPasswordPage;
