import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppLayout } from '../../../components/AppLayout';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { eventService } from '../../../services/event';
import { organizerService } from '../../../services/organizer';
import { ticketService } from '../../../services/ticket';
import type { EditEventInput, Event } from '../../../types/event';
import type { AttendanceSummary, TicketType } from '../../../types/ticket';
import type { User } from '../../../types/user';
import { formatSaleWindow } from '../../../utils/ticketSale';

function toDateTimeLocal(isoString?: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { clearSession } = useAuth();
  const navigate = useNavigate();

  const [event, setEvent] = useState<Event | null>(null);
  const [members, setMembers] = useState<User[]>([]);
  const [ticketTypes, setTicketTypes] = useState<TicketType[]>([]);
  const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Ticket type modal state
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [editingTicketType, setEditingTicketType] = useState<TicketType | null>(null);
  const [ttName, setTtName] = useState('');
  const [ttPrice, setTtPrice] = useState('0');
  const [ttQuantity, setTtQuantity] = useState('50');
  const [ttDescription, setTtDescription] = useState('');
  const [ttSaleStart, setTtSaleStart] = useState('');
  const [ttSaleEnd, setTtSaleEnd] = useState('');
  const [ttActive, setTtActive] = useState(true);
  const [ttSubmitting, setTtSubmitting] = useState(false);
  const [ttError, setTtError] = useState<string | null>(null);
  const [deletingTicketId, setDeletingTicketId] = useState<string | null>(null);

  // Status transitions
  const [statusBusy, setStatusBusy] = useState(false);

  // Assign staff
  const [assignUserId, setAssignUserId] = useState('');
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  // Edit event modal
  const [editOpen, setEditOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [venue, setVenue] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;

    Promise.all([
      eventService.getEventById(id),
      organizerService.getOrganizerMembers(),
      ticketService.listTicketTypes(id),
      ticketService.getAttendance(id),
    ])
      .then(([eventData, memberList, ticketTypeList, attendanceData]) => {
        if (!active) return;
        setEvent(eventData);
        setMembers(memberList);
        setTicketTypes(ticketTypeList);
        setAttendance(attendanceData);
        setPageError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
          clearSession();
          navigate('/login', { replace: true });
          return;
        }
        setPageError(err instanceof ApiError ? err.message : 'Failed to load event.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, refreshTick, clearSession, navigate]);

  const memberMap = useMemo(() => {
    const map = new Map<string, User>();
    for (const m of members) {
      map.set(m.id, m);
    }
    return map;
  }, [members]);

  const assignableStaff = useMemo(
    () => members.filter((m) => m.role !== 'organizer'),
    [members],
  );

  const unassignedMembers = useMemo(() => {
    const assigned = new Set(event?.staff ?? []);
    return assignableStaff.filter((m) => !assigned.has(m.id));
  }, [assignableStaff, event]);

  const organizerOwner = useMemo(
    () => members.find((m) => m.role === 'organizer') ?? null,
    [members],
  );

  const openEditModal = () => {
    if (!event) return;
    setTitle(event.title);
    setDescription(event.description);
    setVenue(event.venue);
    setStartTime(toDateTimeLocal(event.start_time));
    setEndTime(toDateTimeLocal(event.end_time));
    setImageUrl(event.image_url ?? '');
    setSelectedStaffIds(event.staff ?? []);
    setEditError(null);
    setEditOpen(true);
  };

  const toggleStaffSelection = (userId: string) => {
    setSelectedStaffIds((prev) =>
      prev.includes(userId) ? prev.filter((item) => item !== userId) : [...prev, userId],
    );
  };

  const handleSaveEdit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!event) return;
    setEditError(null);

    if (!title.trim() || !description.trim() || !venue.trim()) {
      setEditError('Title, description, and venue are required.');
      return;
    }
    if (!startTime || !endTime) {
      setEditError('Start time and end time are required.');
      return;
    }

    const startDate = new Date(startTime);
    const endDate = new Date(endTime);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setEditError('Please enter valid start and end dates.');
      return;
    }
    if (endDate <= startDate) {
      setEditError('End time must be after start time.');
      return;
    }

    const payload: EditEventInput = {
      title: title.trim(),
      description: description.trim(),
      venue: venue.trim(),
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      image_url: imageUrl.trim() ? imageUrl.trim() : null,
      staff: selectedStaffIds,
    };

    setEditSubmitting(true);
    try {
      await eventService.updateEvent(event.id, payload);
      setActionSuccess(`Updated event "${payload.title}".`);
      setEditOpen(false);
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setEditError(err instanceof ApiError ? err.message : 'Failed to update event.');
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleStatusChange = async (action: 'publish' | 'cancel' | 'complete') => {
    if (!event) return;
    setPageError(null);
    setActionSuccess(null);
    setStatusBusy(true);

    try {
      if (action === 'publish') await eventService.publishEvent(event.id);
      if (action === 'cancel') await eventService.cancelEvent(event.id);
      if (action === 'complete') await eventService.completeEvent(event.id);

      setActionSuccess(`Event status updated.`);
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setPageError(
        err instanceof ApiError ? err.message : 'Failed to update event status.',
      );
    } finally {
      setStatusBusy(false);
    }
  };

  const handleAssignStaff = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!event || !assignUserId) return;
    setPageError(null);
    setActionSuccess(null);
    setAssignSubmitting(true);

    try {
      await eventService.assignEventStaff(event.id, assignUserId);
      setAssignUserId('');
      setActionSuccess('Assigned staff member to this event.');
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to assign staff.');
    } finally {
      setAssignSubmitting(false);
    }
  };

  const openCreateTicketModal = () => {
    setEditingTicketType(null);
    setTtName('');
    setTtPrice('0');
    setTtQuantity('50');
    setTtDescription('');
    setTtSaleStart('');
    setTtSaleEnd('');
    setTtActive(true);
    setTtError(null);
    setTicketModalOpen(true);
  };

  const openEditTicketModal = (tt: TicketType) => {
    setEditingTicketType(tt);
    setTtName(tt.name);
    setTtPrice(String(tt.price));
    setTtQuantity(String(tt.quantity));
    setTtDescription(tt.description);
    setTtSaleStart(toDateTimeLocal(tt.sale_start));
    setTtSaleEnd(toDateTimeLocal(tt.sale_end));
    setTtActive(tt.active);
    setTtError(null);
    setTicketModalOpen(true);
  };

  const handleSaveTicketType = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!event) return;
    setTtError(null);

    if (!ttName.trim()) {
      setTtError('Ticket type name is required.');
      return;
    }

    const parsedPrice = Number(ttPrice);
    const parsedQuantity = Number.parseInt(ttQuantity, 10);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setTtError('Price must be 0 or greater.');
      return;
    }
    if (Number.isNaN(parsedQuantity) || parsedQuantity < 0) {
      setTtError('Quantity must be a non-negative integer.');
      return;
    }

    const saleStartDate = ttSaleStart ? new Date(ttSaleStart) : null;
    const saleEndDate = ttSaleEnd ? new Date(ttSaleEnd) : null;
    if (saleStartDate && Number.isNaN(saleStartDate.getTime())) {
      setTtError('Sale start date is invalid.');
      return;
    }
    if (saleEndDate && Number.isNaN(saleEndDate.getTime())) {
      setTtError('Sale end date is invalid.');
      return;
    }
    if (saleStartDate && saleEndDate && saleEndDate.getTime() <= saleStartDate.getTime()) {
      setTtError('Sale end must be after sale start.');
      return;
    }

    const saleStartIso = saleStartDate ? saleStartDate.toISOString() : undefined;
    const saleEndIso = saleEndDate ? saleEndDate.toISOString() : undefined;

    setTtSubmitting(true);
    try {
      if (editingTicketType) {
        await ticketService.updateTicketType(event.id, {
          event_id: event.id,
          ticket_type_id: editingTicketType.id,
          name: ttName.trim(),
          price: parsedPrice,
          quantity: parsedQuantity,
          description: ttDescription.trim(),
          sale_start: saleStartIso,
          sale_end: saleEndIso,
          active: ttActive,
        });
        setActionSuccess(`Updated ticket type "${ttName.trim()}".`);
      } else {
        const created = await ticketService.createTicketType(event.id, {
          event_id: event.id,
          name: ttName.trim(),
          price: parsedPrice,
          quantity: parsedQuantity,
          description: ttDescription.trim(),
          sale_start: saleStartIso,
          sale_end: saleEndIso,
          active: ttActive,
        });
        setActionSuccess(`Created ticket type "${created.name}".`);
      }
      setTicketModalOpen(false);
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setTtError(err instanceof ApiError ? err.message : 'Failed to save ticket type.');
    } finally {
      setTtSubmitting(false);
    }
  };

  const handleDeleteTicketType = async (tt: TicketType) => {
    if (!event) return;
    setPageError(null);
    setActionSuccess(null);
    setDeletingTicketId(tt.id);

    try {
      await ticketService.deleteTicketType(event.id, tt.id);
      setActionSuccess(`Deleted ticket type "${tt.name}".`);
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setPageError(
        err instanceof ApiError ? err.message : 'Failed to delete ticket type.',
      );
    } finally {
      setDeletingTicketId(null);
    }
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <div className="action-row" style={{ marginBottom: 6 }}>
            <Link to="/events" className="field-hint">
              &larr; Back to Events
            </Link>
            {event && (
              <span className={`badge badge-status-${event.status}`}>{event.status}</span>
            )}
          </div>
          <h1>{loading ? 'Loading Event…' : event?.title ?? 'Event Details'}</h1>
          <p>{event ? event.venue : 'Inspect schedule, status transitions, and staff assignments.'}</p>
        </div>

        {event && (
          <div className="action-row">
            <button type="button" className="btn btn-secondary" onClick={openEditModal}>
              Edit Event
            </button>
            {event.status === 'draft' && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={statusBusy}
                onClick={() => handleStatusChange('publish')}
              >
                Publish Event
              </button>
            )}
            {event.status === 'published' && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={statusBusy}
                onClick={() => handleStatusChange('complete')}
              >
                Complete Event
              </button>
            )}
            {(event.status === 'draft' || event.status === 'published') && (
              <button
                type="button"
                className="btn btn-danger-outline"
                disabled={statusBusy}
                onClick={() => handleStatusChange('cancel')}
              >
                Cancel Event
              </button>
            )}
          </div>
        )}
      </div>

      {actionSuccess && (
        <div className="alert alert-success" role="status">
          {actionSuccess}
        </div>
      )}

      {pageError && (
        <div className="alert alert-error" role="alert">
          {pageError}
        </div>
      )}

      {loading ? (
        <section className="card">
          <div className="empty-state">Loading event details…</div>
        </section>
      ) : !event ? (
        <section className="card">
          <div className="empty-state">
            Event not found. <Link to="/events">Return to Events</Link>
          </div>
        </section>
      ) : (
        <>
          <div className="grid-2">
            <section className="card">
              <h2 className="card-title">Event Information</h2>
              <p className="card-subtitle">
                Loaded from <code>GET /api/events/{event.id}</code>.
              </p>
              <div className="kv-list">
                <div className="kv-row">
                  <span className="kv-key">Event ID</span>
                  <span className="kv-val mono">{event.id}</span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Organizer ID</span>
                  <span className="kv-val mono">{event.organizer_id}</span>
                </div>
                {organizerOwner && (
                  <>
                    <div className="kv-row">
                      <span className="kv-key">Organizer Name</span>
                      <span className="kv-val">
                        {organizerOwner.name} (@{organizerOwner.username})
                      </span>
                    </div>
                    <div className="kv-row">
                      <span className="kv-key">Organizer Email</span>
                      <span className="kv-val">{organizerOwner.email}</span>
                    </div>
                  </>
                )}
                <div className="kv-row">
                  <span className="kv-key">Venue</span>
                  <span className="kv-val">{event.venue}</span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Start Time</span>
                  <span className="kv-val">
                    {new Date(event.start_time).toLocaleString()}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">End Time</span>
                  <span className="kv-val">
                    {new Date(event.end_time).toLocaleString()}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Created</span>
                  <span className="kv-val">
                    {new Date(event.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Updated</span>
                  <span className="kv-val">
                    {new Date(event.updated_at).toLocaleString()}
                  </span>
                </div>
              </div>
            </section>

            <section className="card">
              <h2 className="card-title">Description &amp; Media</h2>
              <p className="card-subtitle">Event summary and optional cover image.</p>
              <div className="form-stack">
                <p style={{ color: 'var(--text-strong)', lineHeight: 1.6 }}>
                  {event.description}
                </p>
                {event.image_url ? (
                  <div>
                    <div className="field-hint" style={{ marginBottom: 6 }}>
                      Cover Image (<span className="mono">{event.image_url}</span>)
                    </div>
                    <img
                      src={event.image_url}
                      alt={event.title}
                      style={{
                        width: '100%',
                        maxHeight: 220,
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border)',
                      }}
                    />
                  </div>
                ) : (
                  <div className="alert alert-info">
                    <span>No cover image URL set for this event.</span>
                  </div>
                )}
              </div>
            </section>
          </div>

          <section className="card">
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="card-title">Assigned Event Staff</h2>
                <p className="card-subtitle" style={{ marginBottom: 0 }}>
                  Organization members authorized to operate this event.
                </p>
              </div>
            </div>

            <form className="toolbar" onSubmit={handleAssignStaff}>
              <select
                className="select toolbar-grow"
                value={assignUserId}
                onChange={(e) => setAssignUserId(e.target.value)}
                disabled={assignSubmitting || unassignedMembers.length === 0}
                aria-label="Select organization member to assign"
              >
                <option value="">
                  {unassignedMembers.length === 0
                    ? 'All organization members are already assigned'
                    : 'Select organization member to assign…'}
                </option>
                {unassignedMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (@{m.username} · {m.role})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!assignUserId || assignSubmitting}
              >
                {assignSubmitting ? 'Assigning…' : 'Assign Staff'}
              </button>
            </form>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>User ID</th>
                  </tr>
                </thead>
                <tbody>
                  {!event.staff || event.staff.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="empty-state">
                        No staff assigned to this event yet.
                      </td>
                    </tr>
                  ) : (
                    event.staff.map((staffId) => {
                      const member = memberMap.get(staffId);
                      return (
                        <tr key={staffId}>
                          <td>
                            <strong>{member?.name ?? 'Organization Member'}</strong>
                          </td>
                          <td className="mono">
                            {member ? `@${member.username}` : '—'}
                          </td>
                          <td>{member?.email ?? '—'}</td>
                          <td>
                            {member ? (
                              <span className={`badge badge-role-${member.role}`}>
                                {member.role}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="mono">{staffId}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <div className="page-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="card-title">Ticket Types</h2>
                <p className="card-subtitle" style={{ marginBottom: 0 }}>
                  Configure ticket tiers, pricing, capacity, and availability for this event.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openCreateTicketModal}
              >
                + Add Ticket Type
              </button>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Price</th>
                    <th>Capacity</th>
                    <th>Sold</th>
                    <th>Sale Window</th>
                    <th>Status</th>
                    <th>Ticket Type ID</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {ticketTypes.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="empty-state">
                        No ticket types configured yet. Click &ldquo;+ Add Ticket Type&rdquo; to create one.
                      </td>
                    </tr>
                  ) : (
                    ticketTypes.map((tt) => (
                      <tr key={tt.id}>
                        <td>
                          <strong>{tt.name}</strong>
                          {tt.description && (
                            <div className="field-hint">{tt.description}</div>
                          )}
                        </td>
                        <td>{tt.price.toFixed(2)}</td>
                        <td>{tt.quantity}</td>
                        <td>
                          {tt.sold_quantity} / {tt.quantity}
                        </td>
                        <td className="field-hint">
                          {formatSaleWindow(tt.sale_start, tt.sale_end)}
                        </td>
                        <td>
                          <span
                            className={`badge ${tt.active ? 'badge-status-published' : 'badge-status-draft'}`}
                          >
                            {tt.active ? 'active' : 'inactive'}
                          </span>
                        </td>
                        <td className="mono">{tt.id}</td>
                        <td>
                          <div className="action-row">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openEditTicketModal(tt)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              disabled={tt.sold_quantity > 0 || deletingTicketId === tt.id}
                              title={
                                tt.sold_quantity > 0
                                  ? 'Cannot delete ticket type with purchases'
                                  : 'Delete ticket type'
                              }
                              onClick={() => handleDeleteTicketType(tt)}
                            >
                              {deletingTicketId === tt.id ? 'Deleting…' : 'Delete'}
                            </button>
                          </div>
                        </td>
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
                <h2 className="card-title">Event Attendance (Valid Scans)</h2>
                <p className="card-subtitle" style={{ marginBottom: 0 }}>
                  {attendance?.checked_in_tickets ?? 0} checked-in ticket(s) across{' '}
                  {attendance?.total_valid_scans ?? 0} valid gate scan(s).
                </p>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Ticket Code</th>
                    <th>Attendee</th>
                    <th>Email</th>
                    <th>Qty</th>
                    <th>Channel</th>
                    <th>Scanned By</th>
                    <th>Checked In At</th>
                  </tr>
                </thead>
                <tbody>
                  {!attendance || attendance.records.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="empty-state">
                        No valid gate check-ins recorded for this event yet.
                      </td>
                    </tr>
                  ) : (
                    attendance.records.map((rec) => (
                      <tr key={rec.scan_id}>
                        <td className="mono">
                          <strong>{rec.ticket_code}</strong>
                        </td>
                        <td>{rec.buyer_name || '—'}</td>
                        <td>{rec.buyer_email || '—'}</td>
                        <td>{rec.quantity}</td>
                        <td>
                          <span className="badge badge-status-draft">{rec.channel}</span>
                        </td>
                        <td>{rec.scanner_name || 'Scanner'}</td>
                        <td>{new Date(rec.scanned_at).toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {editOpen && event && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-detail-edit-title"
          onClick={() => setEditOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="event-detail-edit-title">Edit Event</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </button>
            </div>

            <form className="form-stack" onSubmit={handleSaveEdit} noValidate>
              {editError && (
                <div className="alert alert-error" role="alert">
                  {editError}
                </div>
              )}

              <div className="field">
                <label htmlFor="detail-edit-title">Title</label>
                <input
                  id="detail-edit-title"
                  className="input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={editSubmitting}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="detail-edit-venue">Venue</label>
                <input
                  id="detail-edit-venue"
                  className="input"
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  disabled={editSubmitting}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="detail-edit-description">Description</label>
                <textarea
                  id="detail-edit-description"
                  className="textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={editSubmitting}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="detail-edit-start">Start Time</label>
                  <input
                    id="detail-edit-start"
                    className="input"
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    disabled={editSubmitting}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="detail-edit-end">End Time</label>
                  <input
                    id="detail-edit-end"
                    className="input"
                    type="datetime-local"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    disabled={editSubmitting}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="detail-edit-image">Image URL (optional)</label>
                <input
                  id="detail-edit-image"
                  className="input"
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  disabled={editSubmitting}
                />
              </div>

              <div className="field">
                <label>Assigned Staff (POS &amp; Scanner)</label>
                {assignableStaff.length === 0 ? (
                  <span className="field-hint">No POS or Scanner staff available.</span>
                ) : (
                  <div className="checkbox-list">
                    {assignableStaff.map((member) => (
                      <label key={member.id} className="checkbox-item">
                        <span className="checkbox-item-left">
                          <input
                            type="checkbox"
                            checked={selectedStaffIds.includes(member.id)}
                            onChange={() => toggleStaffSelection(member.id)}
                            disabled={editSubmitting}
                          />
                          <span>
                            {member.name} <span className="mono">(@{member.username})</span>
                          </span>
                        </span>
                        <span className={`badge badge-role-${member.role}`}>
                          {member.role}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={editSubmitting}
              >
                {editSubmitting ? 'Saving changes…' : 'Save changes'}
              </button>
            </form>
          </div>
        </div>
      )}

      {ticketModalOpen && event && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-type-modal-title"
          onClick={() => setTicketModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="ticket-type-modal-title">
                {editingTicketType ? 'Edit Ticket Type' : 'Create Ticket Type'}
              </h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setTicketModalOpen(false)}
              >
                Cancel
              </button>
            </div>

            <form className="form-stack" onSubmit={handleSaveTicketType} noValidate>
              {ttError && (
                <div className="alert alert-error" role="alert">
                  {ttError}
                </div>
              )}

              <div className="field">
                <label htmlFor="tt-name">Ticket Name</label>
                <input
                  id="tt-name"
                  className="input"
                  type="text"
                  placeholder="VIP Pass / General Admission"
                  value={ttName}
                  onChange={(e) => setTtName(e.target.value)}
                  disabled={ttSubmitting}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="tt-price">Price</label>
                  <input
                    id="tt-price"
                    className="input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={ttPrice}
                    onChange={(e) => setTtPrice(e.target.value)}
                    disabled={ttSubmitting}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="tt-quantity">Total Quantity</label>
                  <input
                    id="tt-quantity"
                    className="input"
                    type="number"
                    min={editingTicketType?.sold_quantity ?? 0}
                    step="1"
                    value={ttQuantity}
                    onChange={(e) => setTtQuantity(e.target.value)}
                    disabled={ttSubmitting}
                    required
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="tt-sale-start">Sale Start (optional)</label>
                  <input
                    id="tt-sale-start"
                    type="datetime-local"
                    className="input"
                    value={ttSaleStart}
                    onChange={(e) => setTtSaleStart(e.target.value)}
                    disabled={ttSubmitting}
                  />
                </div>
                <div className="field">
                  <label htmlFor="tt-sale-end">Sale End (optional)</label>
                  <input
                    id="tt-sale-end"
                    type="datetime-local"
                    className="input"
                    value={ttSaleEnd}
                    onChange={(e) => setTtSaleEnd(e.target.value)}
                    disabled={ttSubmitting}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="tt-description">Description</label>
                <textarea
                  id="tt-description"
                  className="textarea"
                  placeholder="Perks, seating zone, or entry restrictions…"
                  value={ttDescription}
                  onChange={(e) => setTtDescription(e.target.value)}
                  disabled={ttSubmitting}
                />
              </div>

              <label className="checkbox-item">
                <span className="checkbox-item-left">
                  <input
                    type="checkbox"
                    checked={ttActive}
                    onChange={(e) => setTtActive(e.target.checked)}
                    disabled={ttSubmitting}
                  />
                  <span>Active (available for ticket purchases)</span>
                </span>
              </label>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={ttSubmitting}
              >
                {ttSubmitting
                  ? 'Saving ticket type…'
                  : editingTicketType
                    ? 'Save changes'
                    : 'Create ticket type'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export default EventDetailPage;

