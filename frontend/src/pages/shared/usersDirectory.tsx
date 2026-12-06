import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { AppLayout } from '../../components/AppLayout';
import { PasswordStrength } from '../../components/PasswordStrength';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { userService } from '../../services/user';
import { ROLES, STAFF_ROLES } from '../../types/user';
import type { FilterRole, User } from '../../types/user';
import {
  evaluatePasswordPolicy,
  validateEmail,
  validateUsername,
} from '../../utils/validation';

export function UsersDirectoryPage() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  // Filters matching models.UserFilter
  const [roleFilter, setRoleFilter] = useState<FilterRole | ''>('');
  const [organizerFilter, setOrganizerFilter] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [appliedOrganizer, setAppliedOrganizer] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [page, setPage] = useState(1);
  const perPage = 20;

  // Quick lookup by ID or identifier
  const [lookupMode, setLookupMode] = useState<'id' | 'identifier'>('identifier');
  const [lookupValue, setLookupValue] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Register Staff modal state
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffUsername, setStaffUsername] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<'pos' | 'scanner'>('pos');
  const [staffOrganizerId, setStaffOrganizerId] = useState(
    currentUser?.organizerID ?? '',
  );
  const [staffPassword, setStaffPassword] = useState('');
  const [staffSubmitting, setStaffSubmitting] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffSuccess, setStaffSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    userService
      .listUsers({
        role: roleFilter,
        organizer_id: appliedOrganizer || undefined,
        search: appliedSearch || undefined,
        page,
        per_page: perPage,
      })
      .then((result) => {
        if (!active) return;
        setUsers(result.filter((u) => u.role !== 'attendee'));
        setListError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setListError(err instanceof ApiError ? err.message : 'Failed to load users.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [roleFilter, appliedOrganizer, appliedSearch, page, refreshTick]);

  const handleFilterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setAppliedOrganizer(organizerFilter.trim());
    setAppliedSearch(searchFilter.trim());
    setPage(1);
    setRefreshTick((t) => t + 1);
  };

  const handleLookup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLookupError(null);
    const trimmed = lookupValue.trim();
    if (!trimmed) {
      setLookupError('Enter a user ID, email, or username to look up.');
      return;
    }

    setLookupLoading(true);
    try {
      const found =
        lookupMode === 'id'
          ? await userService.getUserById(trimmed)
          : await userService.getUserByIdentifier(trimmed);
      setSelectedUser(found);
    } catch (err) {
      setLookupError(err instanceof ApiError ? err.message : 'User not found.');
    } finally {
      setLookupLoading(false);
    }
  };

  const openStaffModal = () => {
    setStaffError(null);
    setStaffSuccess(null);
    setStaffOrganizerId(currentUser?.organizerID ?? '');
    setStaffModalOpen(true);
  };

  const handleRegisterStaff = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStaffError(null);
    setStaffSuccess(null);

    if (!staffName.trim()) {
      setStaffError('Staff full name is required.');
      return;
    }
    const uErr = validateUsername(staffUsername);
    if (uErr) {
      setStaffError(uErr);
      return;
    }
    const eErr = validateEmail(staffEmail);
    if (eErr) {
      setStaffError(eErr);
      return;
    }
    if (!staffOrganizerId.trim()) {
      setStaffError('Organizer ID is required.');
      return;
    }
    if (!evaluatePasswordPolicy(staffPassword).isValid) {
      setStaffError('Password must meet the 12-character policy.');
      return;
    }

    setStaffSubmitting(true);
    try {
      const created = await userService.registerStaff({
        name: staffName.trim(),
        username: staffUsername.trim().toLowerCase(),
        email: staffEmail.trim().toLowerCase(),
        password: staffPassword,
        role: staffRole,
        organizer_id: staffOrganizerId.trim(),
      });
      setStaffSuccess(`Registered ${created.role} operator @${created.username}.`);
      setStaffName('');
      setStaffUsername('');
      setStaffEmail('');
      setStaffPassword('');
      setStaffModalOpen(false);
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setStaffError(
        err instanceof ApiError ? err.message : 'Failed to register staff member.',
      );
    } finally {
      setStaffSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Users &amp; Staff Directory</h1>
          <p>
            Search registered users, inspect user records, and onboard POS or Scanner
            operators.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openStaffModal}>
          + Register Staff
        </button>
      </div>

      {staffSuccess && (
        <div className="alert alert-success" role="status">
          {staffSuccess}
        </div>
      )}

      <section className="card">
        <h2 className="card-title">Direct User Lookup</h2>
        <p className="card-subtitle">
          Query a single record by exact user ID or by email/username identifier.
        </p>

        <form className="toolbar" onSubmit={handleLookup}>
          <select
            className="select"
            style={{ maxWidth: 170 }}
            value={lookupMode}
            onChange={(e) => setLookupMode(e.target.value as 'id' | 'identifier')}
            aria-label="Lookup type"
          >
            <option value="identifier">Email / Username</option>
            <option value="id">User ID</option>
          </select>

          <input
            className="input toolbar-grow"
            type="text"
            placeholder={
              lookupMode === 'id'
                ? 'Enter user UUID'
                : 'Enter email or username'
            }
            value={lookupValue}
            onChange={(e) => setLookupValue(e.target.value)}
          />

          <button type="submit" className="btn btn-secondary" disabled={lookupLoading}>
            {lookupLoading ? 'Looking up…' : 'Lookup'}
          </button>
        </form>

        {lookupError && (
          <div className="alert alert-error" role="alert">
            {lookupError}
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="card-title">All Users</h2>
        <p className="card-subtitle">
          Filtered by role, organizer ID, or search text across name, username, and email.
        </p>

        <form className="toolbar" onSubmit={handleFilterSubmit}>
          <input
            className="input toolbar-grow"
            type="search"
            placeholder="Search name, username, or email…"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
          />

          <input
            className="input"
            style={{ maxWidth: 210 }}
            type="text"
            placeholder="Filter organizer_id…"
            value={organizerFilter}
            onChange={(e) => setOrganizerFilter(e.target.value)}
          />

          <select
            className="select"
            style={{ maxWidth: 160 }}
            value={roleFilter}
            onChange={(e) => {
              setLoading(true);
              setRoleFilter(e.target.value as FilterRole | '');
              setPage(1);
            }}
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            {ROLES.filter((role) => role !== 'attendee').map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>

          <button type="submit" className="btn btn-secondary">
            Apply
          </button>
        </form>

        {listError && (
          <div className="alert alert-error" style={{ marginBottom: 14 }} role="alert">
            {listError}
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Email</th>
                <th>Role</th>
                <th>Organizer ID</th>
                <th>Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    Loading users…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    No users matched the current filters.
                  </td>
                </tr>
              ) : (
                users.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                    </td>
                    <td className="mono">@{item.username}</td>
                    <td>{item.email}</td>
                    <td>
                      <span className={`badge badge-role-${item.role}`}>{item.role}</span>
                    </td>
                    <td className="mono">{item.organizer_id || '—'}</td>
                    <td>{new Date(item.created_at).toLocaleDateString()}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedUser(item)}
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination-bar">
          <span>
            Page {page} · Showing {users.length} record{users.length === 1 ? '' : 's'}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page <= 1 || loading}
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.max(1, p - 1));
              }}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={users.length < perPage || loading}
              onClick={() => {
                setLoading(true);
                setPage((p) => p + 1);
              }}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {selectedUser && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-detail-title"
          onClick={() => setSelectedUser(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="user-detail-title">User Details</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedUser(null)}
              >
                Close
              </button>
            </div>

            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">ID</span>
                <span className="kv-val mono">{selectedUser.id}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Name</span>
                <span className="kv-val">{selectedUser.name}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Username</span>
                <span className="kv-val">@{selectedUser.username}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Email</span>
                <span className="kv-val">{selectedUser.email}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Role</span>
                <span className="kv-val">
                  <span className={`badge badge-role-${selectedUser.role}`}>
                    {selectedUser.role}
                  </span>
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Organizer ID</span>
                <span className="kv-val mono">{selectedUser.organizer_id || '—'}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Created</span>
                <span className="kv-val">
                  {new Date(selectedUser.created_at).toLocaleString()}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Updated</span>
                <span className="kv-val">
                  {new Date(selectedUser.updated_at).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {staffModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-modal-title"
          onClick={() => setStaffModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="staff-modal-title">Register Staff Operator</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setStaffModalOpen(false)}
              >
                Cancel
              </button>
            </div>

            <form className="form-stack" onSubmit={handleRegisterStaff} noValidate>
              {staffError && (
                <div className="alert alert-error" role="alert">
                  {staffError}
                </div>
              )}

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="staff-name">Full Name</label>
                  <input
                    id="staff-name"
                    className="input"
                    type="text"
                    placeholder="Jordan Lee"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    disabled={staffSubmitting}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="staff-username">Username</label>
                  <input
                    id="staff-username"
                    className="input"
                    type="text"
                    placeholder="jordan.pos"
                    value={staffUsername}
                    onChange={(e) => setStaffUsername(e.target.value)}
                    disabled={staffSubmitting}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="staff-email">Email</label>
                <input
                  id="staff-email"
                  className="input"
                  type="email"
                  placeholder="jordan@venue.org"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  disabled={staffSubmitting}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="staff-role">Staff Role</label>
                  <select
                    id="staff-role"
                    className="select"
                    value={staffRole}
                    onChange={(e) =>
                      setStaffRole(e.target.value as 'pos' | 'scanner')
                    }
                    disabled={staffSubmitting}
                  >
                    {STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="staff-organizer">Organizer ID</label>
                  <input
                    id="staff-organizer"
                    className="input mono"
                    type="text"
                    value={staffOrganizerId}
                    onChange={(e) => setStaffOrganizerId(e.target.value)}
                    disabled={staffSubmitting}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="staff-password">Initial Password</label>
                <input
                  id="staff-password"
                  className="input"
                  type="password"
                  placeholder="Minimum 12 characters"
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  disabled={staffSubmitting}
                  required
                />
              </div>

              <PasswordStrength password={staffPassword} />

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={staffSubmitting}
              >
                {staffSubmitting ? 'Registering staff…' : 'Create staff account'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export default UsersDirectoryPage;
