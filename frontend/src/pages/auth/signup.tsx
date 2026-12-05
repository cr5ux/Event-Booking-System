import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../../components/AuthLayout';
import { PasswordStrength } from '../../components/PasswordStrength';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth';
import {
  evaluatePasswordPolicy,
  validateEmail,
  validateUsername,
} from '../../utils/validation';

export function SignupPage() {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Full name is required.');
      return;
    }

    const usernameError = validateUsername(username);
    if (usernameError) {
      setError(usernameError);
      return;
    }

    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }

    const policy = evaluatePasswordPolicy(password);
    if (!policy.isValid) {
      setError(
        'Password must be 12–128 characters and include at least 3 of: uppercase, lowercase, digit, or symbol.',
      );
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await authService.signup({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password,
        role: 'attendee',
      });

      navigate('/login', {
        replace: true,
        state: {
          signupSuccess: true,
          email: created.email,
        },
      });

    } catch (err) {

      if (err instanceof ApiError || err instanceof Error) {
        setError(err.message);
      } else {
        setError('Unable to complete registration. Please try again.');
      }

    } finally {

      setSubmitting(false);

    }
  };

  return (
    <AuthLayout
      title="Create attendee account"
      subtitle="Register to book tickets and manage your event passes."
      footer={
        <>
          <span>
            Hosting events? <Link to="/organizer/register">Register an organizer</Link>
          </span>
          <span>
            Already have an account? <Link to="/login">Sign in</Link>
          </span>
        </>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="signup-name">Full Name</label>
            <input
              id="signup-name"
              className="input"
              type="text"
              autoComplete="name"
              placeholder="Alex Mercer"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="signup-username">Username</label>
            <input
              id="signup-username"
              className="input"
              type="text"
              autoComplete="username"
              placeholder="alex.mercer"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={submitting}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="signup-email">Email Address</label>
          <input
            id="signup-email"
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

        <div className="field">
          <label htmlFor="signup-password">Password</label>
          <div className="input-wrap">
            <input
              id="signup-password"
              className="input input-with-toggle"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Minimum 12 characters"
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

        <PasswordStrength password={password} />

        <div className="field">
          <label htmlFor="signup-confirm">Confirm Password</label>
          <input
            id="signup-confirm"
            className="input"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}

export default SignupPage;
