import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { authService } from '../../services/auth';
import { eventService } from '../../services/event';
import { organizerService } from '../../services/organizer';
import { ticketService } from '../../services/ticket';
import type { HealthResponse } from '../../types/api';
import type { Event } from '../../types/event';
import type { Organizer, OrganizerFinancialReport } from '../../types/organizer';
import type { AttendanceSummary } from '../../types/ticket';
import type { User } from '../../types/user';

const MEMBER_SUBTITLES: Record<string, string> = {
    organizer: 'Manage your organization, events, and POS/Scanner team members.',
    pos: 'Point-of-sale counter operator workspace.',
    scanner: 'Gate check-in scanner operator workspace.',
};

export function MemberDashboardPage() {
    const { user, clearSession } = useAuth();
    const navigate = useNavigate();

    const [health, setHealth] = useState<HealthResponse | null>(null);
    const [organizer, setOrganizer] = useState<Organizer | null>(null);
    const [events, setEvents] = useState<Event[]>([]);
    const [members, setMembers] = useState<User[]>([]);
    const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
    const [financialReport, setFinancialReport] = useState<OrganizerFinancialReport | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const isOrganizer = user?.role === 'organizer';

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
        if (!user) return;
        let active = true;

        const loadMemberData = async () => {
            try {
                if (user.role === 'organizer') {

                    const [orgData, eventsData, membersData, attendanceData, reportData] = await Promise.all([
                        organizerService.getOrganizer(user.organizerID || 'current'),
                        eventService.listEvents(),
                        organizerService.getOrganizerMembers(),
                        ticketService.getAttendance(),
                        organizerService.getFinancialReport(),
                    ]);

                    if (!active) return;

                    setOrganizer(orgData);
                    setEvents(eventsData);
                    setMembers(membersData);
                    setAttendance(attendanceData);
                    setFinancialReport(reportData);

                } else {
                    // for pos and scanner: GET /api/organizer and /api/ticket-scans/attendance are role-scoped
                    const [organizers, attendanceData] = await Promise.all([
                        organizerService.listOrganizers(),
                        ticketService.getAttendance(),
                    ]);
                    if (!active) return;
                    const matched = organizers.find((o) => o.id === user.organizerID) ?? null;
                    setOrganizer(matched);
                    setAttendance(attendanceData);
                }

                setError(null);

            } catch (err) {

                if (!active) return;

                if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
                    clearSession();
                    navigate('/login', { replace: true });
                    return;
                }
                setError(err instanceof ApiError ? err.message : 'Failed to load workspace data.');

            } finally {

                if (active) setLoading(false);
            }
        };

        loadMemberData();
        return () => {
            active = false;
        };
    }, [user, clearSession, navigate]);

    const eventStats = useMemo(() => {
        
        const counts = { draft: 0, published: 0, cancelled: 0, completed: 0 };
        for (const ev of events) {
            if (ev.status in counts) {
                counts[ev.status] += 1;
            }
        }
        return counts;
    }, [events]);

    const staffCounts = useMemo(() => {
        let pos = 0;
        let scanner = 0;
        for (const m of members) {
            if (m.role === 'pos') pos += 1;
            if (m.role === 'scanner') scanner += 1;
        }
        return { pos, scanner };
    }, [members]);

    if (!user) return null;

    const organizerOwner = members.find((m) => m.role === 'organizer');

    return (
        <AppLayout>
            <div className="page-header">
                <div>
                    <h1>Member Dashboard</h1>
                    <p>{MEMBER_SUBTITLES[user.role] ?? 'Organization team workspace.'}</p>
                </div>
                <div className="action-row">
                    {health && (
                        <span className={`status-pill ${health.status === 'ok' ? 'ok' : 'down'}`}>
                            <span className="status-dot" />
                            API {health.status === 'ok' ? 'Healthy' : 'Unavailable'} · DB {health.database}
                        </span>
                    )}
                    {isOrganizer && (
                        <Link to="/events" className="btn btn-primary btn-sm">
                            Manage Events
                        </Link>
                    )}
                </div>
            </div>

            {error && (
                <div className="alert alert-error" role="alert">
                    {error}
                </div>
            )}

            {isOrganizer ? (
                <>
                    <div className="grid-3">
                        <section className="card">
                            <div className="stat-label">Organization</div>
                            <div className="stat-value" style={{ fontSize: '1.35rem' }}>
                                {loading ? '…' : organizer?.name || 'Unnamed Organization'}
                            </div>
                            <div className="stat-hint" style={{ marginBottom: 4 }}>
                                {loading
                                    ? 'Loading organizer…'
                                    : `${organizerOwner?.name ?? `@${user.userName}`} · ${organizerOwner?.email ?? user.email}`}
                            </div>
                            <div className="stat-hint">
                                <Link to="/organization">Edit profile &amp; view members</Link>
                            </div>
                        </section>

                        <section className="card">
                            <div className="stat-label">Events</div>
                            <div className="stat-value">{loading ? '…' : events.length}</div>
                            <div className="stat-hint">
                                {eventStats.published} published · {eventStats.draft} draft ·{' '}
                                {eventStats.completed} completed
                            </div>
                        </section>

                        <section className="card">
                            <div className="stat-label">Team &amp; Attendance</div>
                            <div className="stat-value">{loading ? '…' : (attendance?.checked_in_tickets ?? 0)}</div>
                            <div className="stat-hint">
                                {attendance?.total_valid_scans ?? 0} valid scans · {members.length} team ({staffCounts.pos} POS, {staffCounts.scanner} Scanner)
                            </div>
                        </section>
                    </div>

                    <section className="card">
                        <div className="page-header" style={{ marginBottom: 14 }}>
                            <div>
                                <h2 className="card-title">Financial Report</h2>
                                <p className="card-subtitle" style={{ marginBottom: 0 }}>
                                    Sales breakdown, verified payments, platform fees, and net income for your events.
                                </p>
                            </div>
                            <Link to="/member/events" className="btn btn-secondary btn-sm">
                                Manage Events
                            </Link>
                        </div>
                        <div className="grid-3">
                            <div>
                                <div className="stat-label">Total Tickets Sold</div>
                                <div className="stat-value">
                                    {loading ? '…' : (financialReport?.total_tickets_sold ?? 0)}
                                </div>
                                <div className="stat-hint">
                                    {financialReport?.total_events ?? events.length} events ·{' '}
                                    {financialReport?.published_events ?? eventStats.published} published
                                </div>
                            </div>
                            <div>
                                <div className="stat-label">Online Sales</div>
                                <div className="stat-value">
                                    {loading ? '…' : (financialReport?.online_revenue ?? 0).toFixed(2)}
                                </div>
                                <div className="stat-hint">
                                    {financialReport?.online_tickets_sold ?? 0} ticket(s) sold online
                                </div>
                            </div>
                            <div>
                                <div className="stat-label">Point-of-Sale (POS) Sales</div>
                                <div className="stat-value">
                                    {loading ? '…' : (financialReport?.pos_revenue ?? 0).toFixed(2)}
                                </div>
                                <div className="stat-hint">
                                    {financialReport?.pos_tickets_sold ?? 0} ticket(s) sold at POS
                                </div>
                            </div>
                            <div>
                                <div className="stat-label">Gross Ticket Revenue</div>
                                <div className="stat-value">
                                    {loading ? '…' : (financialReport?.gross_revenue ?? 0).toFixed(2)}
                                </div>
                                <div className="stat-hint">
                                    Verified revenue: {(financialReport?.verified_revenue ?? 0).toFixed(2)}
                                </div>
                            </div>
                            <div>
                                <div className="stat-label">
                                    Platform Fees ({(financialReport?.platform_fee_percent ?? 0).toFixed(1)}%)
                                </div>
                                <div className="stat-value">
                                    {loading ? '…' : (financialReport?.platform_fees ?? 0).toFixed(2)}
                                </div>
                                <div className="stat-hint">Configured platform fee rate</div>
                            </div>
                            <div>
                                <div className="stat-label">Net Income</div>
                                <div className="stat-value">
                                    {loading ? '…' : (financialReport?.net_income ?? 0).toFixed(2)}
                                </div>
                                <div className="stat-hint">Gross ticket revenue minus platform fees</div>
                            </div>
                        </div>
                    </section>

                    <section className="card">
                        <div className="page-header" style={{ marginBottom: 12 }}>
                            <div>
                                <h2 className="card-title">Recent Events</h2>
                                <p className="card-subtitle" style={{ marginBottom: 0 }}>
                                    Latest events created under your organization.
                                </p>
                            </div>
                            <Link to="/events" className="btn btn-secondary btn-sm">
                                Open Events Workspace
                            </Link>
                        </div>

                        <div className="table-wrap">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Title</th>
                                        <th>Venue</th>
                                        <th>Schedule</th>
                                        <th>Staff</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loading ? (
                                        <tr>
                                            <td colSpan={5} className="empty-state">
                                                Loading events…
                                            </td>
                                        </tr>
                                    ) : events.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="empty-state">
                                                No events created yet. Visit the Events tab to create your first event.
                                            </td>
                                        </tr>
                                    ) : (
                                        events.slice(0, 5).map((ev) => (
                                            <tr key={ev.id}>
                                                <td>
                                                    <Link to={`/events/${ev.id}`}>
                                                        <strong>{ev.title}</strong>
                                                    </Link>
                                                </td>
                                                <td>{ev.venue}</td>
                                                <td>
                                                    {new Date(ev.start_time).toLocaleDateString()} –{' '}
                                                    {new Date(ev.end_time).toLocaleDateString()}
                                                </td>
                                                <td>{ev.staff?.length ?? 0} assigned</td>
                                                <td>
                                                    <span className={`badge badge-status-${ev.status}`}>
                                                        {ev.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </>
            ) : (
                <section className="card">
                    <h2 className="card-title">
                        {user.role === 'pos' ? 'POS Counter Operator' : 'Gate Scanner Operator'}
                    </h2>
                    <p className="card-subtitle">
                        Assigned organization context and operational readiness.
                    </p>
                    <div className="form-stack">
                        <div className="kv-list">
                            <div className="kv-row">
                                <span className="kv-key">Organization</span>
                                <span className="kv-val">
                                    {loading ? 'Loading…' : organizer?.name || 'Assigned Organizer'}
                                </span>
                            </div>
                            <div className="kv-row">
                                <span className="kv-key">
                                    {user.role === 'pos' ? 'POS Sales Checked In' : 'Valid Gate Scans'}
                                </span>
                                <span className="kv-val">
                                    {loading
                                        ? '…'
                                        : `${attendance?.checked_in_tickets ?? 0} ticket(s) (${attendance?.total_valid_scans ?? 0} scan(s))`}
                                </span>
                            </div>
                            {organizer?.description && (
                                <div className="kv-row">
                                    <span className="kv-key">Description</span>
                                    <span className="kv-val">{organizer.description}</span>
                                </div>
                            )}
                        </div>
                        <div className="action-row">
                            <Link
                                to={user.role === 'pos' ? '/pos' : '/scanner'}
                                className="btn btn-primary"
                            >
                                {user.role === 'pos' ? 'Open POS Counter' : 'Open Gate Scanner'}
                            </Link>
                        </div>
                    </div>
                </section>
            )}

            <div className="grid-2">
                <section className="card">
                    <h2 className="card-title">Authenticated Session</h2>
                    <p className="card-subtitle">
                        Identity details returned by your active cookie-backed session.
                    </p>
                    <div className="kv-list">
                        <div className="kv-row">
                            <span className="kv-key">Name</span>
                            <span className="kv-val">
                                {organizerOwner?.name ?? user.userName}
                            </span>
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
                        <div className="kv-row">
                            <span className="kv-key">Organization</span>
                            <span className="kv-val">
                                {loading ? 'Loading…' : organizer?.name || '—'}
                            </span>
                        </div>
                    </div>
                </section>

                <section className="card">
                    <h2 className="card-title">Quick Navigation</h2>
                    <p className="card-subtitle">
                        Jump directly to the tools available for your member role.
                    </p>
                    <div className="form-stack">
                        {isOrganizer ? (
                            <>
                                <Link to="/events" className="btn btn-primary">
                                    Manage Events &amp; Staff Assignments
                                </Link>
                                <Link to="/tickets" className="btn btn-secondary">
                                    Tickets &amp; Payment Verification
                                </Link>
                                <Link to="/organization" className="btn btn-secondary">
                                    Organization Profile &amp; Members
                                </Link>
                                <Link to="/users" className="btn btn-secondary">
                                    Users &amp; Staff Directory
                                </Link>
                            </>
                        ) : (
                            <>
                                <Link
                                    to={user.role === 'pos' ? '/pos' : '/scanner'}
                                    className="btn btn-primary"
                                >
                                    {user.role === 'pos' ? 'Open POS Counter' : 'Open Gate Scanner'}
                                </Link>
                                <Link to="/organizers" className="btn btn-secondary">
                                    Browse Organizers Directory
                                </Link>
                            </>
                        )}
                        <Link to="/security" className="btn btn-secondary">
                            Update Account Password
                        </Link>
                    </div>
                </section>
            </div>
        </AppLayout>
    );
}

export default MemberDashboardPage;
