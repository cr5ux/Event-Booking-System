import type { Role } from '../types/user';

export interface NavItem {
  to: string;
  label: string;
}

/**
 * Returns the primary dashboard route for a given user role:
 * - admin -> /admin/dashboard
 * - attendee -> /attendee/dashboard
 * - organizer | pos | scanner -> /member/dashboard
 */
export function getDashboardPath(role?: Role | null): string {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'attendee':
      return '/attendee/dashboard';
    case 'organizer':
    case 'pos':
    case 'scanner':
      return '/member/dashboard';
    default:
      return '/dashboard';
  }
}

export function getNavItemsForRole(role?: Role | null): NavItem[] {
  const dashboardPath = getDashboardPath(role);

  switch (role) {
    case 'admin':
      return [
        { to: dashboardPath, label: 'Admin Dashboard' },
        { to: '/organizers', label: 'Organizers' },
        { to: '/security', label: 'Security' },
      ];
    case 'attendee':
      return [
        { to: dashboardPath, label: 'Attendee Dashboard' },
        { to: '/organizers', label: 'Organizers' },
        { to: '/security', label: 'Security' },
      ];
    case 'organizer':
      return [
        { to: dashboardPath, label: 'Member Dashboard' },
        { to: '/events', label: 'Events' },
        { to: '/organization', label: 'Organization' },
        { to: '/users', label: 'Users & Staff' },
        { to: '/security', label: 'Security' },
      ];
    case 'pos':
    case 'scanner':
      return [
        { to: dashboardPath, label: 'Member Dashboard' },
        { to: '/organizers', label: 'Organizers' },
        { to: '/security', label: 'Security' },
      ];
    default:
      return [
        { to: '/dashboard', label: 'Overview' },
        { to: '/security', label: 'Security' },
      ];
  }
}
