import { Link } from 'react-router-dom';
import type { AdminOverview } from '../../../types/admin';
import { computePercent, formatAmount, formatInteger } from '../../../utils/format';

interface AdminFinancialSectionProps {
  loading: boolean;
  overview: AdminOverview | null;
}

export function AdminFinancialSection({ loading, overview }: AdminFinancialSectionProps) {
  const gross = overview?.gross_revenue ?? 0;
  const verified = overview?.verified_revenue ?? 0;
  const fees = overview?.platform_fees ?? 0;
  const net = overview?.net_revenue ?? 0;
  const feePercent = overview?.platform_fee_percent ?? 0;
  const pendingCount = overview?.pending_payments_count ?? 0;

  const onlineRev = overview?.online_revenue ?? 0;
  const posRev = overview?.pos_revenue ?? 0;
  const onlineTickets = overview?.online_tickets_sold ?? 0;
  const posTickets = overview?.pos_tickets_sold ?? 0;
  const totalTickets = overview?.total_tickets_sold ?? 0;

  const netPct = computePercent(net, gross);
  const feePctOfGross = gross > 0 ? Math.max(0, 100 - netPct) : 0;
  const verifiedPct = computePercent(verified, gross);

  const onlineRevPct = computePercent(onlineRev, gross);
  const posRevPct = gross > 0 ? Math.max(0, 100 - onlineRevPct) : 0;
  const onlineTicketPct = computePercent(onlineTickets, totalTickets);
  const posTicketPct = totalTickets > 0 ? Math.max(0, 100 - onlineTicketPct) : 0;

  return (
    <div className="admin-analytics-grid">
      <section className="card">
        <div className="card-header-row">
          <div>
            <h2 className="card-title">Financial Performance &amp; Settlement</h2>
            <p className="card-subtitle">
              Gross ticket volume, platform fee allocation, and payment verification health.
            </p>
          </div>
          <Link to="/tickets" className="btn btn-secondary btn-sm">
            View Ledger
          </Link>
        </div>

        <div className="metric-tile-grid">
          <div className="metric-tile">
            <div className="metric-tile-label">Gross Ticket Sales</div>
            <div className="metric-tile-val">
              {loading ? '—' : formatAmount(gross)}
            </div>
            <div className="metric-tile-sub">Non-cancelled orders</div>
          </div>

          <div className="metric-tile">
            <div className="metric-tile-label">Platform Fees ({feePercent.toFixed(1)}%)</div>
            <div className="metric-tile-val">
              {loading ? '—' : formatAmount(fees)}
            </div>
            <div className="metric-tile-sub">Platform share</div>
          </div>

          <div className="metric-tile highlight">
            <div className="metric-tile-label">Net Organizer Share</div>
            <div className="metric-tile-val">
              {loading ? '—' : formatAmount(net)}
            </div>
            <div className="metric-tile-sub">Gross minus fees</div>
          </div>
        </div>

        <div className="bar-section">
          <div className="bar-label-row">
            <span>Revenue Split</span>
            <strong>
              {gross > 0
                ? `${netPct.toFixed(1)}% Net · ${feePctOfGross.toFixed(1)}% Fees`
                : 'No revenue recorded yet'}
            </strong>
          </div>
          <div className="stacked-bar" aria-label="Revenue split bar">
            <div
              className="stacked-bar-segment segment-primary"
              style={{ width: `${netPct}%` }}
              title={`Net Revenue: ${formatAmount(net)}`}
            />
            <div
              className="stacked-bar-segment segment-warning"
              style={{ width: `${feePctOfGross}%` }}
              title={`Platform Fees: ${formatAmount(fees)}`}
            />
          </div>
          <div className="legend-list">
            <span className="legend-item">
              <span className="legend-dot segment-primary" />
              Net Share ({formatAmount(net)})
            </span>
            <span className="legend-item">
              <span className="legend-dot segment-warning" />
              Platform Fees ({formatAmount(fees)})
            </span>
          </div>
        </div>

        <div className="bar-section">
          <div className="bar-label-row">
            <span>Payment Verification Progress</span>
            <strong>
              {formatAmount(verified)} / {formatAmount(gross)} ({verifiedPct.toFixed(1)}%)
            </strong>
          </div>
          <div className="stacked-bar" aria-label="Payment verification progress">
            <div
              className="stacked-bar-segment segment-success"
              style={{ width: `${verifiedPct}%` }}
              title={`Verified Revenue: ${formatAmount(verified)}`}
            />
          </div>
          <div className="bar-label-row" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            <span>{formatInteger(overview?.payments_count)} total payment transactions</span>
            <span>
              {pendingCount > 0
                ? `${formatInteger(pendingCount)} awaiting organizer verification`
                : 'No pending verifications'}
            </span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header-row">
          <div>
            <h2 className="card-title">Sales Channel Mix</h2>
            <p className="card-subtitle">
              Revenue and ticket volume across Online and Point-of-Sale counters.
            </p>
          </div>
          <span className="count-pill tabular-nums">
            {loading ? '—' : `${formatInteger(totalTickets)} tickets`}
          </span>
        </div>

        <div className="bar-section" style={{ marginBottom: 16 }}>
          <div className="bar-label-row">
            <span>Revenue Share by Channel</span>
            <strong>
              {gross > 0
                ? `${onlineRevPct.toFixed(0)}% Online · ${posRevPct.toFixed(0)}% POS`
                : '0% / 0%'}
            </strong>
          </div>
          <div className="stacked-bar" aria-label="Sales channel revenue mix">
            <div
              className="stacked-bar-segment segment-primary"
              style={{ width: `${onlineRevPct}%` }}
              title={`Online Revenue: ${formatAmount(onlineRev)}`}
            />
            <div
              className="stacked-bar-segment segment-indigo-soft"
              style={{ width: `${posRevPct}%` }}
              title={`POS Revenue: ${formatAmount(posRev)}`}
            />
          </div>
        </div>

        <div className="channel-stack">
          <div className="channel-box">
            <div className="channel-box-top">
              <span className="channel-name">
                <span className="legend-dot segment-primary" />
                Online Checkout
              </span>
              <span className="channel-amount">
                {loading ? '—' : formatAmount(onlineRev)}
              </span>
            </div>
            <div className="status-dist-track">
              <div
                className="status-dist-fill segment-primary"
                style={{ width: `${onlineRevPct}%` }}
              />
            </div>
            <div className="channel-box-sub">
              <span>{formatInteger(onlineTickets)} ticket(s) sold</span>
              <span>
                {onlineRevPct.toFixed(1)}% rev · {onlineTicketPct.toFixed(1)}% volume
              </span>
            </div>
          </div>

          <div className="channel-box">
            <div className="channel-box-top">
              <span className="channel-name">
                <span className="legend-dot segment-indigo-soft" />
                Point of Sale (POS)
              </span>
              <span className="channel-amount">
                {loading ? '—' : formatAmount(posRev)}
              </span>
            </div>
            <div className="status-dist-track">
              <div
                className="status-dist-fill segment-indigo-soft"
                style={{ width: `${posRevPct}%` }}
              />
            </div>
            <div className="channel-box-sub">
              <span>{formatInteger(posTickets)} ticket(s) sold</span>
              <span>
                {posRevPct.toFixed(1)}% rev · {posTicketPct.toFixed(1)}% volume
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

