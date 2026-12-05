import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth';
import { organizerService } from '../../services/organizer';
import type { HealthResponse } from '../../types/api';
import type { Organizer } from '../../types/organizer';

export function AdminDashboardPage() {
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
  }, [refreshTick]);

  useEffect(() => {
    let active = true;
    organizerService
      .listOrganizers()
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
    return organizers.filter(
      (org) =>
        org.name.toLowerCase().includes(query) ||
        org.description.toLowerCase().includes(query) ||
        org.id.toLowerCase().includes(query),
    );
  }, [organizers, search]);

  if (!user) return null;

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Platform oversight, registered organizers, and system health monitoring.</p>
        </div>
        <div className="action-row">
          {health && (
            <span className={`status-pill ${health.status === 'ok' ? 'ok' : 'down'}`}>
              <span className="status-dot" />
              API {health.status === 'ok' ? 'Healthy' : 'Unavailable'} · DB {health.database}
            </span>
          )}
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
          <Link to="/security" className="btn btn-primary btn-sm">
            Security Settings
          </Link>
        </div>
      </div>

      <div className="grid-3">
        <section className="card">
          <div className="stat-label">Registered Organizers</div>
          <div className="stat-value">{loading ? '…' : organizers.length}</div>
          <div className="stat-hint">Active organization records in PostgreSQL</div>
        </section>

        <section className="card">
          <div className="stat-label">Signed-In Role</div>
          <div className="stat-value" style={{ fontSize: '1.3rem' }}>
            <span className={`badge badge-role-${user.role}`}>{user.role}</span>
          </div>
          <div className="stat-hint">Session for @{user.userName}</div>
        </section>

        <section className="card">
          <div className="stat-label">Database Status</div>
          <div className="stat-value" style={{ fontSize: '1.3rem', textTransform: 'capitalize' }}>
            {health ? health.database : 'Checking…'}
          </div>
          <div className="stat-hint">Reported by GET /api/health</div>
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">Registered Organizers</h2>
        <p className="card-subtitle">
          All organizations loaded from <code>GET /api/organizer</code>.
        </p>

        <div className="toolbar">
          <input
            className="input toolbar-grow"
            type="search"
            placeholder="Filter by organizer name, description, or UUID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 14 }} role="alert">
            {error}
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Organization</th>
                <th>Description</th>
                <th>Organizer ID</th>
                <th>Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    Loading organizers…
                  </td>
                </tr>
              ) : filteredOrganizers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    No organizers match your search.
                  </td>
                </tr>
              ) : (
                filteredOrganizers.map((org) => (
                  <tr key={org.id}>
                    <td>
                      <strong>{org.name}</strong>
                    </td>
                    <td>{org.description || '—'}</td>
                    <td className="mono">{org.id}</td>
                    <td>{new Date(org.createdAt).toLocaleDateString()}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedOrganizer(org)}
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Authenticated Session</h2>
          <p className="card-subtitle">Active HttpOnly cookie session details.</p>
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
          <h2 className="card-title">Admin Navigation &amp; Scope</h2>
          <p className="card-subtitle">
            Platform oversight tools and available backend endpoints for administrators.
          </p>
          <div className="form-stack">
            <div className="alert alert-info">
              <span>
                Organizer-scoped endpoints (events, user directory, and staff onboarding)
                are restricted to the <code>organizer</code> role by the backend.
              </span>
            </div>
            <Link to="/organizers" className="btn btn-primary">
              Open Organizers Directory
            </Link>
            <Link to="/security" className="btn btn-secondary">
              Manage Account Security &amp; Password
            </Link>
          </div>
        </section>
      </div>

      {selectedOrganizer && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-org-detail-title"
          onClick={() => setSelectedOrganizer(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="admin-org-detail-title">Organizer Details</h2>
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
                <span className="kv-key">ID</span>
                <span className="kv-val mono">{selectedOrganizer.id}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Name</span>
                <span className="kv-val">{selectedOrganizer.name}</span>
              </div>
              {(() => {
                const owner = selectedOrganizer.users?.find((u) => u.role === 'organizer');
                if (!owner) return null;
                return (
                  <>
                    <div className="kv-row">
                      <span className="kv-key">Organizer Name</span>
                      <span className="kv-val">
                        {owner.name} (@{owner.username})
                      </span>
                    </div>
                    <div className="kv-row">
                      <span className="kv-key">Organizer Email</span>
                      <span className="kv-val">{owner.email}</span>
                    </div>
                  </>
                );
              })()}
              <div className="kv-row">
                <span className="kv-key">Description</span>
                <span className="kv-val">{selectedOrganizer.description || '—'}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Created</span>
                <span className="kv-val">
                  {new Date(selectedOrganizer.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Updated</span>
                <span className="kv-val">
                  {new Date(selectedOrganizer.updatedAt).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export default AdminDashboardPage;
