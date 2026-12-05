import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout } from '../../components/AppLayout';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { organizerService } from '../../services/organizer';
import type { Organizer } from '../../types/organizer';

export function OrganizersDirectoryPage() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();

  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedOrganizer, setSelectedOrganizer] = useState<Organizer | null>(null);

  useEffect(() => {
    let active = true;
    organizerService
      .listOrganizers()
      .then((list) => {
        if (!active) return;
        setOrganizers(list);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
          clearSession();
          navigate('/login', { replace: true });
          return;
        }
        setError(err instanceof ApiError ? err.message : 'Failed to load organizers.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshTick, clearSession, navigate]);

  const filteredOrganizers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return organizers;
    return organizers.filter(
      (org) =>
        org.name.toLowerCase().includes(query) ||
        org.description.toLowerCase().includes(query) ||
        org.id.toLowerCase().includes(query),
    );
  }, [organizers, search]);

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Organizers Directory</h1>
          <p>
            Browse all registered event organizations from <code>GET /api/organizer</code>.
          </p>
        </div>
        <div className="action-row">
          {user?.role === 'organizer' && (
            <Link to="/organization" className="btn btn-primary btn-sm">
              My Organization
            </Link>
          )}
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
      </div>

      <section className="card">
        <div className="toolbar">
          <input
            className="input toolbar-grow"
            type="search"
            placeholder="Search organizations by name, description, or UUID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 14 }} role="alert">
            {error}
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Organization</th>
                <th>Description</th>
                <th>Organizer ID</th>
                <th>Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    Loading organizers…
                  </td>
                </tr>
              ) : filteredOrganizers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    No organizers matched your search.
                  </td>
                </tr>
              ) : (
                filteredOrganizers.map((org) => {
                  const isMine = user?.organizerID === org.id;
                  return (
                    <tr key={org.id}>
                      <td>
                        <div className="action-row">
                          <strong>{org.name}</strong>
                          {isMine && (
                            <span className="badge badge-role-organizer">Yours</span>
                          )}
                        </div>
                      </td>
                      <td>{org.description || '—'}</td>
                      <td className="mono">{org.id}</td>
                      <td>{new Date(org.createdAt).toLocaleDateString()}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setSelectedOrganizer(org)}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedOrganizer && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dir-org-detail-title"
          onClick={() => setSelectedOrganizer(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="dir-org-detail-title">{selectedOrganizer.name}</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedOrganizer(null)}
              >
                Close
              </button>
            </div>

            <div className="kv-list">
              <div className="kv-row">
                <span className="kv-key">Organizer ID</span>
                <span className="kv-val mono">{selectedOrganizer.id}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Name</span>
                <span className="kv-val">{selectedOrganizer.name}</span>
              </div>
              {(() => {
                const owner = selectedOrganizer.users?.find((u) => u.role === 'organizer');
                if (!owner) return null;
                return (
                  <>
                    <div className="kv-row">
                      <span className="kv-key">Organizer Name</span>
                      <span className="kv-val">
                        {owner.name} (@{owner.username})
                      </span>
                    </div>
                    <div className="kv-row">
                      <span className="kv-key">Organizer Email</span>
                      <span className="kv-val">{owner.email}</span>
                    </div>
                  </>
                );
              })()}
              <div className="kv-row">
                <span className="kv-key">Description</span>
                <span className="kv-val">{selectedOrganizer.description || '—'}</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Created</span>
                <span className="kv-val">
                  {new Date(selectedOrganizer.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Updated</span>
                <span className="kv-val">
                  {new Date(selectedOrganizer.updatedAt).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

export default OrganizersDirectoryPage;

