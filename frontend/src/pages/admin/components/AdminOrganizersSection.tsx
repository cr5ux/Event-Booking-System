import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Event } from '../../../types/event';
import type { Organizer } from '../../../types/organizer';
import { formatDateTime, formatInteger, formatShortDate, getInitials } from '../../../utils/format';

type OrganizerSort = 'newest' | 'name' | 'events';

interface AdminOrganizersSectionProps {
  loading: boolean;
  organizers: Organizer[];
  events: Event[];
  error: string | null;
}

const DEFAULT_VISIBLE_LIMIT = 8;

export function AdminOrganizersSection({
  loading,
  organizers,
  events,
  error,
}: AdminOrganizersSectionProps) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<OrganizerSort>('newest');
  const [showAll, setShowAll] = useState(false);
  const [selectedOrganizer, setSelectedOrganizer] = useState<Organizer | null>(null);

  useEffect(() => {
    if (!selectedOrganizer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedOrganizer(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrganizer]);

  const eventsByOrgMap = useMemo(() => {
    const map = new Map<string, Event[]>();
    for (const ev of events) {
      const list = map.get(ev.organizer_id);
      if (list) {
        list.push(ev);
      } else {
        map.set(ev.organizer_id, [ev]);
      }
    }
    return map;
  }, [events]);

  const filteredOrganizers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matched = query
      ? organizers.filter((org) => {
          const owner = org.users?.find((u) => u.role === 'organizer');
          return (
            org.name.toLowerCase().includes(query) ||
            org.description.toLowerCase().includes(query) ||
            (owner?.email.toLowerCase().includes(query) ?? false) ||
            (owner?.username.toLowerCase().includes(query) ?? false)
          );
        })
      : [...organizers];

    matched.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'events') {
        const countDiff =
          (eventsByOrgMap.get(b.id)?.length ?? 0) - (eventsByOrgMap.get(a.id)?.length ?? 0);
        if (countDiff !== 0) return countDiff;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return matched;
  }, [organizers, search, sortBy, eventsByOrgMap]);

  const visibleOrganizers = showAll
    ? filteredOrganizers
    : filteredOrganizers.slice(0, DEFAULT_VISIBLE_LIMIT);

  const selectedOrgEvents = selectedOrganizer
    ? eventsByOrgMap.get(selectedOrganizer.id) ?? []
    : [];

  return (
    <>
      <section className="card">
        <div className="card-header-row">
          <div>
            <h2 className="card-title">
              Registered Organizers{' '}
              {!loading && (
                <span className="count-pill" style={{ marginLeft: 6 }}>
                  {formatInteger(organizers.length)} total
                </span>
              )}
            </h2>
            <p className="card-subtitle">
              Organization profiles, event volume, and account leadership across the platform.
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
            placeholder="Search by organization name, description, owner email, or handle…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="select"
            style={{ maxWidth: 185 }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as OrganizerSort)}
            aria-label="Sort organizers"
          >
            <option value="newest">Newest registered</option>
            <option value="events">Most events</option>
            <option value="name">Name (A–Z)</option>
          </select>
          {search.trim() && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSearch('')}
            >
              Clear
            </button>
          )}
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
                <th>Events</th>
                <th>Members</th>
                <th>Joined</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    Loading registered organizers…
                  </td>
                </tr>
              ) : visibleOrganizers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    No organizers match your current filter.
                  </td>
                </tr>
              ) : (
                visibleOrganizers.map((org) => {
                  const owner = org.users?.find((u) => u.role === 'organizer');
                  const orgEvents = eventsByOrgMap.get(org.id) ?? [];
                  const publishedCount = orgEvents.filter((e) => e.status === 'published').length;

                  return (
                    <tr key={org.id}>
                      <td>
                        <div className="org-cell">
                          <span className="org-avatar" aria-hidden="true">
                            {getInitials(org.name)}
                          </span>
                          <div>
                            <strong>{org.name}</strong>
                            <div className="org-cell-sub">
                              {owner ? `${owner.name} · @${owner.username}` : 'Organization'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="table-desc-cell">
                        {org.description || <span className="field-hint">No description</span>}
                      </td>
                      <td>
                        <span className="count-pill tabular-nums">
                          {formatInteger(orgEvents.length)} total
                          {publishedCount > 0 ? ` · ${publishedCount} live` : ''}
                        </span>
                      </td>
                      <td className="tabular-nums">
                        {org.users ? formatInteger(org.users.length) : '—'}
                      </td>
                      <td>{formatShortDate(org.createdAt)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setSelectedOrganizer(org)}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredOrganizers.length > DEFAULT_VISIBLE_LIMIT && (
          <div className="pagination-bar">
            <span>
              Showing {visibleOrganizers.length} of {filteredOrganizers.length} matching
              organizations
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll ? 'Show fewer' : `Show all (${filteredOrganizers.length})`}
            </button>
          </div>
        )}
      </section>

      {selectedOrganizer && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-org-detail-title"
          onClick={() => setSelectedOrganizer(null)}
        >
          <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-org-hero">
                <span className="org-avatar org-avatar-lg" aria-hidden="true">
                  {getInitials(selectedOrganizer.name)}
                </span>
                <div>
                  <h2 id="admin-org-detail-title">{selectedOrganizer.name}</h2>
                  <p className="field-hint">
                    Joined {formatShortDate(selectedOrganizer.createdAt)} ·{' '}
                    {formatInteger(selectedOrgEvents.length)} event(s)
                  </p>
                </div>
              </div>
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
                <span className="kv-key">Organization ID</span>
                <span className="kv-val mono">{selectedOrganizer.id}</span>
              </div>
              {(() => {
                const owner = selectedOrganizer.users?.find((u) => u.role === 'organizer');
                if (!owner) return null;
                return (
                  <>
                    <div className="kv-row">
                      <span className="kv-key">Primary Owner</span>
                      <span className="kv-val">
                        {owner.name} (@{owner.username})
                      </span>
                    </div>
                    <div className="kv-row">
                      <span className="kv-key">Owner Email</span>
                      <span className="kv-val">{owner.email}</span>
                    </div>
                  </>
                );
              })()}
              <div className="kv-row">
                <span className="kv-key">Description</span>
                <span className="kv-val">
                  {selectedOrganizer.description || 'No description provided.'}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Created</span>
                <span className="kv-val">{formatDateTime(selectedOrganizer.createdAt)}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Last Updated</span>
                <span className="kv-val">{formatDateTime(selectedOrganizer.updatedAt)}</span>
              </div>
            </div>

            <div className="modal-section">
              <div className="modal-section-title">
                Events ({formatInteger(selectedOrgEvents.length)})
              </div>
              {selectedOrgEvents.length === 0 ? (
                <p className="field-hint">This organization has not created any events yet.</p>
              ) : (
                <div className="kv-list">
                  {selectedOrgEvents.slice(0, 5).map((ev) => (
                    <div key={ev.id} className="kv-row">
                      <span className="kv-key">
                        <strong style={{ color: 'var(--text-strong)' }}>{ev.title}</strong> ·{' '}
                        {ev.venue}
                      </span>
                      <span className="kv-val">
                        <span className={`badge badge-status-${ev.status}`}>{ev.status}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedOrganizer.users && selectedOrganizer.users.length > 0 && (
              <div className="modal-section">
                <div className="modal-section-title">
                  Team Members ({formatInteger(selectedOrganizer.users.length)})
                </div>
                <div className="kv-list">
                  {selectedOrganizer.users.slice(0, 6).map((member) => (
                    <div key={member.id} className="kv-row">
                      <span className="kv-key">
                        <strong style={{ color: 'var(--text-strong)' }}>{member.name}</strong> (@
                        {member.username})
                      </span>
                      <span className="kv-val">
                        <span className={`badge badge-role-${member.role}`}>{member.role}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

