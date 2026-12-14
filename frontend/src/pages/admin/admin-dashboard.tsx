import { useEffect, useState } from 'react';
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
import type { Event } from '../../types/event';
import type { Organizer } from '../../types/organizer';
import type { AttendanceSummary, TicketScan } from '../../types/ticket';
import { formatRelativeTime } from '../../utils/format';
import { AdminFinancialSection } from './components/AdminFinancialSection';
import { AdminKpiSection } from './components/AdminKpiSection';
import { AdminOperationsSection } from './components/AdminOperationsSection';
import { AdminOrganizersSection } from './components/AdminOrganizersSection';

export function AdminDashboardPage() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [scans, setScans] = useState<TicketScan[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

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
      adminService.listEvents(),
      adminService.listScans(),
    ])
      .then(([overviewData, orgList, attendanceData, eventList, scanList]) => {
        if (!active) return;
        setOverview(overviewData);
        setOrganizers(orgList);
        setAttendance(attendanceData);
        setEvents(eventList);
        setScans(scanList);
        setLastSyncedAt(new Date());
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
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });

    return () => {
      active = false;
    };
  }, [refreshTick, clearSession, navigate]);

  const handleRefresh = () => {
    setRefreshing(true);
    setRefreshTick((t) => t + 1);
  };

  if (!user) return null;

  return (
    <AppLayout>
      <div className="admin-page">
        <header className="admin-header-card">
          <div>
            <div className="admin-header-title-row">
              <h1>Admin Console</h1>
              <span className={`badge badge-role-${user.role}`}>{user.role}</span>
              {health && (
                <span className={`status-pill ${health.status === 'ok' ? 'ok' : 'down'}`}>
                  <span className={`status-dot ${health.status === 'ok' ? 'pulse' : ''}`} />
                  API {health.status === 'ok' ? 'Healthy' : 'Unavailable'} · DB {health.database}
                </span>
              )}
            </div>
            <p className="admin-header-subtitle">
              Executive overview of platform revenue, event operations, organizer activity, and gate
              check-ins.
            </p>
          </div>

          <div className="admin-header-controls">
            {lastSyncedAt && (
              <span className="sync-stamp" title={lastSyncedAt.toLocaleString()}>
                Synced {formatRelativeTime(lastSyncedAt)}
              </span>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={loading || refreshing}
              onClick={handleRefresh}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className={refreshing ? 'icon-spin' : undefined}
                aria-hidden="true"
              >
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <path d="M21 3v6h-6" />
              </svg>
              {refreshing ? 'Syncing…' : 'Refresh'}
            </button>
            <Link to="/admin/users" className="btn btn-secondary btn-sm">
              Users
            </Link>
            <Link to="/admin/events" className="btn btn-primary btn-sm">
              Platform Events
            </Link>
          </div>
        </header>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <AdminKpiSection
          loading={loading}
          overview={overview}
          attendance={attendance}
          organizersCount={organizers.length}
        />

        <AdminFinancialSection loading={loading} overview={overview} />

        <AdminOperationsSection
          loading={loading}
          events={events}
          scans={scans}
          attendance={attendance}
        />

        <AdminOrganizersSection
          loading={loading}
          organizers={organizers}
          events={events}
          error={error}
        />
      </div>
    </AppLayout>
  );
}

export default AdminDashboardPage;
