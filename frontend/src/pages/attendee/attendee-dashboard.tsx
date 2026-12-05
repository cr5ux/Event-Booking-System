import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth';
import { organizerService } from '../../services/organizer';
import type { HealthResponse } from '../../types/api';
import type { Organizer } from '../../types/organizer';

export function AttendeeDashboardPage() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedOrganizer, setSelectedOrganizer] = useState<Organizer | null>(null);

  useEffect(() => {

    let active = true;

    authService .checkHealth()
        .then((res) => {
          if (active) setHealth(res);
        })
        .catch(() => {
          if (active) setHealth({ status: 'unavailable', database: 'disconnected' });
        });
        
    return () => {
      active = false;
    };
  }, [refreshTick]);

  useEffect(() => {
    let active = true;

    organizerService.listOrganizers()
          .then((list) => {
            if (!active) return;
            setOrganizers(list);
            setError(null);
          })
      .catch((err: unknown) => {

        if (!active) return;

        if (err instanceof ApiError && err.status === 401) {
          clearSession();
          navigate('/login', { replace: true });
          return;
        }

        setError(err instanceof ApiError ? err.message : 'Failed to load organizers.');

      })
      .finally(() => {

        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };

  }, [refreshTick, clearSession, navigate]);

  const filteredOrganizers = useMemo(() => {

    const query = search.trim().toLowerCase();
    if (!query) return organizers;

    return organizers.filter((org) =>org.name.toLowerCase().includes(query) ||org.description.toLowerCase().includes(query),);
  
  }, [organizers, search]);

  if (!user) return null;

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Attendee Dashboard</h1>
          <p>Explore registered event organizers and manage your attendee account.</p>
        </div>
        <div className="action-row">
          {health && (
            <span className={`status-pill ${health.status === 'ok' ? 'ok' : 'down'}`}>
              <span className="status-dot" />
              API {health.status === 'ok' ? 'Healthy' : 'Unavailable'} · DB {health.database}
            </span>
          )}
          <Link to="/security" className="btn btn-secondary btn-sm">
            Security Settings
          </Link>
        </div>
      </div>

      <section className="card">
        <div className="page-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="card-title">Event Organizers</h2>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              Browse active organizers registered on the platform.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={loading}
            onClick={() => {
              setLoading(true);
              setRefreshTick((t) => t + 1);
            }}
          >
            Refresh
          </button>
        </div>

        <div className="toolbar">
          <input
            className="input toolbar-grow"
            type="search"
            placeholder="Search organizers by name or description…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 14 }} role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="empty-state">Loading organizers…</div>
        ) : filteredOrganizers.length === 0 ? (
          <div className="empty-state">No organizers matched your search.</div>
        ) : (
          <div className="grid-2">
            {filteredOrganizers.map((org) => (
              <article key={org.id} className="card" style={{ padding: 18 }}>
                <div className="field-label-row" style={{ marginBottom: 8 }}>
                  <h3 style={{ fontSize: '1rem' }}>{org.name}</h3>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSelectedOrganizer(org)}
                  >
                    Details
                  </button>
                </div>
                <p style={{ fontSize: '0.88rem', marginBottom: 10 }}>
                  {org.description || 'No description provided.'}
                </p>
                <span className="field-hint">
                  Joined {new Date(org.createdAt).toLocaleDateString()}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">My Attendee Session</h2>
          <p className="card-subtitle">
            Identity details returned by your active cookie-backed session.
          </p>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">User ID</span>
              <span className="kv-val mono">{user.userID}</span>
            </div>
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
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">Account &amp; Tickets</h2>
          <p className="card-subtitle">
            Manage your account security and upcoming attendee capabilities.
          </p>
          <div className="form-stack">
            <div className="alert alert-info">
              <span>
                Public event discovery and QR ticket booking will appear here once those
                backend endpoints are enabled.
              </span>
            </div>
            <Link to="/organizers" className="btn btn-secondary">
              Open Organizers Directory
            </Link>
            <Link to="/security" className="btn btn-primary">
              Update Account Password
            </Link>
          </div>
        </section>
      </div>

      {selectedOrganizer && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="attendee-org-detail-title"
          onClick={() => setSelectedOrganizer(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="attendee-org-detail-title">{selectedOrganizer.name}</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedOrganizer(null)}
              >
                Close
              </button>
            </div>
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">Organizer ID</span>
                <span className="kv-val mono">{selectedOrganizer.id}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Description</span>
                <span className="kv-val">{selectedOrganizer.description || '—'}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Member Since</span>
                <span className="kv-val">
                  {new Date(selectedOrganizer.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export default AttendeeDashboardPage;
