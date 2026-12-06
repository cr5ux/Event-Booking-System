import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout } from '../../../components/AppLayout';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { eventService } from '../../../services/event';
import { organizerService } from '../../../services/organizer';
import { EVENT_STATUSES } from '../../../types/event';
import type { EditEventInput, Event, EventStatus } from '../../../types/event';
import type { User } from '../../../types/user';

function toDateTimeLocal(isoString?: string): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function EventsPage() {
  const { clearSession } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState<Event[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<EventStatus | ''>('');
  const [searchFilter, setSearchFilter] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  // Create / Edit modal state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [venue, setVenue] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Inspect / Staff assignment modal state
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [assignUserId, setAssignUserId] = useState('');
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    Promise.all([eventService.listEvents(), organizerService.getOrganizerMembers()])
      .then(([eventList, memberList]) => {
        if (!active) return;
        setEvents(eventList);
        setMembers(memberList);
        setPageError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
          clearSession();
          navigate('/login', { replace: true });
          return;
        }
        setPageError(err instanceof ApiError ? err.message : 'Failed to load events.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshTick, clearSession, navigate]);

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

  const filteredEvents = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusFilter && ev.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q)
      );
    });
  }, [events, statusFilter, searchFilter]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setTitle('');
    setDescription('');
    setVenue('');
    setStartTime('');
    setEndTime('');
    setImageUrl('');
    setSelectedStaffIds([]);
    setFormError(null);
    setFormModalOpen(true);
  };

  const openEditModal = (ev: Event) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setDescription(ev.description);
    setVenue(ev.venue);
    setStartTime(toDateTimeLocal(ev.start_time));
    setEndTime(toDateTimeLocal(ev.end_time));
    setImageUrl(ev.image_url ?? '');
    setSelectedStaffIds(ev.staff ?? []);
    setFormError(null);
    setFormModalOpen(true);
  };

  const toggleStaffSelection = (userId: string) => {
    setSelectedStaffIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const handleSaveEvent = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim() || !description.trim() || !venue.trim()) {
      setFormError('Title, description, and venue are required.');
      return;
    }
    if (!startTime || !endTime) {
      setFormError('Start time and end time are required.');
      return;
    }

    const startDate = new Date(startTime);
    const endDate = new Date(endTime);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setFormError('Please enter valid start and end dates.');
      return;
    }
    if (endDate <= startDate) {
      setFormError('End time must be after start time.');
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

    setFormSubmitting(true);
    try {
      if (editingEvent) {
        await eventService.updateEvent(editingEvent.id, payload);
        setActionSuccess(`Updated event "${payload.title}".`);
      } else {
        const created = await eventService.createEvent(payload);
        setActionSuccess(`Created draft event "${created.title}".`);
      }
      setFormModalOpen(false);
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save event.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleStatusChange = async (
    ev: Event,
    action: 'publish' | 'cancel' | 'complete',
  ) => {
    setPageError(null);
    setActionSuccess(null);
    setBusyEventId(ev.id);

    try {
      if (action === 'publish') await eventService.publishEvent(ev.id);
      if (action === 'cancel') await eventService.cancelEvent(ev.id);
      if (action === 'complete') await eventService.completeEvent(ev.id);

      setActionSuccess(`Event "${ev.title}" status updated.`);
      if (selectedEvent?.id === ev.id) {
        const updated = await eventService.getEventById(ev.id);
        setSelectedEvent(updated);
      }
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to update event status.');
    } finally {
      setBusyEventId(null);
    }
  };

  const handleAssignStaff = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedEvent || !assignUserId) return;
    setModalError(null);
    setAssignSubmitting(true);

    try {
      await eventService.assignEventStaff(selectedEvent.id, assignUserId);
      const refreshed = await eventService.getEventById(selectedEvent.id);
      setSelectedEvent(refreshed);
      setAssignUserId('');
      setActionSuccess(`Assigned staff member to "${selectedEvent.title}".`);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : 'Failed to assign staff.');
    } finally {
      setAssignSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Events Management</h1>
          <p>Create, edit, publish, complete, or cancel events and assign organization staff.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          + Create Event
        </button>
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

      <section className="card">
        <h2 className="card-title">Organizer Events</h2>
        <p className="card-subtitle">
          Managed via <code>/api/events</code> for your organization.
        </p>

        <div className="toolbar">
          <input
            className="input toolbar-grow"
            type="search"
            placeholder="Search events by title, venue, or description…"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
          />

          <select
            className="select"
            style={{ maxWidth: 180 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as EventStatus | '')}
            aria-label="Filter by event status"
          >
            <option value="">All statuses</option>
            {EVENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={loading}
            onClick={() => {
              setLoading(true);
              setRefreshTick((t) => t + 1);
            }}
          >
            Refresh
          </button>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Venue</th>
                <th>Schedule</th>
                <th>Staff</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    Loading events…
                  </td>
                </tr>
              ) : filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    No events found. Click &ldquo;+ Create Event&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => {
                  const isBusy = busyEventId === ev.id;
                  return (
                    <tr key={ev.id}>
                      <td>
                        <Link to={`/events/${ev.id}`}>
                          <strong>{ev.title}</strong>
                        </Link>
                      </td>
                      <td>{ev.venue}</td>
                      <td>
                        <div>{new Date(ev.start_time).toLocaleString()}</div>
                        <div className="field-hint">
                          to {new Date(ev.end_time).toLocaleString()}
                        </div>
                      </td>
                      <td>{ev.staff?.length ?? 0}</td>
                      <td>
                        <span className={`badge badge-status-${ev.status}`}>
                          {ev.status}
                        </span>
                      </td>
                      <td>
                        <div className="action-row">
                          <Link
                            to={`/events/${ev.id}`}
                            className="btn btn-secondary btn-sm"
                          >
                            Details
                          </Link>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setModalError(null);
                              setAssignUserId('');
                              setSelectedEvent(ev);
                            }}
                          >
                            Quick View
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEditModal(ev)}
                          >
                            Edit
                          </button>
                          {ev.status === 'draft' && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(ev, 'publish')}
                            >
                              Publish
                            </button>
                          )}
                          {ev.status === 'published' && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(ev, 'complete')}
                            >
                              Complete
                            </button>
                          )}
                          {(ev.status === 'draft' || ev.status === 'published') && (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(ev, 'cancel')}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {formModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-form-title"
          onClick={() => setFormModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="event-form-title">
                {editingEvent ? 'Edit Event' : 'Create Draft Event'}
              </h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setFormModalOpen(false)}
              >
                Cancel
              </button>
            </div>

            <form className="form-stack" onSubmit={handleSaveEvent} noValidate>
              {formError && (
                <div className="alert alert-error" role="alert">
                  {formError}
                </div>
              )}

              <div className="field">
                <label htmlFor="event-title">Title</label>
                <input
                  id="event-title"
                  className="input"
                  type="text"
                  placeholder="Summer Tech Summit"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={formSubmitting}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="event-venue">Venue</label>
                <input
                  id="event-venue"
                  className="input"
                  type="text"
                  placeholder="Grand Convention Hall"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  disabled={formSubmitting}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="event-description">Description</label>
                <textarea
                  id="event-description"
                  className="textarea"
                  placeholder="Describe the event schedule, speakers, or entry notes…"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={formSubmitting}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="event-start">Start Time</label>
                  <input
                    id="event-start"
                    className="input"
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    disabled={formSubmitting}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="event-end">End Time</label>
                  <input
                    id="event-end"
                    className="input"
                    type="datetime-local"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    disabled={formSubmitting}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="event-image">Image URL (optional)</label>
                <input
                  id="event-image"
                  className="input"
                  type="url"
                  placeholder="https://example.com/banner.jpg"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  disabled={formSubmitting}
                />
              </div>

              <div className="field">
                <label>Assigned Staff (POS &amp; Scanner)</label>
                {assignableStaff.length === 0 ? (
                  <span className="field-hint">
                    No POS or Scanner staff available yet. Register staff in Users &amp; Staff or Organization.
                  </span>
                ) : (
                  <div className="checkbox-list">
                    {assignableStaff.map((member) => (
                      <label key={member.id} className="checkbox-item">
                        <span className="checkbox-item-left">
                          <input
                            type="checkbox"
                            checked={selectedStaffIds.includes(member.id)}
                            onChange={() => toggleStaffSelection(member.id)}
                            disabled={formSubmitting}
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
                disabled={formSubmitting}
              >
                {formSubmitting
                  ? 'Saving event…'
                  : editingEvent
                    ? 'Save changes'
                    : 'Create draft event'}
              </button>
            </form>
          </div>
        </div>
      )}

      {selectedEvent && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-detail-title"
          onClick={() => setSelectedEvent(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="event-detail-title">{selectedEvent.title}</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedEvent(null)}
              >
                Close
              </button>
            </div>

            <div className="form-stack">
              {modalError && (
                <div className="alert alert-error" role="alert">
                  {modalError}
                </div>
              )}

              <div className="kv-list">
                <div className="kv-row">
                  <span className="kv-key">ID</span>
                  <span className="kv-val mono">{selectedEvent.id}</span>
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
                {selectedEvent.image_url && (
                  <div className="kv-row">
                    <span className="kv-key">Image URL</span>
                    <span className="kv-val mono">{selectedEvent.image_url}</span>
                  </div>
                )}
              </div>

              <div>
                <h3 style={{ fontSize: '0.92rem', marginBottom: 8 }}>Assigned Staff</h3>
                {!selectedEvent.staff || selectedEvent.staff.length === 0 ? (
                  <p className="field-hint">No staff members assigned yet.</p>
                ) : (
                  <div className="kv-list">
                    {selectedEvent.staff.map((staffId) => {
                      const member = memberMap.get(staffId);
                      return (
                        <div key={staffId} className="kv-row">
                          <span className="kv-key">
                            {member ? `${member.name} (@${member.username})` : staffId}
                          </span>
                          <span className="kv-val">
                            {member ? (
                              <span className={`badge badge-role-${member.role}`}>
                                {member.role}
                              </span>
                            ) : (
                              <span className="mono">{staffId}</span>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <form className="toolbar" style={{ marginBottom: 0 }} onSubmit={handleAssignStaff}>
                <select
                  className="select toolbar-grow"
                  value={assignUserId}
                  onChange={(e) => setAssignUserId(e.target.value)}
                  disabled={assignSubmitting}
                  aria-label="Select organization member to assign"
                >
                  <option value="">Assign staff member…</option>
                  {assignableStaff
                    .filter((m) => !(selectedEvent.staff ?? []).includes(m.id))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} (@{m.username} · {m.role})
                      </option>
                    ))}
                </select>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={!assignUserId || assignSubmitting}
                >
                  {assignSubmitting ? 'Assigning…' : 'Assign'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export default EventsPage;

