import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { authService } from '../services/auth';
import type { HealthResponse } from '../types/api';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    
    let active = true;
    authService.checkHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth({ status: 'unavailable', database: 'disconnected' });
      });

    return () => {
      active = false;
    };

  }, []);

  return (
    <div className="auth-shell">
      <aside className="auth-hero">
        <div className="auth-brand">
          <span className="auth-brand-badge" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M3 9V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6Z" />
              <path d="M13 5v2M13 17v2M13 11v2" />
            </svg>
          </span>
          <span>Event</span>
        </div>

        <div className="auth-hero-copy">
          <span className="auth-eyebrow">Event Booking &amp; Ticketing Platform</span>
          <h1>Multi-organizer events, QR ticketing, and live check-in.</h1>
          <p>
            Manage attendee bookings, organizer teams, point-of-sale counters, and gate
            scanners from one unified, role-protected platform.
          </p>
        </div>

        <div className="auth-hero-footer">
          <span>Go (Gin) + React TypeScript</span>
          {health ? (
            <span className={`status-pill ${health.status === 'ok' ? 'ok' : 'down'}`}>
              <span className="status-dot" />
              API {health.status === 'ok' ? 'Online' : 'Offline'} · DB {health.database}
            </span>
          ) : (
            <span>Checking API status…</span>
          )}
        </div>
      </aside>

      <main className="auth-panel">
        <section className="auth-card">
          <header className="auth-card-header">
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </header>

          {children}

          {footer && <div className="auth-footer-links">{footer}</div>}
        </section>
      </main>
    </div>
  );
}
