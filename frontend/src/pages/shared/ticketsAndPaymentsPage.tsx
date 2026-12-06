import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { eventService } from '../../services/event';
import { ticketService } from '../../services/ticket';
import type { Event } from '../../types/event';
import type {
  TicketPayment,
  TicketPaymentStatus,
  TicketPurchase,
  TicketStatus,
} from '../../types/ticket';

export function TicketsAndPaymentsPage() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();

  const [purchases, setPurchases] = useState<TicketPurchase[]>([]);
  const [payments, setPayments] = useState<TicketPayment[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Filters
  const [purchaseSearch, setPurchaseSearch] = useState('');
  const [purchaseStatusFilter, setPurchaseStatusFilter] = useState<TicketStatus | ''>('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<TicketPaymentStatus | ''>('');

  // Inspect modals
  const [selectedPurchase, setSelectedPurchase] = useState<TicketPurchase | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Verify payment modal (organizer only; backend forbids admin)
  const [verifyingPayment, setVerifyingPayment] = useState<TicketPayment | null>(null);
  const [verifyNote, setVerifyNote] = useState('');
  const [verifySubmitting, setVerifySubmitting] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const isOrganizer = user?.role === 'organizer';

  useEffect(() => {
    if (!user) return;
    let active = true;

    const loadData = async () => {
      try {
        const [purchaseList, paymentList, eventList] = await Promise.all([
          ticketService.listPurchases(),
          ticketService.listPayments(),
          user.role === 'organizer' ? eventService.listEvents() : Promise.resolve([]),
        ]);
        if (!active) return;
        setPurchases(purchaseList);
        setPayments(paymentList);
        setEvents(eventList);
        setPageError(null);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
          clearSession();
          navigate('/login', { replace: true });
          return;
        }
        setPageError(
          err instanceof ApiError ? err.message : 'Failed to load purchases and payments.',
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, [user, refreshTick, clearSession, navigate]);

  const eventTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of events) {
      map.set(ev.id, ev.title);
    }
    return map;
  }, [events]);

  const purchaseMap = useMemo(() => {
    const map = new Map<string, TicketPurchase>();
    for (const p of purchases) {
      map.set(p.id, p);
    }
    return map;
  }, [purchases]);

  const filteredPurchases = useMemo(() => {
    const q = purchaseSearch.trim().toLowerCase();
    return purchases.filter((p) => {
      if (purchaseStatusFilter && p.status !== purchaseStatusFilter) return false;
      if (!q) return true;
      const eventName = eventTitleMap.get(p.event_id)?.toLowerCase() ?? '';
      return (
        p.ticket_code.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.event_id.toLowerCase().includes(q) ||
        eventName.includes(q)
      );
    });
  }, [purchases, purchaseSearch, purchaseStatusFilter, eventTitleMap]);

  const filteredPayments = useMemo(() => {
    return payments.filter((pay) => {
      if (paymentStatusFilter && pay.status !== paymentStatusFilter) return false;
      return true;
    });
  }, [payments, paymentStatusFilter]);

  const pendingPaymentCount = useMemo(
    () => payments.filter((p) => p.status === 'pending').length,
    [payments],
  );

  const handleInspectPurchase = async (purchaseId: string) => {
    setPageError(null);
    try {
      const fresh = await ticketService.getPurchase(purchaseId);
      setSelectedPurchase(fresh);
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to fetch purchase.');
    }
  };

  const handleCancelPurchase = async (purchase: TicketPurchase) => {
    setPageError(null);
    setActionSuccess(null);
    setCancellingId(purchase.id);
    try {
      await ticketService.cancelPurchase(purchase.id);
      setActionSuccess(`Cancelled ticket purchase ${purchase.ticket_code}.`);
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to cancel purchase.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleVerifySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!verifyingPayment) return;
    setVerifyError(null);
    setVerifySubmitting(true);

    try {
      await ticketService.verifyPayment({
        payment_id: verifyingPayment.id,
        note: verifyNote.trim() || undefined,
      });
      setActionSuccess(`Verified payment for purchase.`);
      setVerifyingPayment(null);
      setVerifyNote('');
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setVerifyError(err instanceof ApiError ? err.message : 'Failed to verify payment.');
    } finally {
      setVerifySubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Tickets &amp; Payments</h1>
          <p>
            {isOrganizer
              ? 'Monitor ticket purchases for your events and verify pending payments.'
              : 'Platform-wide oversight of ticket purchases and payment records.'}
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

      <div className="grid-3">
        <section className="card">
          <div className="stat-label">Total Purchases</div>
          <div className="stat-value">{loading ? '…' : purchases.length}</div>
          <div className="stat-hint">
            {purchases.filter((p) => p.status === 'confirmed').length} confirmed ·{' '}
            {purchases.filter((p) => p.status === 'cancelled').length} cancelled
          </div>
        </section>

        <section className="card">
          <div className="stat-label">Pending Payments</div>
          <div className="stat-value">{loading ? '…' : pendingPaymentCount}</div>
          <div className="stat-hint">Awaiting verification</div>
        </section>

        <section className="card">
          <div className="stat-label">Verified Payments</div>
          <div className="stat-value">
            {loading ? '…' : payments.filter((p) => p.status === 'verified').length}
          </div>
          <div className="stat-hint">Out of {payments.length} payment records</div>
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">Ticket Purchases</h2>
        <p className="card-subtitle">
          Retrieved from <code>GET /api/ticket-purchases</code>.
        </p>

        <div className="toolbar">
          <input
            className="input toolbar-grow"
            type="search"
            placeholder="Search by ticket code, event name, or ID…"
            value={purchaseSearch}
            onChange={(e) => setPurchaseSearch(e.target.value)}
          />
          <select
            className="select"
            style={{ maxWidth: 180 }}
            value={purchaseStatusFilter}
            onChange={(e) => setPurchaseStatusFilter(e.target.value as TicketStatus | '')}
            aria-label="Filter purchases by status"
          >
            <option value="">All statuses</option>
            <option value="confirmed">confirmed</option>
            <option value="reserved">reserved</option>
            <option value="cancelled">cancelled</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket Code</th>
                <th>Event</th>
                <th>Channel</th>
                <th>Qty</th>
                <th>Total</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="empty-state">
                    Loading purchases…
                  </td>
                </tr>
              ) : filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty-state">
                    No ticket purchases matched your filters.
                  </td>
                </tr>
              ) : (
                filteredPurchases.map((p) => (
                  <tr key={p.id}>
                    <td className="mono">
                      <strong>{p.ticket_code}</strong>
                    </td>
                    <td>{eventTitleMap.get(p.event_id) || p.event_id}</td>
                    <td>
                      <span className="badge badge-status-draft">{p.channel}</span>
                    </td>
                    <td>{p.quantity}</td>
                    <td>{p.total_amount.toFixed(2)}</td>
                    <td>
                      <span className={`badge badge-ticket-${p.status}`}>{p.status}</span>
                    </td>
                    <td>{new Date(p.created_at).toLocaleDateString()}</td>
                    <td>
                      <div className="action-row">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleInspectPurchase(p.id)}
                        >
                          Inspect
                        </button>
                        {p.status !== 'cancelled' && (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            disabled={cancellingId === p.id}
                            onClick={() => handleCancelPurchase(p)}
                          >
                            {cancellingId === p.id ? 'Cancelling…' : 'Cancel'}
                          </button>
                        )}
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
            <h2 className="card-title">Ticket Payments</h2>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              Retrieved from <code>GET /api/ticket-payments</code>.
            </p>
          </div>
          <select
            className="select"
            style={{ maxWidth: 180 }}
            value={paymentStatusFilter}
            onChange={(e) =>
              setPaymentStatusFilter(e.target.value as TicketPaymentStatus | '')
            }
            aria-label="Filter payments by status"
          >
            <option value="">All statuses</option>
            <option value="pending">pending</option>
            <option value="verified">verified</option>
            <option value="rejected">rejected</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket Code</th>
                <th>Method</th>
                <th>Reference</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Note</th>
                <th>Created</th>
                {isOrganizer && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isOrganizer ? 8 : 7} className="empty-state">
                    Loading payments…
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={isOrganizer ? 8 : 7} className="empty-state">
                    No payments matched your filter.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((pay) => {
                  const linkedPurchase = purchaseMap.get(pay.purchase_id);
                  return (
                    <tr key={pay.id}>
                      <td className="mono">
                        {linkedPurchase ? linkedPurchase.ticket_code : pay.purchase_id}
                      </td>
                      <td>{pay.payment_method}</td>
                      <td className="mono">{pay.transaction_id || '—'}</td>
                      <td>{pay.amount.toFixed(2)}</td>
                      <td>
                        <span className={`badge badge-payment-${pay.status}`}>
                          {pay.status}
                        </span>
                      </td>
                      <td>{pay.verification_note || '—'}</td>
                      <td>{new Date(pay.created_at).toLocaleDateString()}</td>
                      {isOrganizer && (
                        <td>
                          {pay.status === 'pending' ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                setVerifyError(null);
                                setVerifyNote('');
                                setVerifyingPayment(pay);
                              }}
                            >
                              Verify
                            </button>
                          ) : (
                            <span className="field-hint">Reviewed</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedPurchase && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="purchase-detail-title"
          onClick={() => setSelectedPurchase(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="purchase-detail-title">Ticket Purchase Details</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedPurchase(null)}
              >
                Close
              </button>
            </div>
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">Ticket Code</span>
                <span className="kv-val mono">{selectedPurchase.ticket_code}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Status</span>
                <span className="kv-val">
                  <span className={`badge badge-ticket-${selectedPurchase.status}`}>
                    {selectedPurchase.status}
                  </span>
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Event</span>
                <span className="kv-val">
                  {eventTitleMap.get(selectedPurchase.event_id) || selectedPurchase.event_id}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Channel</span>
                <span className="kv-val">{selectedPurchase.channel}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Quantity</span>
                <span className="kv-val">{selectedPurchase.quantity}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Unit Price</span>
                <span className="kv-val">{selectedPurchase.unit_price.toFixed(2)}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Total Amount</span>
                <span className="kv-val">{selectedPurchase.total_amount.toFixed(2)}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Purchase ID</span>
                <span className="kv-val mono">{selectedPurchase.id}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Created</span>
                <span className="kv-val">
                  {new Date(selectedPurchase.created_at).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {verifyingPayment && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="verify-payment-title"
          onClick={() => setVerifyingPayment(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="verify-payment-title">Verify Payment</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setVerifyingPayment(null)}
              >
                Cancel
              </button>
            </div>

            <form className="form-stack" onSubmit={handleVerifySubmit} noValidate>
              {verifyError && (
                <div className="alert alert-error" role="alert">
                  {verifyError}
                </div>
              )}

              <div className="kv-list">
                <div className="kv-row">
                  <span className="kv-key">Payment ID</span>
                  <span className="kv-val mono">{verifyingPayment.id}</span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Method</span>
                  <span className="kv-val">{verifyingPayment.payment_method}</span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Amount</span>
                  <span className="kv-val">{verifyingPayment.amount.toFixed(2)}</span>
                </div>
              </div>

              <div className="field">
                <label htmlFor="verify-note">Verification Note (optional)</label>
                <textarea
                  id="verify-note"
                  className="textarea"
                  placeholder="Confirmed receipt / cash collected…"
                  value={verifyNote}
                  onChange={(e) => setVerifyNote(e.target.value)}
                  disabled={verifySubmitting}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={verifySubmitting}
              >
                {verifySubmitting ? 'Verifying…' : 'Mark Payment Verified'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export default TicketsAndPaymentsPage;

