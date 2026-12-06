import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { useAuth } from '../../hooks/useAuth';
import { adminService } from '../../services/admin';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth';
import { organizerService } from '../../services/organizer';
import { ticketService } from '../../services/ticket';
import type { AdminOverview } from '../../types/admin';
import type { HealthResponse } from '../../types/api';
import type { Organizer } from '../../types/organizer';
import type { AttendanceSummary } from '../../types/ticket';

export function AdminDashboardPage() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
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
    Promise.all([
      adminService.getOverview(),
      organizerService.listOrganizers(),
      ticketService.getAttendance(),
    ])
      .then(([overviewData, orgList, attendanceData]) => {
        if (!active) return;
        setOverview(overviewData);
        setOrganizers(orgList);
        setAttendance(attendanceData);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
          clearSession();
          navigate('/login', { replace: true });
          return;
        }
        setError(err instanceof ApiError ? err.message : 'Failed to load admin overview.');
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
        org.description.toLowerCase().includes(query),
    );
  }, [organizers, search]);

  if (!user) return null;

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Platform oversight across organizers, users, events, ticket sales, and check-ins.</p>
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
          <Link to="/admin/events" className="btn btn-primary btn-sm">
            Platform Events
          </Link>
        </div>
      </div>

      <div className="grid-3">
        <section className="card">
          <div className="stat-label">Registered Organizers</div>
          <div className="stat-value">
            {loading ? '…' : (overview?.organizers_count ?? organizers.length)}
          </div>
          <div className="stat-hint">
            <Link to="/organizers">Open Organizers Directory</Link>
          </div>
        </section>

        <section className="card">
          <div className="stat-label">Platform Users</div>
          <div className="stat-value">{loading ? '…' : (overview?.users_count ?? 0)}</div>
          <div className="stat-hint">
            <Link to="/admin/users">Browse All Users</Link>
          </div>
        </section>

        <section className="card">
          <div className="stat-label">Events</div>
          <div className="stat-value">{loading ? '…' : (overview?.events_count ?? 0)}</div>
          <div className="stat-hint">
            {overview?.published_events_count ?? 0} published ·{' '}
            <Link to="/admin/events">Inspect Events</Link>
          </div>
        </section>

        <section className="card">
          <div className="stat-label">Ticket Purchases</div>
          <div className="stat-value">
            {loading ? '…' : (overview?.purchases_count ?? 0)}
          </div>
          <div className="stat-hint">
            {overview?.confirmed_purchases_count ?? 0} confirmed ·{' '}
            <Link to="/tickets">View Purchases</Link>
          </div>
        </section>

        <section className="card">
          <div className="stat-label">Verified Revenue</div>
          <div className="stat-value">
            {loading ? '…' : (overview?.verified_revenue ?? 0).toFixed(2)}
          </div>
          <div className="stat-hint">
            {overview?.pending_payments_count ?? 0} pending payment(s)
          </div>
        </section>

        <section className="card">
          <div className="stat-label">Attendance (Valid Scans)</div>
          <div className="stat-value">
            {loading ? '…' : (attendance?.checked_in_tickets ?? 0)}
          </div>
          <div className="stat-hint">
            {attendance?.total_valid_scans ?? 0} valid / {overview?.scans_count ?? 0} total scans ·{' '}
            <Link to="/admin/events">View Attendance</Link>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="page-header" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="card-title">Platform Financial Report</h2>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              Ticket sales by channel, gross revenue, verified payments, platform fees, and net revenue.
            </p>
          </div>
        </div>
        <div className="grid-3">
          <div>
            <div className="stat-label">Total Tickets Sold</div>
            <div className="stat-value">{loading ? '…' : (overview?.total_tickets_sold ?? 0)}</div>
            <div className="stat-hint">
              {overview?.events_count ?? 0} total events · {overview?.published_events_count ?? 0} published
            </div>
          </div>
          <div>
            <div className="stat-label">Online Sales</div>
            <div className="stat-value">
              {loading ? '…' : (overview?.online_revenue ?? 0).toFixed(2)}
            </div>
            <div className="stat-hint">
              {overview?.online_tickets_sold ?? 0} ticket(s) sold online
            </div>
          </div>
          <div>
            <div className="stat-label">Point-of-Sale (POS) Sales</div>
            <div className="stat-value">
              {loading ? '…' : (overview?.pos_revenue ?? 0).toFixed(2)}
            </div>
            <div className="stat-hint">
              {overview?.pos_tickets_sold ?? 0} ticket(s) sold at POS
            </div>
          </div>
          <div>
            <div className="stat-label">Gross Ticket Revenue</div>
            <div className="stat-value">
              {loading ? '…' : (overview?.gross_revenue ?? 0).toFixed(2)}
            </div>
            <div className="stat-hint">
              Verified revenue: {(overview?.verified_revenue ?? 0).toFixed(2)}
            </div>
          </div>
          <div>
            <div className="stat-label">
              Platform Fees ({(overview?.platform_fee_percent ?? 0).toFixed(1)}%)
            </div>
            <div className="stat-value">
              {loading ? '…' : (overview?.platform_fees ?? 0).toFixed(2)}
            </div>
            <div className="stat-hint">Configured platform fee rate</div>
          </div>
          <div>
            <div className="stat-label">Net Revenue</div>
            <div className="stat-value">
              {loading ? '…' : (overview?.net_revenue ?? 0).toFixed(2)}
            </div>
            <div className="stat-hint">Gross ticket revenue minus platform fees</div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="page-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="card-title">Registered Organizers</h2>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              All organizations loaded from <code>GET /api/organizer</code>.
            </p>
          </div>
          <Link to="/organizers" className="btn btn-secondary btn-sm">
            Open Directory
          </Link>
        </div>

        <div className="toolbar">
          <input
            className="input toolbar-grow"
            type="search"
            placeholder="Filter by organizer name or description…"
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
                <th>Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="empty-state">
                    Loading organizers…
                  </td>
                </tr>
              ) : filteredOrganizers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="empty-state">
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
          <h2 className="card-title">Admin Quick Navigation</h2>
          <p className="card-subtitle">
            Platform oversight tools available for your administrator role.
          </p>
          <div className="form-stack">
            <Link to="/admin/events" className="btn btn-primary">
              Platform Events &amp; Gate Scans
            </Link>
            <Link to="/admin/users" className="btn btn-secondary">
              Platform Users Directory
            </Link>
            <Link to="/tickets" className="btn btn-secondary">
              Tickets &amp; Payments Overview
            </Link>
            <Link to="/organizers" className="btn btn-secondary">
              Organizers Directory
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
