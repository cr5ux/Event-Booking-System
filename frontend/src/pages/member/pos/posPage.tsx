import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../../../components/AppLayout';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { eventService } from '../../../services/event';
import { ticketService } from '../../../services/ticket';
import type { Event } from '../../../types/event';
import type {
  AttendanceSummary,
  TicketPayment,
  TicketPurchase,
  TicketType,
} from '../../../types/ticket';
import { formatSaleWindow, getTicketSaleStatus } from '../../../utils/ticketSale';

export function POSPage() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState<Event[]>([]);
  const [ticketTypes, setTicketTypes] = useState<TicketType[]>([]);
  const [loadingTicketTypes, setLoadingTicketTypes] = useState(false);
  const [purchases, setPurchases] = useState<TicketPurchase[]>([]);
  const [payments, setPayments] = useState<TicketPayment[]>([]);
  const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Issue POS ticket form
  const [eventId, setEventId] = useState('');
  const [ticketTypeId, setTicketTypeId] = useState('');
  const [buyerId, setBuyerId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [paymentType, setPaymentType] = useState<'Cash' | 'CBE'>('Cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [issuedPurchase, setIssuedPurchase] = useState<TicketPurchase | null>(null);

  // Cancel & Verify modals
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState<TicketPayment | null>(null);
  const [verifyNote, setVerifyNote] = useState('');
  const [verifySubmitting, setVerifySubmitting] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;

    Promise.all([
      eventService.listEvents(),
      ticketService.listPurchases(),
      ticketService.listPayments(),
      ticketService.getAttendance(),
    ])
      .then(([eventList, purchaseList, paymentList, attendanceData]) => {
        if (!active) return;
        setEvents(eventList);
        setPurchases(purchaseList);
        setPayments(paymentList);
        setAttendance(attendanceData);
        setPageError(null);

        const published = eventList.filter((ev) => ev.status === 'published');
        if (published.length > 0) {
          setEventId((prev) =>
            prev && published.some((ev) => ev.id === prev) ? prev : published[0].id,
          );
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
          clearSession();
          navigate('/login', { replace: true });
          return;
        }
        setPageError(err instanceof ApiError ? err.message : 'Failed to load POS sales.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, refreshTick, clearSession, navigate]);

  useEffect(() => {
    if (!eventId) {
      setTicketTypes([]);
      setTicketTypeId('');
      return;
    }

    let active = true;
    setLoadingTicketTypes(true);

    ticketService
      .listTicketTypes(eventId)
      .then((list) => {
        if (!active) return;
        setTicketTypes(list);
        const activeTypes = list.filter(
          (tt) => tt.quantity - tt.sold_quantity > 0 && getTicketSaleStatus(tt).open,
        );
        setTicketTypeId((prev) => {
          if (prev && list.some((tt) => tt.id === prev)) return prev;
          return activeTypes[0]?.id ?? list[0]?.id ?? '';
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        setTicketTypes([]);
        setTicketTypeId('');
        setIssueError(
          err instanceof ApiError ? err.message : 'Failed to load ticket types for event.',
        );
      })
      .finally(() => {
        if (active) setLoadingTicketTypes(false);
      });

    return () => {
      active = false;
    };
  }, [eventId, refreshTick]);

  const publishedEvents = useMemo(
    () => events.filter((ev) => ev.status === 'published'),
    [events],
  );

  const eventTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of events) {
      map.set(ev.id, ev.title);
    }
    return map;
  }, [events]);

  const selectedTicketType = useMemo(
    () => ticketTypes.find((tt) => tt.id === ticketTypeId) ?? null,
    [ticketTypes, ticketTypeId],
  );

  const parsedQty = Number.parseInt(quantity, 10);
  const estimatedTotal =
    selectedTicketType && !Number.isNaN(parsedQty) && parsedQty > 0
      ? selectedTicketType.price * parsedQty
      : null;

  const purchaseMap = useMemo(() => {
    const map = new Map<string, TicketPurchase>();
    for (const p of purchases) {
      map.set(p.id, p);
    }
    return map;
  }, [purchases]);

  const handleIssueTicket = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIssueError(null);
    setActionSuccess(null);
    setIssuedPurchase(null);

    if (!eventId || !ticketTypeId) {
      setIssueError('Please select an event and a ticket type.');
      return;
    }

    if (selectedTicketType) {
      const saleStatus = getTicketSaleStatus(selectedTicketType);
      if (!saleStatus.open) {
        setIssueError(
          `Ticket sales are not currently open for "${selectedTicketType.name}" (${saleStatus.reason}).`,
        );
        return;
      }
    }

    const qty = Number.parseInt(quantity, 10);
    if (Number.isNaN(qty) || qty < 1 || qty > 5) {
      setIssueError('Quantity must be between 1 and 5.');
      return;
    }

    if (paymentType !== 'Cash' && !paymentReference.trim()) {
      setIssueError('Transaction ID is required for non-cash payments.');
      return;
    }

    setIssuing(true);
    try {
      const created = await ticketService.createPurchase({
        event_id: eventId,
        ticket_type_id: ticketTypeId,
        quantity: qty,
        buyer_id: buyerId.trim() || user?.userID,
        payment_type: paymentType,
        payment_reference: paymentReference.trim() || undefined,
      });
      setIssuedPurchase(created);
      setActionSuccess(`Issued POS ticket ${created.ticket_code}.`);
      setPaymentReference('');
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setIssueError(err instanceof ApiError ? err.message : 'Failed to issue ticket.');
    } finally {
      setIssuing(false);
    }
  };

  const handleCancelSale = async (purchase: TicketPurchase) => {
    setPageError(null);
    setActionSuccess(null);
    setCancellingId(purchase.id);
    try {
      await ticketService.cancelPurchase(purchase.id);
      setActionSuccess(`Cancelled sale ${purchase.ticket_code}.`);
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to cancel sale.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleVerifyPayment = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!verifyingPayment) return;
    setVerifyError(null);
    setVerifySubmitting(true);

    try {
      await ticketService.verifyPayment({
        payment_id: verifyingPayment.id,
        note: verifyNote.trim() || undefined,
      });
      setActionSuccess('Payment verified.');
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
          <h1>POS Counter</h1>
          <p>Select a published event and ticket type to issue on-site tickets and verify payments.</p>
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

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Issue Ticket (POS)</h2>
          <p className="card-subtitle">
            Creates a POS purchase via <code>POST /api/ticket-purchases/events</code>.
          </p>

          <form className="form-stack" onSubmit={handleIssueTicket} noValidate>
            {issueError && (
              <div className="alert alert-error" role="alert">
                {issueError}
              </div>
            )}

            <div className="field">
              <label htmlFor="pos-event-id">Event</label>
              <select
                id="pos-event-id"
                className="select"
                value={eventId}
                onChange={(e) => {
                  setIssueError(null);
                  setEventId(e.target.value);
                  setTicketTypeId('');
                }}
                disabled={issuing || loading}
                required
              >
                {publishedEvents.length === 0 ? (
                  <option value="">No published events available</option>
                ) : (
                  <>
                    <option value="">Select a published event…</option>
                    {publishedEvents.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} — {ev.venue} ({new Date(ev.start_time).toLocaleDateString()})
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            <div className="field">
              <label htmlFor="pos-ticket-type-id">Ticket Type</label>
              <select
                id="pos-ticket-type-id"
                className="select"
                value={ticketTypeId}
                onChange={(e) => setTicketTypeId(e.target.value)}
                disabled={issuing || loadingTicketTypes || !eventId}
                required
              >
                {!eventId ? (
                  <option value="">Select an event first</option>
                ) : loadingTicketTypes ? (
                  <option value="">Loading ticket types…</option>
                ) : ticketTypes.length === 0 ? (
                  <option value="">No ticket types configured for this event</option>
                ) : (
                  ticketTypes.map((tt) => {
                    const remaining = Math.max(0, tt.quantity - tt.sold_quantity);
                    const saleStatus = getTicketSaleStatus(tt);
                    return (
                      <option
                        key={tt.id}
                        value={tt.id}
                        disabled={!saleStatus.open || remaining === 0}
                      >
                        {tt.name} — {tt.price.toFixed(2)} ({remaining} left
                        {saleStatus.reason ? `, ${saleStatus.reason}` : ''})
                      </option>
                    );
                  })
                )}
              </select>
              {selectedTicketType && (selectedTicketType.sale_start || selectedTicketType.sale_end) && (
                <div className="field-hint">
                  Sale window: {formatSaleWindow(selectedTicketType.sale_start, selectedTicketType.sale_end)}
                </div>
              )}
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="pos-quantity">Quantity (1–5)</label>
                <input
                  id="pos-quantity"
                  className="input"
                  type="number"
                  min={1}
                  max={5}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  disabled={issuing}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="pos-payment-type">Payment Method</label>
                <select
                  id="pos-payment-type"
                  className="select"
                  value={paymentType}
                  onChange={(e) => setPaymentType(e.target.value as 'Cash' | 'CBE')}
                  disabled={issuing}
                >
                  <option value="Cash">Cash</option>
                  <option value="CBE">CBE</option>
                </select>
              </div>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="pos-buyer-id">Buyer User ID (optional)</label>
                <input
                  id="pos-buyer-id"
                  className="input mono"
                  type="text"
                  placeholder="Defaults to counter operator"
                  value={buyerId}
                  onChange={(e) => setBuyerId(e.target.value)}
                  disabled={issuing}
                />
              </div>

              <div className="field">
                <label htmlFor="pos-payment-ref">
                  {paymentType === 'Cash'
                    ? 'Transaction ID / Reference (optional)'
                    : 'Transaction ID (required)'}
                </label>
                <input
                  id="pos-payment-ref"
                  className="input mono"
                  type="text"
                  placeholder={
                    paymentType === 'Cash'
                      ? 'Optional cash receipt reference'
                      : 'Enter CBE transaction ID'
                  }
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  disabled={issuing}
                  required={paymentType !== 'Cash'}
                />
              </div>
            </div>

            {estimatedTotal !== null && (
              <div className="kv-row">
                <span className="kv-key">Estimated Total</span>
                <span className="kv-val">{estimatedTotal.toFixed(2)}</span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={issuing || !eventId || !ticketTypeId}
            >
              {issuing ? 'Issuing ticket…' : 'Issue Ticket'}
            </button>
          </form>
        </section>

        <section className="card">
          <h2 className="card-title">Last Issued Ticket</h2>
          <p className="card-subtitle">
            Share the generated ticket code with the attendee for gate check-in.
          </p>

          {issuedPurchase ? (
            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">Ticket Code</span>
                <span className="kv-val mono" style={{ fontSize: '1.1rem' }}>
                  {issuedPurchase.ticket_code}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Event</span>
                <span className="kv-val">
                  {eventTitleMap.get(issuedPurchase.event_id) ?? issuedPurchase.event_id}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Status</span>
                <span className="kv-val">
                  <span className={`badge badge-ticket-${issuedPurchase.status}`}>
                    {issuedPurchase.status}
                  </span>
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Quantity</span>
                <span className="kv-val">{issuedPurchase.quantity}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Total Amount</span>
                <span className="kv-val">{issuedPurchase.total_amount.toFixed(2)}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Issued At</span>
                <span className="kv-val">
                  {new Date(issuedPurchase.created_at).toLocaleString()}
                </span>
              </div>
            </div>
          ) : (
            <div className="alert alert-info">
              <span>
                Select an event and ticket type to issue a ticket and view its check-in code.
              </span>
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">My POS Sales</h2>
        <p className="card-subtitle">
          Tickets sold by your counter account via <code>GET /api/ticket-purchases</code>.
        </p>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket Code</th>
                <th>Event</th>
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
                  <td colSpan={7} className="empty-state">
                    Loading POS sales…
                  </td>
                </tr>
              ) : purchases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    No POS ticket sales recorded yet.
                  </td>
                </tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="mono">
                      <strong>{p.ticket_code}</strong>
                    </td>
                    <td>{eventTitleMap.get(p.event_id) ?? p.event_id}</td>
                    <td>{p.quantity}</td>
                    <td>{p.total_amount.toFixed(2)}</td>
                    <td>
                      <span className={`badge badge-ticket-${p.status}`}>{p.status}</span>
                    </td>
                    <td>{new Date(p.created_at).toLocaleString()}</td>
                    <td>
                      <div className="action-row">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEventId(p.event_id);
                            setTicketTypeId(p.ticket_type_id);
                          }}
                        >
                          Select Event/Type
                        </button>
                        {p.status !== 'cancelled' && (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            disabled={cancellingId === p.id}
                            onClick={() => handleCancelSale(p)}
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
        <h2 className="card-title">Counter Payments</h2>
        <p className="card-subtitle">
          Verify pending payments via <code>PUT /api/ticket-payments/verify</code>.
        </p>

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
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    Loading payments…
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    No counter payments found.
                  </td>
                </tr>
              ) : (
                payments.map((pay) => {
                  const linked = purchaseMap.get(pay.purchase_id);
                  return (
                    <tr key={pay.id}>
                      <td className="mono">{linked?.ticket_code ?? pay.purchase_id}</td>
                      <td>{pay.payment_method}</td>
                      <td className="mono">{pay.transaction_id || '—'}</td>
                      <td>{pay.amount.toFixed(2)}</td>
                      <td>
                        <span className={`badge badge-payment-${pay.status}`}>
                          {pay.status}
                        </span>
                      </td>
                      <td>{pay.verification_note || '—'}</td>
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
            <h2 className="card-title">POS Sales Attendance (Checked-In Tickets)</h2>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              {attendance?.checked_in_tickets ?? 0} ticket(s) from your POS sales validly scanned at the gate.
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket Code</th>
                <th>Event</th>
                <th>Buyer</th>
                <th>Qty</th>
                <th>Checked In At</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    Loading attendance…
                  </td>
                </tr>
              ) : !attendance || attendance.records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    None of your POS-issued tickets have checked in at the gate yet.
                  </td>
                </tr>
              ) : (
                attendance.records.map((rec) => (
                  <tr key={rec.scan_id}>
                    <td className="mono">
                      <strong>{rec.ticket_code}</strong>
                    </td>
                    <td>{rec.event_title}</td>
                    <td>{rec.buyer_name || 'Walk-in / Counter'}</td>
                    <td>{rec.quantity}</td>
                    <td>{new Date(rec.scanned_at).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {verifyingPayment && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pos-verify-title"
          onClick={() => setVerifyingPayment(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="pos-verify-title">Verify Counter Payment</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setVerifyingPayment(null)}
              >
                Cancel
              </button>
            </div>

            <form className="form-stack" onSubmit={handleVerifyPayment} noValidate>
              {verifyError && (
                <div className="alert alert-error" role="alert">
                  {verifyError}
                </div>
              )}

              <div className="kv-list">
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
                <label htmlFor="pos-verify-note">Verification Note (optional)</label>
                <textarea
                  id="pos-verify-note"
                  className="textarea"
                  placeholder="Cash received at counter…"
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

export default POSPage;
