import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../../../components/AppLayout';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { ticketService } from '../../../services/ticket';
import type {
  AttendanceSummary,
  TicketScan,
  TicketScanStatus,
} from '../../../types/ticket';

function scanAlertClass(status: TicketScanStatus): string {
  if (status === 'VALID') return 'alert-success';
  if (status === 'ALREADY_USED' || status === 'PAYMENT_PENDING') return 'alert-info';
  return 'alert-error';
}

const SCAN_MESSAGES: Record<TicketScanStatus, string> = {
  VALID: 'Valid ticket — entry approved.',
  INVALID: 'Invalid ticket code — no matching purchase found.',
  ALREADY_USED: 'Ticket has already been scanned for entry.',
  CANCELLED: 'This ticket purchase was cancelled.',
  EVENT_INVALID: 'Event is not currently published.',
  PAYMENT_PENDING: 'Payment is still pending verification.',
  PAYMENT_REJECTED: 'Payment for this ticket was rejected.',
};

export function ScannerPage() {
  const { clearSession } = useAuth();
  const navigate = useNavigate();

  const [ticketCode, setTicketCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [latestScan, setLatestScan] = useState<TicketScan | null>(null);
  const [scanHistory, setScanHistory] = useState<TicketScan[]>([]);
  const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  // Optional gate payment verification
  const [paymentId, setPaymentId] = useState('');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifySuccess, setVerifySuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([ticketService.listMyScans(), ticketService.getAttendance()])
      .then(([scans, attendanceData]) => {
        if (!active) return;
        setScanHistory(scans);
        setAttendance(attendanceData);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
          clearSession();
          navigate('/login', { replace: true });
        }
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });

    return () => {
      active = false;
    };
  }, [refreshTick, clearSession, navigate]);

  const handleScan = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setScanError(null);

    const normalized = ticketCode.trim().toUpperCase();
    if (!normalized) {
      setScanError('Enter or scan a ticket code.');
      return;
    }

    setScanning(true);
    try {
      const result = await ticketService.scanTicket({ ticket_code: normalized });
      setLatestScan(result);
      setTicketCode('');
      setRefreshTick((t) => t + 1);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
        clearSession();
        navigate('/login', { replace: true });
        return;
      }
      setScanError(err instanceof ApiError ? err.message : 'Failed to scan ticket.');
    } finally {
      setScanning(false);
    }
  };

  const handleVerifyPayment = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setVerifyError(null);
    setVerifySuccess(null);

    if (!paymentId.trim()) {
      setVerifyError('Payment ID is required.');
      return;
    }

    setVerifying(true);
    try {
      const updated = await ticketService.verifyPayment({
        payment_id: paymentId.trim(),
        note: verifyNote.trim() || undefined,
      });
      setVerifySuccess(`Payment marked as ${updated.status}.`);
      setPaymentId('');
      setVerifyNote('');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
        clearSession();
        navigate('/login', { replace: true });
        return;
      }
      setVerifyError(err instanceof ApiError ? err.message : 'Failed to verify payment.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Gate Scanner</h1>
          <p>
            Validate attendee ticket codes at check-in via <code>POST /api/ticket-scans</code>.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={loadingHistory}
          onClick={() => {
            setLoadingHistory(true);
            setRefreshTick((t) => t + 1);
          }}
        >
          Refresh
        </button>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Scan Ticket Code</h2>
          <p className="card-subtitle">
            Enter the 12-character ticket code presented by the attendee.
          </p>

          <form className="form-stack" onSubmit={handleScan} noValidate>
            {scanError && (
              <div className="alert alert-error" role="alert">
                {scanError}
              </div>
            )}

            <div className="field">
              <label htmlFor="scan-ticket-code">Ticket Code</label>
              <input
                id="scan-ticket-code"
                className="input mono"
                type="text"
                placeholder="ABCD2345EFGH"
                value={ticketCode}
                onChange={(e) => setTicketCode(e.target.value.toUpperCase())}
                disabled={scanning}
                autoFocus
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={scanning}>
              {scanning ? 'Validating ticket…' : 'Scan & Validate'}
            </button>
          </form>

          {latestScan && (
            <div style={{ marginTop: 18 }}>
              <div className={`alert ${scanAlertClass(latestScan.status)}`} role="status">
                <div>
                  <strong>{latestScan.status}</strong> — {SCAN_MESSAGES[latestScan.status]}
                  <div className="field-hint" style={{ marginTop: 4 }}>
                    Code: <span className="mono">{latestScan.ticket_code}</span> ·{' '}
                    {new Date(latestScan.scanned_at).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="card-title">Verify Payment at Gate</h2>
          <p className="card-subtitle">
            Approve a pending ticket payment via <code>PUT /api/ticket-payments/verify</code>.
          </p>

          <form className="form-stack" onSubmit={handleVerifyPayment} noValidate>
            {verifyError && (
              <div className="alert alert-error" role="alert">
                {verifyError}
              </div>
            )}
            {verifySuccess && (
              <div className="alert alert-success" role="status">
                {verifySuccess}
              </div>
            )}

            <div className="field">
              <label htmlFor="scanner-payment-id">Payment ID</label>
              <input
                id="scanner-payment-id"
                className="input mono"
                type="text"
                placeholder="Payment UUID"
                value={paymentId}
                onChange={(e) => setPaymentId(e.target.value)}
                disabled={verifying}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="scanner-verify-note">Note (optional)</label>
              <input
                id="scanner-verify-note"
                className="input"
                type="text"
                placeholder="Verified at gate"
                value={verifyNote}
                onChange={(e) => setVerifyNote(e.target.value)}
                disabled={verifying}
              />
            </div>

            <button type="submit" className="btn btn-secondary btn-full" disabled={verifying}>
              {verifying ? 'Verifying…' : 'Verify Payment'}
            </button>
          </form>
        </section>
      </div>

      <section className="card">
        <div className="page-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="card-title">Valid Gate Attendance</h2>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              {attendance?.checked_in_tickets ?? 0} attendee ticket(s) admitted across{' '}
              {attendance?.total_valid_scans ?? 0} valid scan(s) by your gate account.
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket Code</th>
                <th>Event</th>
                <th>Attendee</th>
                <th>Qty</th>
                <th>Checked In At</th>
              </tr>
            </thead>
            <tbody>
              {loadingHistory ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    Loading attendance…
                  </td>
                </tr>
              ) : !attendance || attendance.records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    No valid check-ins recorded by your scanner account yet.
                  </td>
                </tr>
              ) : (
                attendance.records.map((rec) => (
                  <tr key={rec.scan_id}>
                    <td className="mono">
                      <strong>{rec.ticket_code}</strong>
                    </td>
                    <td>{rec.event_title}</td>
                    <td>{rec.buyer_name || '—'}</td>
                    <td>{rec.quantity}</td>
                    <td>{new Date(rec.scanned_at).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">All My Gate Scans</h2>
        <p className="card-subtitle">
          Scan history recorded by your scanner account via <code>GET /api/ticket-scans</code>.
        </p>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket Code</th>
                <th>Scan Status</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {loadingHistory ? (
                <tr>
                  <td colSpan={3} className="empty-state">
                    Loading scan history…
                  </td>
                </tr>
              ) : scanHistory.length === 0 ? (
                <tr>
                  <td colSpan={3} className="empty-state">
                    No tickets scanned yet.
                  </td>
                </tr>
              ) : (
                scanHistory.map((item) => (
                  <tr key={item.id}>
                    <td className="mono">
                      <strong>{item.ticket_code}</strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          item.status === 'VALID'
                            ? 'badge-status-published'
                            : item.status === 'ALREADY_USED' ||
                                item.status === 'PAYMENT_PENDING'
                              ? 'badge-status-completed'
                              : 'badge-status-cancelled'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td>{new Date(item.scanned_at).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AppLayout>
  );
}

export default ScannerPage;
