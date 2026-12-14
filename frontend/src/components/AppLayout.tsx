import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getDashboardPath, getNavItemsForRole } from '../utils/navigation';
import { AdminSidebar } from './AdminSidebar';

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  };

  const homePath = getDashboardPath(user?.role);
  const isAdmin = user?.role?.trim().toLowerCase() === 'admin';

  if (isAdmin && user) {
    return (
      <div className="admin-shell">
        <AdminSidebar
          user={user}
          homePath={homePath}
          mobileOpen={sidebarOpen}
          onCloseMobile={() => setSidebarOpen(false)}
          onLogout={handleLogout}
        />

        <div className="admin-content-wrap">
          <header className="admin-mobile-topbar">
            <button
              type="button"
              className="admin-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <NavLink to={homePath} className="brand-link">
              <span className="brand-mark" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M3 9V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6Z" />
                  <path d="M13 5v2M13 17v2M13 11v2" />
                </svg>
              </span>
              <span>Event Admin</span>
            </NavLink>

            <NavLink to="/account" className="user-chip" title="Account Overview">
              <strong>@{user.userName}</strong>
            </NavLink>
          </header>

          <main className="admin-main-content">{children}</main>
        </div>
      </div>
    );
  }

  const navItems = getNavItemsForRole(user?.role);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <NavLink to={homePath} className="brand-link">
              <span className="brand-mark" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M3 9V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6Z" />
                  <path d="M13 5v2M13 17v2M13 11v2" />
                </svg>
              </span>
              <span>Event</span>
            </NavLink>

            <nav className="nav-tabs" aria-label="Primary navigation">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="topbar-right">
            {user && (
              <NavLink to="/account" className="user-chip" title="Account Overview">
                <strong>@{user.userName}</strong>
                <span className={`badge badge-role-${user.role}`}>{user.role}</span>
              </NavLink>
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
