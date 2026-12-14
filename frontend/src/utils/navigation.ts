import type { Role } from '../types/user';

export interface NavItem {
  to: string;
  label: string;
  icon?: AdminNavIcon;
  section?: string;
}

export type AdminNavIcon =
  | 'dashboard'
  | 'organizers'
  | 'events'
  | 'users'
  | 'tickets'
  | 'account'
  | 'security';

export interface NavSection {
  title: string;
  items: NavItem[];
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

export function getAdminNavSections(): NavSection[] {
  return [
    {
      title: 'Overview',
      items: [{ to: '/admin/dashboard', label: 'Dashboard', icon: 'dashboard' }],
    },
    {
      title: 'Platform',
      items: [
        { to: '/organizers', label: 'Organizers', icon: 'organizers' },
        { to: '/admin/events', label: 'Events & Scans', icon: 'events' },
        { to: '/admin/users', label: 'Users', icon: 'users' },
        { to: '/tickets', label: 'Tickets & Payments', icon: 'tickets' },
      ],
    },
    {
      title: 'Account',
      items: [
        { to: '/account', label: 'Account Profile', icon: 'account' },
        { to: '/security', label: 'Security', icon: 'security' },
      ],
    },
  ];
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
