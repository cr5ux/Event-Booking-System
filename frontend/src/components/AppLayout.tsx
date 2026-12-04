import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  };

  const isOrganizer = user?.role === 'organizer';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <NavLink to="/dashboard" className="brand-link">
              <span className="brand-mark" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M3 9V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6Z" />
                  <path d="M13 5v2M13 17v2M13 11v2" />
                </svg>
              </span>
              <span>Event</span>
            </NavLink>

            <nav className="nav-tabs" aria-label="Primary navigation">
              <NavLink
                to="/dashboard"
                className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}
              >
                Overview
              </NavLink>
              {isOrganizer && (
                <NavLink
                  to="/users"
                  className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}
                >
                  Users &amp; Staff
                </NavLink>
              )}
              <NavLink
                to="/security"
                className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}
              >
                Security
              </NavLink>
            </nav>
          </div>

          <div className="topbar-right">
            {user && (
              <div className="user-chip">
                <strong>@{user.userName}</strong>
                <span className={`badge badge-role-${user.role}`}>{user.role}</span>
              </div>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleLogout}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">{children}</main>
    </div>
  );
}
