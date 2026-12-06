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
  AttendanceRecord,
  AttendanceSummary,
  TicketPayment,
  TicketPurchase,
  TicketType,
} from '../../types/ticket';
import { formatSaleWindow, getTicketSaleStatus } from '../../utils/ticketSale';

export function AttendeeTicketsPage() {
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

  // Purchase ticket form
  const [eventId, setEventId] = useState('');
  const [ticketTypeId, setTicketTypeId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [paymentType, setPaymentType] = useState<'CBE' | 'Cash'>('CBE');
  const [paymentReference, setPaymentReference] = useState('');
  const [booking, setBooking] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);

  // Inspect & cancel
  const [selectedPurchase, setSelectedPurchase] = useState<TicketPurchase | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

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

        if (eventList.length > 0) {
          setEventId((prev) =>
            prev && eventList.some((ev) => ev.id === prev) ? prev : eventList[0].id,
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
        setPageError(err instanceof ApiError ? err.message : 'Failed to load your tickets.');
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
        const available = list.filter(
          (tt) => tt.quantity - tt.sold_quantity > 0 && getTicketSaleStatus(tt).open,
        );
        setTicketTypeId((prev) => {
          if (prev && list.some((tt) => tt.id === prev)) return prev;
          return available[0]?.id ?? list[0]?.id ?? '';
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        setTicketTypes([]);
        setTicketTypeId('');
        setBookError(
          err instanceof ApiError ? err.message : 'Failed to load ticket types for this event.',
        );
      })
      .finally(() => {
        if (active) setLoadingTicketTypes(false);
      });

    return () => {
      active = false;
    };
  }, [eventId, refreshTick]);

  const eventMap = useMemo(() => {
    const map = new Map<string, Event>();
    for (const ev of events) {
      map.set(ev.id, ev);
    }
    return map;
  }, [events]);

  const paymentByPurchaseId = useMemo(() => {
    const map = new Map<string, TicketPayment>();
    for (const p of payments) {
      map.set(p.purchase_id, p);
    }
    return map;
  }, [payments]);

  const attendanceByPurchaseId = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of attendance?.records ?? []) {
      if (!map.has(rec.purchase_id)) {
        map.set(rec.purchase_id, rec);
      }
    }
    return map;
  }, [attendance]);

  const selectedTicketType = useMemo(
    () => ticketTypes.find((tt) => tt.id === ticketTypeId) ?? null,
    [ticketTypes, ticketTypeId],
  );

  const parsedQty = Number.parseInt(quantity, 10);
  const estimatedTotal =
    selectedTicketType && !Number.isNaN(parsedQty) && parsedQty > 0
      ? selectedTicketType.price * parsedQty
      : null;

  const handleBookTicket = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBookError(null);
    setActionSuccess(null);

    if (!eventId || !ticketTypeId) {
      setBookError('Please select an event and a ticket type.');
      return;
    }

    if (selectedTicketType) {
      const saleStatus = getTicketSaleStatus(selectedTicketType);
      if (!saleStatus.open) {
        setBookError(
          `Ticket sales are not currently open for "${selectedTicketType.name}" (${saleStatus.reason}).`,
        );
        return;
      }
    }

    const qty = Number.parseInt(quantity, 10);
    if (Number.isNaN(qty) || qty < 1 || qty > 5) {
      setBookError('Quantity must be between 1 and 5 per ticket type.');
      return;
    }

    if (paymentType !== 'Cash' && !paymentReference.trim()) {
      setBookError('Transaction ID is required for non-cash payments.');
      return;
    }

    setBooking(true);
    try {
      const created = await ticketService.createPurchase({
        event_id: eventId,
        ticket_type_id: ticketTypeId,
        quantity: qty,
        payment_type: paymentType,
        payment_reference: paymentReference.trim() || undefined,
      });
      setActionSuccess(
        `Ticket booked! Your check-in ticket code is ${created.ticket_code}.`,
      );
      setPaymentReference('');
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setBookError(err instanceof ApiError ? err.message : 'Failed to purchase ticket.');
    } finally {
      setBooking(false);
    }
  };

  const handleCancelPurchase = async (purchase: TicketPurchase) => {
    setPageError(null);
    setActionSuccess(null);
    setCancellingId(purchase.id);
    try {
      await ticketService.cancelPurchase(purchase.id);
      setActionSuccess(`Cancelled ticket ${purchase.ticket_code}.`);
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setPageError(err instanceof ApiError ? err.message : 'Failed to cancel ticket.');
    } finally {
      setCancellingId(null);
    }
  };

  if (!user) return null;

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>My Tickets &amp; Bookings</h1>
          <p>Select a published event to book passes, view your ticket cards, and track check-ins.</p>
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

      <section className="card">
        <h2 className="card-title">Purchase Tickets</h2>
        <p className="card-subtitle">
          Choose a published event and ticket tier (max 5 tickets per ticket type).
        </p>

        <form className="form-stack" onSubmit={handleBookTicket} noValidate>
          {bookError && (
            <div className="alert alert-error" role="alert">
              {bookError}
            </div>
          )}

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="att-event-id">Event</label>
              <select
                id="att-event-id"
                className="select"
                value={eventId}
                onChange={(e) => {
                  setBookError(null);
                  setEventId(e.target.value);
                  setTicketTypeId('');
                }}
                disabled={booking || loading}
                required
              >
                {events.length === 0 ? (
                  <option value="">No published events available</option>
                ) : (
                  <>
                    <option value="">Select an event…</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} — {ev.venue} ({new Date(ev.start_time).toLocaleDateString()})
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            <div className="field">
              <label htmlFor="att-ticket-type-id">Ticket Type</label>
              <select
                id="att-ticket-type-id"
                className="select"
                value={ticketTypeId}
                onChange={(e) => setTicketTypeId(e.target.value)}
                disabled={booking || loadingTicketTypes || !eventId}
                required
              >
                {!eventId ? (
                  <option value="">Select an event first</option>
                ) : loadingTicketTypes ? (
                  <option value="">Loading ticket types…</option>
                ) : ticketTypes.length === 0 ? (
                  <option value="">No active ticket types for this event</option>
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
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="att-quantity">Quantity (1–5)</label>
              <input
                id="att-quantity"
                className="input"
                type="number"
                min={1}
                max={5}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                disabled={booking}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="att-payment-type">Payment Method</label>
              <select
                id="att-payment-type"
                className="select"
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value as 'CBE' | 'Cash')}
                disabled={booking}
              >
                <option value="CBE">CBE</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="att-payment-ref">
                {paymentType === 'Cash'
                  ? 'Transaction ID / Reference (optional)'
                  : 'Transaction ID (required)'}
              </label>
              <input
                id="att-payment-ref"
                className="input mono"
                type="text"
                placeholder={
                  paymentType === 'Cash'
                    ? 'Optional cash receipt reference'
                    : 'Enter CBE transaction ID'
                }
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                disabled={booking}
                required={paymentType !== 'Cash'}
              />
            </div>

            {estimatedTotal !== null && (
              <div className="field">
                <label>Order Total</label>
                <div className="kv-row" style={{ height: 42 }}>
                  <span className="kv-key">Estimated Total</span>
                  <span className="kv-val">{estimatedTotal.toFixed(2)}</span>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={booking || !eventId || !ticketTypeId}
          >
            {booking ? 'Booking ticket…' : 'Purchase Ticket'}
          </button>
        </form>
      </section>

      <section className="card">
        <div className="page-header" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="card-title">My Ticket Purchases</h2>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              Present your pass code at the gate. Checked-in passes show your attendance stamp.
            </p>
          </div>
          {attendance && attendance.total_valid_scans > 0 && (
            <span className="status-pill ok">
              <span className="status-dot" />
              {attendance.total_valid_scans} Attended · {attendance.checked_in_tickets} Ticket(s)
            </span>
          )}
        </div>

        {loading ? (
          <div className="empty-state">Loading your tickets…</div>
        ) : purchases.length === 0 ? (
          <div className="empty-state">
            You have not purchased any tickets yet. Select an event above to book your first pass.
          </div>
        ) : (
          <div className="ticket-grid">
            {purchases.map((p) => {
              const ev = eventMap.get(p.event_id);
              const payment = paymentByPurchaseId.get(p.id);
              const checkIn = attendanceByPurchaseId.get(p.id);

              return (
                <article
                  key={p.id}
                  className={`ticket-pass ${p.status === 'cancelled' ? 'cancelled' : ''}`}
                >
                  <div className="ticket-pass-main">
                    <div className="ticket-pass-header">
                      <div>
                        <div className="ticket-pass-eyebrow">
                          Event Admission Pass · {p.channel.toUpperCase()}
                        </div>
                        <h3 className="ticket-pass-title">
                          {ev?.title ?? checkIn?.event_title ?? 'Event Pass'}
                        </h3>
                        <p className="field-hint">
                          {ev
                            ? `${ev.venue} · ${new Date(ev.start_time).toLocaleString()}`
                            : `Booked ${new Date(p.created_at).toLocaleString()}`}
                        </p>
                      </div>

                      <div className="action-row">
                        <span className={`badge badge-ticket-${p.status}`}>{p.status}</span>
                        {payment && (
                          <span className={`badge badge-payment-${payment.status}`}>
                            Payment: {payment.status}
                          </span>
                        )}
                        {checkIn && (
                          <span className="badge badge-status-published">
                            Attended · {new Date(checkIn.scanned_at).toLocaleTimeString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="ticket-pass-meta">
                      <div className="ticket-meta-item">
                        <span className="ticket-meta-label">Quantity</span>
                        <span className="ticket-meta-value">
                          {p.quantity} {p.quantity === 1 ? 'Ticket' : 'Tickets'}
                        </span>
                      </div>
                      <div className="ticket-meta-item">
                        <span className="ticket-meta-label">Unit Price</span>
                        <span className="ticket-meta-value">{p.unit_price.toFixed(2)}</span>
                      </div>
                      <div className="ticket-meta-item">
                        <span className="ticket-meta-label">Total Paid</span>
                        <span className="ticket-meta-value">{p.total_amount.toFixed(2)}</span>
                      </div>
                      <div className="ticket-meta-item">
                        <span className="ticket-meta-label">Method</span>
                        <span className="ticket-meta-value">
                          {payment?.payment_method ?? '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="ticket-pass-stub">
                    <div className="ticket-qr-badge" aria-hidden="true">
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                        <rect x="3" y="3" width="7" height="7" rx="1" />
                        <rect x="14" y="3" width="7" height="7" rx="1" />
                        <rect x="3" y="14" width="7" height="7" rx="1" />
                        <path d="M14 14h3v3h-3zM19 14h2v2h-2zM14 19h2v2h-2zM18 18h3v3h-3z" />
                      </svg>
                    </div>

                    <div style={{ width: '100%' }}>
                      <div className="ticket-meta-label" style={{ marginBottom: 4 }}>
                        Gate Pass Code
                      </div>
                      <div className="ticket-code-box">{p.ticket_code}</div>
                    </div>

                    <div className="action-row" style={{ width: '100%', justifyContent: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedPurchase(p)}
                      >
                        Details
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
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {selectedPurchase && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="att-purchase-detail-title"
          onClick={() => setSelectedPurchase(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="att-purchase-detail-title">Ticket Details</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedPurchase(null)}
              >
                Close
              </button>
            </div>

            {(() => {
              const ev = eventMap.get(selectedPurchase.event_id);
              const payment = paymentByPurchaseId.get(selectedPurchase.id);
              const checkIn = attendanceByPurchaseId.get(selectedPurchase.id);
              return (
                <div className="kv-list">
                  <div className="kv-row">
                    <span className="kv-key">Event</span>
                    <span className="kv-val">{ev?.title ?? 'Event Pass'}</span>
                  </div>
                  {ev && (
                    <div className="kv-row">
                      <span className="kv-key">Venue</span>
                      <span className="kv-val">{ev.venue}</span>
                    </div>
                  )}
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
                  {payment && (
                    <>
                      <div className="kv-row">
                        <span className="kv-key">Payment Method</span>
                        <span className="kv-val">{payment.payment_method}</span>
                      </div>
                      <div className="kv-row">
                        <span className="kv-key">Payment Status</span>
                        <span className="kv-val">
                          <span className={`badge badge-payment-${payment.status}`}>
                            {payment.status}
                          </span>
                        </span>
                      </div>
                      {payment.verification_note && (
                        <div className="kv-row">
                          <span className="kv-key">Verification Note</span>
                          <span className="kv-val">{payment.verification_note}</span>
                        </div>
                      )}
                    </>
                  )}
                  <div className="kv-row">
                    <span className="kv-key">Gate Attendance</span>
                    <span className="kv-val">
                      {checkIn
                        ? `Checked in on ${new Date(checkIn.scanned_at).toLocaleString()}`
                        : 'Not yet scanned'}
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export default AttendeeTicketsPage;
