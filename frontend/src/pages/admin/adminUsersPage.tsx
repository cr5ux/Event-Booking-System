import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { organizerService } from '../../services/organizer';
import { userService } from '../../services/user';
import type { Organizer } from '../../types/organizer';
import { ROLES } from '../../types/user';
import type { Role, User } from '../../types/user';

export function AdminUsersPage() {
  const { clearSession } = useAuth();
  const navigate = useNavigate();

  const [users, setUsers] = useState<User[]>([]);
  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  // Filters
  const [roleFilter, setRoleFilter] = useState<Role | ''>('');
  const [organizerFilter, setOrganizerFilter] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [page, setPage] = useState(1);
  const perPage = 20;

  // Lookup
  const [lookupMode, setLookupMode] = useState<'identifier' | 'id'>('identifier');
  const [lookupValue, setLookupValue] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  useEffect(() => {
    let active = true;
    organizerService
      .listOrganizers()
      .then((list) => {
        if (active) setOrganizers(list);
      })
      .catch(() => {
        // Non-blocking: organization name resolution falls back cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    userService
      .listUsers({
        role: roleFilter,
        organizer_id: organizerFilter || undefined,
        search: appliedSearch || undefined,
        page,
        per_page: perPage,
      })
      .then((result) => {
        if (!active) return;
        setUsers(result);
        setListError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
          clearSession();
          navigate('/login', { replace: true });
          return;
        }
        setListError(err instanceof ApiError ? err.message : 'Failed to load users.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [roleFilter, organizerFilter, appliedSearch, page, refreshTick, clearSession, navigate]);

  const orgNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const org of organizers) {
      map.set(org.id, org.name);
    }
    return map;
  }, [organizers]);

  const handleFilterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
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

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Platform Users</h1>
          <p>
            Search and inspect all registered accounts across admins, organizers, staff, and attendees.
          </p>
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

      <section className="card">
        <h2 className="card-title">Direct User Lookup</h2>
        <p className="card-subtitle">
          Query any user record by email/username identifier or UUID.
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
              lookupMode === 'id' ? 'Enter user UUID' : 'Enter email or username'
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
        <h2 className="card-title">All Platform Accounts</h2>
        <p className="card-subtitle">
          Retrieved from <code>GET /api/users</code> with role, organization, and text filters.
        </p>

        <form className="toolbar" onSubmit={handleFilterSubmit}>
          <input
            className="input toolbar-grow"
            type="search"
            placeholder="Search name, username, or email…"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
          />

          <select
            className="select"
            style={{ maxWidth: 210 }}
            value={organizerFilter}
            onChange={(e) => {
              setLoading(true);
              setOrganizerFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by organization"
          >
            <option value="">All organizations</option>
            {organizers.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            style={{ maxWidth: 160 }}
            value={roleFilter}
            onChange={(e) => {
              setLoading(true);
              setRoleFilter(e.target.value as Role | '');
              setPage(1);
            }}
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>

          <button type="submit" className="btn btn-secondary">
            Search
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
                <th>Organization</th>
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
                    <td>
                      {item.organizer_id
                        ? orgNameMap.get(item.organizer_id) ?? 'Organization'
                        : '—'}
                    </td>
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
          aria-labelledby="admin-user-detail-title"
          onClick={() => setSelectedUser(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="admin-user-detail-title">User Details</h2>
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
                <span className="kv-key">Organization</span>
                <span className="kv-val">
                  {selectedUser.organizer_id
                    ? orgNameMap.get(selectedUser.organizer_id) ?? selectedUser.organizer_id
                    : '—'}
                </span>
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
    </AppLayout>
  );
}

export default AdminUsersPage;

