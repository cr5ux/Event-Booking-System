import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { useAuth } from '../../hooks/useAuth';
import { authService } from '../../services/auth';
import { organizerService } from '../../services/organizer';
import type { HealthResponse } from '../../types/api';
import type { Role } from '../../types/user';
import { getDashboardPath } from '../../utils/navigation';

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: 'Platform administration and oversight across organizations.',
  organizer:
    'Manage organization users, provision POS and Scanner staff, and oversee event operations.',
  attendee: 'Browse events, purchase tickets, and manage your account security.',
  pos: 'Point-of-sale counter operator for on-site ticket issuance.',
  scanner: 'Gate check-in operator for scanning and validating attendee QR tickets.',
};

export function DashboardPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [organizationName, setOrganizationName] = useState<string>('');

  useEffect(() => {
    let active = true;
    authService
      .checkHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth({ status: 'unavailable', database: 'disconnected' });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.organizerID) return;
    let active = true;
    organizerService
      .listOrganizers()
      .then((list) => {
        if (!active) return;
        const matched = list.find((o) => o.id === user.organizerID);
        if (matched) setOrganizationName(matched.name);
      })
      .catch(() => {
        // Leave organization name blank if fetch fails
      });
    return () => {
      active = false;
    };
  }, [user?.organizerID]);

  if (!user) return null;

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Account Overview</h1>
          <p>Signed in to the Event Booking &amp; Ticketing workspace.</p>
        </div>
        {health && (
          <span className={`status-pill ${health.status === 'ok' ? 'ok' : 'down'}`}>
            <span className="status-dot" />
            API {health.status === 'ok' ? 'Healthy' : 'Unavailable'} · DB {health.database}
          </span>
        )}
      </div>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Authenticated Session</h2>
          <p className="card-subtitle">
            Identity details returned by your active cookie-backed session.
          </p>

          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">Username</span>
              <span className="kv-val">@{user.userName}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Email</span>
              <span className="kv-val">{user.email}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Role</span>
              <span className="kv-val">
                <span className={`badge badge-role-${user.role}`}>{user.role}</span>
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Organization</span>
              <span className="kv-val">{organizationName || '—'}</span>
            </div>
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">Role Capabilities</h2>
          <p className="card-subtitle">{ROLE_DESCRIPTIONS[user.role]}</p>

          <div className="form-stack">
            <div className="alert alert-info">
              <span>
                Your session uses HttpOnly <code>accessToken</code> and{' '}
                <code>refreshToken</code> cookies managed by the Go backend.
              </span>
            </div>

            <Link to={getDashboardPath(user.role)} className="btn btn-primary">
              Open Role Dashboard
            </Link>

            <Link to="/organizers" className="btn btn-secondary">
              Browse Organizers Directory
            </Link>

            <Link to="/security" className="btn btn-secondary">
              Update account password
            </Link>

            {user.role === 'attendee' && (
              <Link to="/my-tickets" className="btn btn-secondary">
                My Tickets &amp; Bookings
              </Link>
            )}

            {user.role === 'admin' && (
              <>
                <Link to="/admin/events" className="btn btn-secondary">
                  Platform Events &amp; Gate Scans
                </Link>
                <Link to="/admin/users" className="btn btn-secondary">
                  Platform Users Directory
                </Link>
                <Link to="/tickets" className="btn btn-secondary">
                  Tickets &amp; Payments Overview
                </Link>
              </>
            )}

            {user.role === 'pos' && (
              <Link to="/pos" className="btn btn-secondary">
                Open POS Counter
              </Link>
            )}

            {user.role === 'scanner' && (
              <Link to="/scanner" className="btn btn-secondary">
                Open Gate Scanner
              </Link>
            )}

            {user.role === 'organizer' && (
              <>
                <Link to="/events" className="btn btn-secondary">
                  Manage Events
                </Link>
                <Link to="/tickets" className="btn btn-secondary">
                  Tickets &amp; Payments
                </Link>
                <Link to="/organization" className="btn btn-secondary">
                  Organization &amp; Members
                </Link>
                <Link to="/users" className="btn btn-secondary">
                  Open Users &amp; Staff Directory
                </Link>
              </>
            )}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}

export default DashboardPage;
