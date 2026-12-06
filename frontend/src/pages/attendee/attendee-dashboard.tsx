import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth';
import { organizerService } from '../../services/organizer';
import { ticketService } from '../../services/ticket';
import type { HealthResponse } from '../../types/api';
import type { Organizer } from '../../types/organizer';
import type { AttendanceSummary } from '../../types/ticket';

export function AttendeeDashboardPage() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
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

    Promise.all([organizerService.listOrganizers(), ticketService.getAttendance()])
          .then(([list, attendanceData]) => {
            if (!active) return;
            setOrganizers(list);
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
          <div className="org-grid">
            {filteredOrganizers.map((org) => (
              <article key={org.id} className="org-card">
                <div className="org-card-top">
                  <div className="org-card-icon" aria-hidden="true">
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 21h18" />
                      <path d="M5 21V7l7-4 7 4v14" />
                      <path d="M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4" />
                    </svg>
                  </div>
                  <div className="org-card-title-wrap">
                    <h3 className="org-card-title">{org.name}</h3>
                    <p className="org-card-desc">
                      {org.description || 'No description provided.'}
                    </p>
                  </div>
                </div>
                <div className="org-card-footer">
                  <span className="field-hint">
                    Joined {new Date(org.createdAt).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSelectedOrganizer(org)}
                  >
                    Details
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">My Attendance</h2>
          <p className="card-subtitle">
            Events where your ticket pass was validly scanned at the gate.
          </p>
          {loading ? (
            <div className="empty-state">Loading attendance…</div>
          ) : !attendance || attendance.records.length === 0 ? (
            <div className="alert alert-info">
              <span>
                No valid gate check-ins recorded yet. Book a ticket in{' '}
                <Link to="/my-tickets">My Tickets</Link> to get your check-in pass.
              </span>
            </div>
          ) : (
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">Attended Check-Ins</span>
                <span className="kv-val">
                  {attendance.total_valid_scans} pass(es) · {attendance.checked_in_tickets}{' '}
                  ticket(s)
                </span>
              </div>
              {attendance.records.slice(0, 4).map((rec) => (
                <div key={rec.scan_id} className="kv-row">
                  <span className="kv-key">
                    {rec.event_title} (<span className="mono">{rec.ticket_code}</span>)
                  </span>
                  <span className="kv-val">
                    {new Date(rec.scanned_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="card-title">Account &amp; Tickets</h2>
          <p className="card-subtitle">
            Manage your account security and attendee passes.
          </p>
          <div className="form-stack">
            <Link to="/my-tickets" className="btn btn-primary">
              Open My Tickets &amp; Bookings
            </Link>
            <Link to="/organizers" className="btn btn-secondary">
              Open Organizers Directory
            </Link>
            <Link to="/security" className="btn btn-secondary">
              Update Account Password
            </Link>
          </div>
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">My Attendee Session</h2>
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
        </div>
      </section>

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
                <span className="kv-key">Name</span>
                <span className="kv-val">{selectedOrganizer.name}</span>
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
