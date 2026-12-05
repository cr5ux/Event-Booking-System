import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../../components/AuthLayout';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { getDashboardPath } from '../../utils/navigation';

interface LocationState {
  from?: string;
  signupSuccess?: boolean;
  email?: string;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;

  const [identifier, setIdentifier] = useState(state?.email ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier) {
      setError('Please enter your email address or username.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);

    try {
      const authenticated = await login({ identifier: trimmedIdentifier, password });
      // based on role if admin to admin dashboard , if attendee to attendee dashboard, if pos or scanner or organizer  to member dashboard
      const roleDashboard = getDashboardPath(authenticated.role);
      const destination =
        state?.from && state.from !== '/login' && state.from !== '/'
          ? state.from
          : roleDashboard;
      navigate(destination, { replace: true });

    } catch (err) 
    {
      if (err instanceof ApiError || err instanceof Error) {
        setError(err.message);
      } else {
        setError('Unable to sign in. Please check your credentials and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in with your email or username to access your account."
      footer={
        <>
          <span>
            New attendee? <Link to="/signup">Create an account</Link>
          </span>
          <span>
            Hosting events? <Link to="/organizer/register">Register an organizer</Link>
          </span>
          <span>
            Have a reset token? <Link to="/reset-password">Reset password</Link>
          </span>
        </>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {state?.signupSuccess && (
          <div className="alert alert-success" role="status">
            Account created successfully. Sign in with your new credentials.
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <div className="field">
          <label htmlFor="login-identifier">Email or Username</label>
          <input
            id="login-identifier"
            className="input"
            type="text"
            autoComplete="username"
            placeholder="alex@example.com or alex.dev"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div className="field">
          <div className="field-label-row">
            <label htmlFor="login-password">Password</label>
            <Link to="/forgot-password" className="field-hint">
              Forgot password?
            </Link>
          </div>
          <div className="input-wrap">
            <input
              id="login-password"
              className="input input-with-toggle"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

        <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  );
}

export default LoginPage;
