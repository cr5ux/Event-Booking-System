import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../../components/AuthLayout';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth';
import { validateEmail } from '../../utils/validation';

export function ForgetPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }

    setSubmitting(true);
    try {
      await authService.forgotPassword(email.trim().toLowerCase());
      setSent(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Unable to send reset request. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your registered email address and we will issue a password reset token."
      footer={
        <>
          <span>
            Already received a token? <Link to="/reset-password">Reset password</Link>
          </span>
          <span>
            Remembered it? <Link to="/login">Back to sign in</Link>
          </span>
        </>
      }
    >
      {sent ? (
        <div className="form-stack">
          <div className="alert alert-success" role="status">
            If an account exists for <strong>{email.trim().toLowerCase()}</strong>, a
            password reset token has been generated.
          </div>
          <Link to="/reset-password" className="btn btn-primary btn-full">
            Enter reset token
          </Link>
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={() => {
              setSent(false);
              setError(null);
            }}
          >
            Try another email
          </button>
        </div>
      ) : (
        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <div className="field">
            <label htmlFor="forgot-email">Email Address</label>
            <input
              id="forgot-email"
              className="input"
              type="email"
              autoComplete="email"
              placeholder="alex@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? 'Sending request…' : 'Send reset instructions'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}

export default ForgetPasswordPage;
