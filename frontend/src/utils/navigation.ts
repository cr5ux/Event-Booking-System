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
export function getDashboardPath(role?: Role | string | null): string {
  switch (role?.trim().toLowerCase()) {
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

export function getNavItemsForRole(role?: Role | string | null): NavItem[] {
  const normalizedRole = role?.trim().toLowerCase();
  const dashboardPath = getDashboardPath(normalizedRole);

  switch (normalizedRole) {
    case 'admin':
      return [
        { to: dashboardPath, label: 'Dashboard' },
        { to: '/organizers', label: 'Organizers' },
        { to: '/admin/events', label: 'Events' },
        { to: '/admin/users', label: 'Users' },
        { to: '/tickets', label: 'Tickets & Payments' },
        { to: '/security', label: 'Security' },
      ];
    case 'attendee':
      return [
        { to: dashboardPath, label: 'Dashboard' },
        { to: '/my-tickets', label: 'My Tickets' },
        { to: '/organizers', label: 'Organizers' },
        { to: '/security', label: 'Security' },
      ];
    case 'organizer':
      return [
        { to: dashboardPath, label: 'Dashboard' },
        { to: '/events', label: 'Events' },
        { to: '/tickets', label: 'Tickets & Payments' },
        { to: '/organization', label: 'Organization' },
        { to: '/users', label: 'Users & Staff' },
        { to: '/security', label: 'Security' },
      ];
    case 'pos':
      return [
        { to: dashboardPath, label: 'Dashboard' },
        { to: '/pos', label: 'POS Counter' },
        { to: '/organizers', label: 'Organizers' },
        { to: '/security', label: 'Security' },
      ];
    case 'scanner':
      return [
        { to: dashboardPath, label: 'Dashboard' },
        { to: '/scanner', label: 'Gate Scanner' },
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
