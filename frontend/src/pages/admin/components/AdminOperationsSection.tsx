import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { Event, EventStatus } from '../../../types/event';
import type { AttendanceSummary, TicketScan, TicketScanStatus } from '../../../types/ticket';
import { computePercent, formatInteger, formatRelativeTime } from '../../../utils/format';

interface AdminOperationsSectionProps {
  loading: boolean;
  events: Event[];
  scans: TicketScan[];
  attendance: AttendanceSummary | null;
}

const EVENT_STATUS_META: Array<{
  key: EventStatus;
  label: string;
  barClass: string;
}> = [
  { key: 'published', label: 'Published', barClass: 'segment-success' },
  { key: 'draft', label: 'Draft', barClass: 'segment-slate' },
  { key: 'completed', label: 'Completed', barClass: 'segment-primary' },
  { key: 'cancelled', label: 'Cancelled', barClass: 'segment-danger' },
];

function getScanBadgeClass(status: TicketScanStatus): string {
  if (status === 'VALID') return 'badge-status-published';
  if (status === 'ALREADY_USED' || status === 'PAYMENT_PENDING') {
    return 'badge-status-completed';
  }
  return 'badge-status-cancelled';
}

export function AdminOperationsSection({
  loading,
  events,
  scans,
  attendance,
}: AdminOperationsSectionProps) {
  const eventTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of events) {
      map.set(ev.id, ev.title);
    }
    return map;
  }, [events]);

  const statusCounts = useMemo(() => {
    const counts: Record<EventStatus, number> = {
      published: 0,
      draft: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const ev of events) {
      if (ev.status in counts) {
        counts[ev.status] += 1;
      }
    }
    return counts;
  }, [events]);

  const topAttendanceEvents = useMemo(() => {
    const list = attendance?.by_event ?? [];
    return [...list]
      .sort((a, b) => b.checked_in_tickets - a.checked_in_tickets)
      .slice(0, 4);
  }, [attendance]);

  const maxCheckedIn = topAttendanceEvents[0]?.checked_in_tickets ?? 0;
  const recentScans = useMemo(() => scans.slice(0, 6), [scans]);

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-header-row">
          <div>
            <h2 className="card-title">Event Lifecycle &amp; Attendance</h2>
            <p className="card-subtitle">
              Status distribution across all events and highest check-in turnout.
            </p>
          </div>
          <Link to="/admin/events" className="btn btn-secondary btn-sm">
            All Events
          </Link>
        </div>

        <div className="status-dist-list">
          {EVENT_STATUS_META.map((item) => {
            const count = statusCounts[item.key];
            const pct = computePercent(count, events.length);
            return (
              <div key={item.key} className="status-dist-row">
                <div className="status-dist-head">
                  <span>{item.label}</span>
                  <strong className="tabular-nums">
                    {loading ? '—' : `${formatInteger(count)} (${pct.toFixed(0)}%)`}
                  </strong>
                </div>
                <div className="status-dist-track">
                  <div
                    className={`status-dist-fill ${item.barClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="subsection-divider">
          <div className="subsection-title">Top Checked-In Events</div>
          {loading ? (
            <div className="skeleton skeleton-line" />
          ) : topAttendanceEvents.length === 0 ? (
            <p className="field-hint">No valid event check-ins recorded yet.</p>
          ) : (
            <div className="status-dist-list">
              {topAttendanceEvents.map((row) => {
                const barPct = computePercent(row.checked_in_tickets, maxCheckedIn);
                return (
                  <div key={row.event_id} className="status-dist-row">
                    <div className="status-dist-head">
                      <span style={{ fontWeight: 600, color: 'var(--text-strong)' }}>
                        {row.event_title}
                      </span>
                      <span className="field-hint tabular-nums">
                        {formatInteger(row.checked_in_tickets)} checked in ·{' '}
                        {formatInteger(row.valid_scans)} scan(s)
                      </span>
                    </div>
                    <div className="status-dist-track">
                      <div
                        className="status-dist-fill segment-primary"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-header-row">
          <div>
            <h2 className="card-title">Recent Gate Scan Activity</h2>
            <p className="card-subtitle">
              Latest ticket validations and rejected check-in attempts across venues.
            </p>
          </div>
          <Link to="/admin/events" className="btn btn-secondary btn-sm">
            Audit Scans
          </Link>
        </div>

        {loading ? (
          <div className="activity-feed">
            <div className="skeleton skeleton-line" style={{ height: 48 }} />
            <div className="skeleton skeleton-line" style={{ height: 48 }} />
            <div className="skeleton skeleton-line" style={{ height: 48 }} />
          </div>
        ) : recentScans.length === 0 ? (
          <div className="empty-state" style={{ padding: '28px 16px' }}>
            No gate scans have been recorded yet.
          </div>
        ) : (
          <div className="activity-feed">
            {recentScans.map((scan) => (
              <div key={scan.id} className="activity-item">
                <div className="activity-item-main">
                  <div className="activity-item-title">
                    <span className="mono">{scan.ticket_code}</span>
                  </div>
                  <div className="activity-item-sub">
                    {scan.event_id
                      ? eventTitleMap.get(scan.event_id) ?? 'Unknown Event'
                      : 'Unmatched Event'}
                  </div>
                </div>
                <div className="activity-item-right">
                  <span className={`badge ${getScanBadgeClass(scan.status)}`}>{scan.status}</span>
                  <span className="field-hint">{formatRelativeTime(scan.scanned_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

