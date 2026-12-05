import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { PasswordStrength } from '../../components/PasswordStrength';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth';
import { evaluatePasswordPolicy } from '../../utils/validation';

export function ChangePasswordPage() {
  const { clearSession } = useAuth();
  const navigate = useNavigate();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!oldPassword) {
      setError('Current password is required.');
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
      setError('New passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await authService.changePassword({
        oldPassword,
        newPassword,
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('Password changed successfully. Please sign in again if your token rotated.');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          clearSession();
          navigate('/login', { replace: true });
          return;
        }
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Unable to update password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Security Settings</h1>
          <p>Rotate your account password and review password policy requirements.</p>
        </div>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Change Password</h2>
          <p className="card-subtitle">
            Changing your password revokes existing refresh tokens for your account.
          </p>

          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            {success && (
              <div className="alert alert-success" role="status">
                {success}
              </div>
            )}

            <div className="field">
              <label htmlFor="sec-old-password">Current Password</label>
              <div className="input-wrap">
                <input
                  id="sec-old-password"
                  className="input input-with-toggle"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  disabled={submitting}
                  required
                />
                <button
                  type="button"
                  className="input-toggle-btn"
                  onClick={() => setShowPasswords((prev) => !prev)}
                >
                  {showPasswords ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="field">
              <label htmlFor="sec-new-password">New Password</label>
              <input
                id="sec-new-password"
                className="input"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <PasswordStrength password={newPassword} />

            <div className="field">
              <label htmlFor="sec-confirm-password">Confirm New Password</label>
              <input
                id="sec-confirm-password"
                className="input"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Updating password…' : 'Update password'}
            </button>
          </form>
        </section>

        <section className="card">
          <h2 className="card-title">Protection Details</h2>
          <p className="card-subtitle">Active safeguards enforced by the backend.</p>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">Minimum Length</span>
              <span className="kv-val">12 characters</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Character Diversity</span>
              <span className="kv-val">At least 3 of 4 classes</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Lockout Threshold</span>
              <span className="kv-val">5 failed login attempts</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Token Storage</span>
              <span className="kv-val">HttpOnly Cookie</span>
            </div>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}

export default ChangePasswordPage;
