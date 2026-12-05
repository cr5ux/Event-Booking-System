import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../../components/AuthLayout';
import { PasswordStrength } from '../../components/PasswordStrength';
import { ApiError } from '../../services/api';
import { organizerService } from '../../services/organizer';
import {
  evaluatePasswordPolicy,
  validateEmail,
  validateUsername,
} from '../../utils/validation';

export function OrganizerSignupPage() {
  const navigate = useNavigate();

  const [companyName, setCompanyName] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [description, setDescription] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!companyName.trim()) {
      setError('Company / organization name is required.');
      return;
    }

    if (!name.trim()) {
      setError('Organizer full name is required.');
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
      await organizerService.registerOrganizer({
        company_name: companyName.trim(),
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password,
        description: description.trim(),
      });

      navigate('/login', {
        replace: true,
        state: {
          signupSuccess: true,
          email: email.trim().toLowerCase(),
        },
      });
    } catch (err) {
      if (err instanceof ApiError || err instanceof Error) {
        setError(err.message);
      } else {
        setError('Unable to register organizer. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Register an organizer"
      subtitle="Create an organization workspace and owner account to publish events and manage staff."
      footer={
        <>
          <span>
            Attending an event? <Link to="/signup">Create attendee account</Link>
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

        <div className="field">
          <label htmlFor="org-signup-company">Organization / Company Name</label>
          <input
            id="org-signup-company"
            className="input"
            type="text"
            placeholder="Acme Live Events"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="org-signup-name">Organizer Name (Person)</label>
            <input
              id="org-signup-name"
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
            <label htmlFor="org-signup-username">Username</label>
            <input
              id="org-signup-username"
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
          <label htmlFor="org-signup-email">Email Address</label>
          <input
            id="org-signup-email"
            className="input"
            type="email"
            autoComplete="email"
            placeholder="alex@acme.org"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="org-signup-description">Organization Description</label>
          <textarea
            id="org-signup-description"
            className="textarea"
            placeholder="Concerts, conferences, and live workshops."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="field">
          <label htmlFor="org-signup-password">Password</label>
          <div className="input-wrap">
            <input
              id="org-signup-password"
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
          <label htmlFor="org-signup-confirm">Confirm Password</label>
          <input
            id="org-signup-confirm"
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
          {submitting ? 'Creating organizer…' : 'Create organizer account'}
        </button>
      </form>
    </AuthLayout>
  );
}

export default OrganizerSignupPage;
