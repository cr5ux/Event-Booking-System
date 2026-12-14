import { Link } from 'react-router-dom';
import type { AdminOverview } from '../../../types/admin';
import type { AttendanceSummary } from '../../../types/ticket';
import { computePercent, formatAmount, formatInteger } from '../../../utils/format';

interface AdminKpiSectionProps {
  loading: boolean;
  overview: AdminOverview | null;
  attendance: AttendanceSummary | null;
  organizersCount: number;
}

export function AdminKpiSection({
  loading,
  overview,
  attendance,
  organizersCount,
}: AdminKpiSectionProps) {
  const grossRevenue = overview?.gross_revenue ?? 0;
  const verifiedRevenue = overview?.verified_revenue ?? 0;
  const pendingPayments = overview?.pending_payments_count ?? 0;

  const purchasesCount = overview?.purchases_count ?? 0;
  const confirmedPurchases = overview?.confirmed_purchases_count ?? 0;
  const purchaseConfirmRate = computePercent(confirmedPurchases, purchasesCount);

  const eventsCount = overview?.events_count ?? 0;
  const publishedEvents = overview?.published_events_count ?? 0;
  const publishedRate = computePercent(publishedEvents, eventsCount);

  const totalScans = overview?.scans_count ?? 0;
  const validScans = attendance?.total_valid_scans ?? 0;
  const checkedInTickets = attendance?.checked_in_tickets ?? 0;
  const validScanRate = computePercent(validScans, totalScans);

  return (
    <>
      <div className="kpi-grid-4">
        <section className="kpi-card">
          <div>
            <div className="kpi-card-head">
              <span className="stat-label">Gross Revenue</span>
              <span className="kpi-icon kpi-icon-primary" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </span>
            </div>
            <div className="kpi-value" style={{ marginTop: 10 }}>
              {loading ? <span className="skeleton skeleton-value" /> : formatAmount(grossRevenue)}
            </div>
          </div>
          <div className="kpi-meta">
            <span>Verified: {formatAmount(verifiedRevenue)}</span>
            {pendingPayments > 0 ? (
              <Link to="/tickets" className="kpi-pill kpi-pill-warning">
                {formatInteger(pendingPayments)} pending
              </Link>
            ) : (
              <span className="kpi-pill kpi-pill-success">All settled</span>
            )}
          </div>
        </section>

        <section className="kpi-card">
          <div>
            <div className="kpi-card-head">
              <span className="stat-label">Tickets Sold</span>
              <span className="kpi-icon kpi-icon-success" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                  <path d="M13 5v2M13 17v2M13 11v2" />
                </svg>
              </span>
            </div>
            <div className="kpi-value" style={{ marginTop: 10 }}>
              {loading ? (
                <span className="skeleton skeleton-value" />
              ) : (
                formatInteger(overview?.total_tickets_sold)
              )}
            </div>
          </div>
          <div className="kpi-meta">
            <span>
              {formatInteger(confirmedPurchases)}/{formatInteger(purchasesCount)} orders
            </span>
            <Link to="/tickets" className="kpi-pill kpi-pill-neutral">
              {purchaseConfirmRate.toFixed(0)}% confirmed
            </Link>
          </div>
        </section>

        <section className="kpi-card">
          <div>
            <div className="kpi-card-head">
              <span className="stat-label">Platform Events</span>
              <span className="kpi-icon kpi-icon-warning" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
              </span>
            </div>
            <div className="kpi-value" style={{ marginTop: 10 }}>
              {loading ? <span className="skeleton skeleton-value" /> : formatInteger(eventsCount)}
            </div>
          </div>
          <div className="kpi-meta">
            <span>{formatInteger(publishedEvents)} published</span>
            <Link to="/admin/events" className="kpi-pill kpi-pill-neutral">
              {publishedRate.toFixed(0)}% live
            </Link>
          </div>
        </section>

        <section className="kpi-card">
          <div>
            <div className="kpi-card-head">
              <span className="stat-label">Gate Attendance</span>
              <span className="kpi-icon kpi-icon-slate" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
              </span>
            </div>
            <div className="kpi-value" style={{ marginTop: 10 }}>
              {loading ? (
                <span className="skeleton skeleton-value" />
              ) : (
                formatInteger(checkedInTickets)
              )}
            </div>
          </div>
          <div className="kpi-meta">
            <span>
              {formatInteger(validScans)}/{formatInteger(totalScans)} valid scans
            </span>
            <Link to="/admin/events" className="kpi-pill kpi-pill-success">
              {validScanRate.toFixed(0)}% pass rate
            </Link>
          </div>
        </section>
      </div>

      <div className="admin-summary-strip" aria-label="Platform directory summary">
        <div className="admin-strip-item">
          <div>
            <div className="admin-strip-label">Registered Organizers</div>
            <div className="admin-strip-value">
              {loading ? '—' : formatInteger(overview?.organizers_count ?? organizersCount)}
            </div>
          </div>
          <Link to="/organizers" className="admin-strip-link">
            Directory →
          </Link>
        </div>

        <div className="admin-strip-item">
          <div>
            <div className="admin-strip-label">Platform Accounts</div>
            <div className="admin-strip-value">
              {loading ? '—' : formatInteger(overview?.users_count)}
            </div>
          </div>
          <Link to="/admin/users" className="admin-strip-link">
            Manage →
          </Link>
        </div>

        <div className="admin-strip-item">
          <div>
            <div className="admin-strip-label">Payment Records</div>
            <div className="admin-strip-value">
              {loading ? '—' : formatInteger(overview?.payments_count)}
            </div>
          </div>
          <Link to="/tickets" className="admin-strip-link">
            Review →
          </Link>
        </div>

        <div className="admin-strip-item">
          <div>
            <div className="admin-strip-label">Platform Fee Rate</div>
            <div className="admin-strip-value">
              {loading ? '—' : `${(overview?.platform_fee_percent ?? 0).toFixed(1)}%`}
            </div>
          </div>
          <span className="kpi-pill kpi-pill-neutral">Active tier</span>
        </div>
      </div>
    </>
  );
}
