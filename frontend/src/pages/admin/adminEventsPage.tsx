import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { useAuth } from '../../hooks/useAuth';
import { adminService } from '../../services/admin';
import { ApiError } from '../../services/api';
import { organizerService } from '../../services/organizer';
import { ticketService } from '../../services/ticket';
import { EVENT_STATUSES } from '../../types/event';
import type { Event, EventStatus } from '../../types/event';
import type { Organizer } from '../../types/organizer';
import type {
  AttendanceSummary,
  TicketScan,
  TicketScanStatus,
  TicketType,
} from '../../types/ticket';

const SCAN_STATUSES: readonly TicketScanStatus[] = [
  'VALID',
  'ALREADY_USED',
  'PAYMENT_PENDING',
  'PAYMENT_REJECTED',
  'CANCELLED',
  'EVENT_INVALID',
  'INVALID',
] as const;

export function AdminEventsPage() {
  const { clearSession } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState<Event[]>([]);
  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [scans, setScans] = useState<TicketScan[]>([]);
  const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Event filters
  const [organizerFilter, setOrganizerFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<EventStatus | ''>('');
  const [searchFilter, setSearchFilter] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Scan filters
  const [scanStatusFilter, setScanStatusFilter] = useState<TicketScanStatus | ''>('');
  const [scanSearch, setScanSearch] = useState('');

  // Event detail modal + ticket types
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [eventTicketTypes, setEventTicketTypes] = useState<TicketType[]>([]);
  const [loadingTicketTypes, setLoadingTicketTypes] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.all([
      adminService.listEvents({
        organizer_id: organizerFilter || undefined,
        status: statusFilter,
        search: appliedSearch || undefined,
      }),
      adminService.listScans({
        status: scanStatusFilter,
      }),
      organizerService.listOrganizers(),
      ticketService.getAttendance(),
    ])
      .then(([eventList, scanList, orgList, attendanceData]) => {
        if (!active) return;
        setEvents(eventList);
        setScans(scanList);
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
        setError(err instanceof ApiError ? err.message : 'Failed to load events and scans.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    organizerFilter,
    statusFilter,
    appliedSearch,
    scanStatusFilter,
    refreshTick,
    clearSession,
    navigate,
  ]);

  const orgNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const org of organizers) {
      map.set(org.id, org.name);
    }
    return map;
  }, [organizers]);

  const eventTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of events) {
      map.set(ev.id, ev.title);
    }
    return map;
  }, [events]);

  const filteredScans = useMemo(() => {
    const q = scanSearch.trim().toLowerCase();
    if (!q) return scans;
    return scans.filter((s) => s.ticket_code.toLowerCase().includes(q));
  }, [scans, scanSearch]);

  const handleEventFilterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setAppliedSearch(searchFilter.trim());
    setRefreshTick((t) => t + 1);
  };

  const handleInspectEvent = async (ev: Event) => {
    setSelectedEvent(ev);
    setEventTicketTypes([]);
    setLoadingTicketTypes(true);
    try {
      const list = await adminService.listEventTicketTypes(ev.id);
      setEventTicketTypes(list);
    } catch {
      setEventTicketTypes([]);
    } finally {
      setLoadingTicketTypes(false);
    }
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Platform Events &amp; Gate Scans</h1>
          <p>
            Oversee all events across organizers, inspect ticket tiers, and audit gate check-in scans.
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

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="card">
        <h2 className="card-title">All Platform Events</h2>
        <p className="card-subtitle">
          Retrieved from <code>GET /api/admin/events</code>.
        </p>

        <form className="toolbar" onSubmit={handleEventFilterSubmit}>
          <input
            className="input toolbar-grow"
            type="search"
            placeholder="Search events by title, venue, or description…"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
          />

          <select
            className="select"
            style={{ maxWidth: 210 }}
            value={organizerFilter}
            onChange={(e) => {
              setLoading(true);
              setOrganizerFilter(e.target.value);
            }}
            aria-label="Filter by organization"
          >
            <option value="">All organizations</option>
            {organizers.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            style={{ maxWidth: 160 }}
            value={statusFilter}
            onChange={(e) => {
              setLoading(true);
              setStatusFilter(e.target.value as EventStatus | '');
            }}
            aria-label="Filter by event status"
          >
            <option value="">All statuses</option>
            {EVENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <button type="submit" className="btn btn-secondary">
            Search
          </button>
        </form>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Organization</th>
                <th>Venue</th>
                <th>Schedule</th>
                <th>Staff</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    Loading events…
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    No events matched your filters.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.id}>
                    <td>
                      <strong>{ev.title}</strong>
                    </td>
                    <td>{orgNameMap.get(ev.organizer_id) ?? 'Organization'}</td>
                    <td>{ev.venue}</td>
                    <td>
                      <div>{new Date(ev.start_time).toLocaleDateString()}</div>
                      <div className="field-hint">
                        to {new Date(ev.end_time).toLocaleDateString()}
                      </div>
                    </td>
                    <td>{ev.staff?.length ?? 0}</td>
                    <td>
                      <span className={`badge badge-status-${ev.status}`}>
                        {ev.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleInspectEvent(ev)}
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

      <section className="card">
        <h2 className="card-title">Event Attendance Summary (Valid Scans)</h2>
        <p className="card-subtitle">
          {attendance?.checked_in_tickets ?? 0} total checked-in ticket(s) across{' '}
          {attendance?.total_valid_scans ?? 0} valid gate scan(s).
        </p>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Venue</th>
                <th>Valid Scans</th>
                <th>Checked-In Tickets</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="empty-state">
                    Loading attendance…
                  </td>
                </tr>
              ) : !attendance || attendance.by_event.length === 0 ? (
                <tr>
                  <td colSpan={4} className="empty-state">
                    No valid event check-ins recorded yet.
                  </td>
                </tr>
              ) : (
                attendance.by_event.map((row) => (
                  <tr key={row.event_id}>
                    <td>
                      <strong>{row.event_title}</strong>
                    </td>
                    <td>{row.venue}</td>
                    <td>{row.valid_scans}</td>
                    <td>{row.checked_in_tickets}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="page-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="card-title">Gate Ticket Scans</h2>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              Latest check-in attempts from <code>GET /api/admin/scans</code>.
            </p>
          </div>
        </div>

        <div className="toolbar">
          <input
            className="input toolbar-grow"
            type="search"
            placeholder="Filter by ticket code…"
            value={scanSearch}
            onChange={(e) => setScanSearch(e.target.value)}
          />
          <select
            className="select"
            style={{ maxWidth: 200 }}
            value={scanStatusFilter}
            onChange={(e) => {
              setLoading(true);
              setScanStatusFilter(e.target.value as TicketScanStatus | '');
            }}
            aria-label="Filter scans by status"
          >
            <option value="">All scan statuses</option>
            {SCAN_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket Code</th>
                <th>Event</th>
                <th>Status</th>
                <th>Scanned At</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="empty-state">
                    Loading scans…
                  </td>
                </tr>
              ) : filteredScans.length === 0 ? (
                <tr>
                  <td colSpan={4} className="empty-state">
                    No gate scans recorded yet.
                  </td>
                </tr>
              ) : (
                filteredScans.map((scan) => (
                  <tr key={scan.id}>
                    <td className="mono">
                      <strong>{scan.ticket_code}</strong>
                    </td>
                    <td>
                      {scan.event_id
                        ? eventTitleMap.get(scan.event_id) ?? 'Event'
                        : '—'}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          scan.status === 'VALID'
                            ? 'badge-status-published'
                            : scan.status === 'ALREADY_USED' ||
                                scan.status === 'PAYMENT_PENDING'
                              ? 'badge-status-completed'
                              : 'badge-status-cancelled'
                        }`}
                      >
                        {scan.status}
                      </span>
                    </td>
                    <td>{new Date(scan.scanned_at).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedEvent && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-event-detail-title"
          onClick={() => setSelectedEvent(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="admin-event-detail-title">{selectedEvent.title}</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedEvent(null)}
              >
                Close
              </button>
            </div>

            <div className="form-stack">
              <div className="kv-list">
                <div className="kv-row">
                  <span className="kv-key">Organization</span>
                  <span className="kv-val">
                    {orgNameMap.get(selectedEvent.organizer_id) ?? selectedEvent.organizer_id}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Status</span>
                  <span className="kv-val">
                    <span className={`badge badge-status-${selectedEvent.status}`}>
                      {selectedEvent.status}
                    </span>
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Venue</span>
                  <span className="kv-val">{selectedEvent.venue}</span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Description</span>
                  <span className="kv-val">{selectedEvent.description}</span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Start Time</span>
                  <span className="kv-val">
                    {new Date(selectedEvent.start_time).toLocaleString()}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">End Time</span>
                  <span className="kv-val">
                    {new Date(selectedEvent.end_time).toLocaleString()}
                  </span>
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: '0.92rem', marginBottom: 8 }}>Ticket Tiers</h3>
                {loadingTicketTypes ? (
                  <p className="field-hint">Loading ticket tiers…</p>
                ) : eventTicketTypes.length === 0 ? (
                  <p className="field-hint">No ticket types configured for this event.</p>
                ) : (
                  <div className="kv-list">
                    {eventTicketTypes.map((tt) => (
                      <div key={tt.id} className="kv-row">
                        <span className="kv-key">
                          {tt.name} ({tt.active ? 'active' : 'inactive'})
                        </span>
                        <span className="kv-val">
                          {tt.price.toFixed(2)} · {tt.sold_quantity}/{tt.quantity} sold
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export default AdminEventsPage;

