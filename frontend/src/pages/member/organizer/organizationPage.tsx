import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout } from '../../../components/AppLayout';
import { PasswordStrength } from '../../../components/PasswordStrength';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { organizerService } from '../../../services/organizer';
import { STAFF_ROLES } from '../../../types/user';
import type { Organizer } from '../../../types/organizer';
import type { User } from '../../../types/user';
import {
  evaluatePasswordPolicy,
  validateEmail,
  validateUsername,
} from '../../../utils/validation';

export function OrganizationPage() {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();

  const [organizer, setOrganizer] = useState<Organizer | null>(null);
  const [members, setMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Edit organizer profile form
  const [orgName, setOrgName] = useState('');
  const [orgDescription, setOrgDescription] = useState('');
  const [savingOrg, setSavingOrg] = useState(false);
  const [orgError, setOrgError] = useState<string | null>(null);
  const [orgSuccess, setOrgSuccess] = useState<string | null>(null);

  // Register Staff modal via POST /api/organizer/register/staff
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffUsername, setStaffUsername] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<'pos' | 'scanner'>('pos');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffSubmitting, setStaffSubmitting] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffSuccess, setStaffSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;

    Promise.all([
      organizerService.getOrganizer(user.organizerID || 'current'),
      organizerService.getOrganizerMembers(),
    ])
      .then(([orgData, memberList]) => {
        if (!active) return;
        setOrganizer(orgData);
        setOrgName(orgData.name);
        setOrgDescription(orgData.description);
        setMembers(memberList);
        setPageError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401 && err.message !== 'Forbidden Role') {
          clearSession();
          navigate('/login', { replace: true });
          return;
        }
        setPageError(
          err instanceof ApiError ? err.message : 'Failed to load organization details.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, refreshTick, clearSession, navigate]);

  const handleUpdateOrganizer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setOrgError(null);
    setOrgSuccess(null);

    if (!orgName.trim()) {
      setOrgError('Organization name is required.');
      return;
    }

    setSavingOrg(true);
    try {
      await organizerService.updateOrganizer({
        name: orgName.trim(),
        description: orgDescription.trim(),
      });
      setOrgSuccess('Organization profile updated.');
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setOrgError(
        err instanceof ApiError ? err.message : 'Failed to update organization.',
      );
    } finally {
      setSavingOrg(false);
    }
  };

  const handleRegisterStaff = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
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
    if (!evaluatePasswordPolicy(staffPassword).isValid) {
      setStaffError('Password must meet the 12-character policy.');
      return;
    }

    const organizerId = organizer?.id || user.organizerID;
    if (!organizerId) {
      setStaffError('Organizer ID is missing from your session.');
      return;
    }

    setStaffSubmitting(true);
    try {
      const created = await organizerService.registerOrganizerStaff({
        name: staffName.trim(),
        username: staffUsername.trim().toLowerCase(),
        email: staffEmail.trim().toLowerCase(),
        password: staffPassword,
        role: staffRole,
        organizer_id: organizerId,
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

  if (!user) return null;

  const organizerOwner = members.find((m) => m.role === 'organizer');

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1>Organization &amp; Members</h1>
          <p>Update your organization profile and manage your team of POS and Scanner staff.</p>
        </div>
        <div className="action-row">
          <Link to="/organizers" className="btn btn-secondary">
            All Organizers
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setStaffError(null);
              setStaffModalOpen(true);
            }}
          >
            + Register Staff
          </button>
        </div>
      </div>

      {pageError && (
        <div className="alert alert-error" role="alert">
          {pageError}
        </div>
      )}

      {staffSuccess && (
        <div className="alert alert-success" role="status">
          {staffSuccess}
        </div>
      )}

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Organization Profile</h2>
          <p className="card-subtitle">
            Updates via <code>PUT /api/organizer</code>.
          </p>

          <form className="form-stack" onSubmit={handleUpdateOrganizer} noValidate>
            {orgError && (
              <div className="alert alert-error" role="alert">
                {orgError}
              </div>
            )}
            {orgSuccess && (
              <div className="alert alert-success" role="status">
                {orgSuccess}
              </div>
            )}

            <div className="field">
              <label htmlFor="org-name">Organization Name</label>
              <input
                id="org-name"
                className="input"
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                disabled={loading || savingOrg}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="org-description">Description</label>
              <textarea
                id="org-description"
                className="textarea"
                value={orgDescription}
                onChange={(e) => setOrgDescription(e.target.value)}
                disabled={loading || savingOrg}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || savingOrg}
            >
              {savingOrg ? 'Saving changes…' : 'Save organization profile'}
            </button>
          </form>
        </section>

        <section className="card">
          <h2 className="card-title">Organization Metadata</h2>
          <p className="card-subtitle">
            Record retrieved from <code>GET /api/organizer/:id</code>.
          </p>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-key">Organizer ID</span>
              <span className="kv-val mono">{organizer?.id || user.organizerID || '—'}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Organizer Name</span>
              <span className="kv-val">
                {loading
                  ? '…'
                  : organizerOwner
                    ? `${organizerOwner.name} (@${organizerOwner.username})`
                    : `@${user.userName}`}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Organizer Email</span>
              <span className="kv-val">
                {loading ? '…' : organizerOwner?.email || user.email}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Members Count</span>
              <span className="kv-val">{loading ? '…' : members.length}</span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Created</span>
              <span className="kv-val">
                {organizer ? new Date(organizer.createdAt).toLocaleString() : '—'}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-key">Last Updated</span>
              <span className="kv-val">
                {organizer ? new Date(organizer.updatedAt).toLocaleString() : '—'}
              </span>
            </div>
          </div>
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">Organization Members</h2>
        <p className="card-subtitle">
          Users belonging to your organization via <code>GET /api/organizer/members</code>.
        </p>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    Loading organization members…
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    No members found for this organization.
                  </td>
                </tr>
              ) : (
                members.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <strong>{member.name}</strong>
                    </td>
                    <td className="mono">@{member.username}</td>
                    <td>{member.email}</td>
                    <td>
                      <span className={`badge badge-role-${member.role}`}>
                        {member.role}
                      </span>
                    </td>
                    <td>{new Date(member.created_at).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {staffModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="org-staff-modal-title"
          onClick={() => setStaffModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="org-staff-modal-title">Register Organization Staff</h2>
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
                  <label htmlFor="org-staff-name">Full Name</label>
                  <input
                    id="org-staff-name"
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
                  <label htmlFor="org-staff-username">Username</label>
                  <input
                    id="org-staff-username"
                    className="input"
                    type="text"
                    placeholder="jordan.scanner"
                    value={staffUsername}
                    onChange={(e) => setStaffUsername(e.target.value)}
                    disabled={staffSubmitting}
                    required
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="org-staff-email">Email</label>
                  <input
                    id="org-staff-email"
                    className="input"
                    type="email"
                    placeholder="jordan@venue.org"
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    disabled={staffSubmitting}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="org-staff-role">Staff Role</label>
                  <select
                    id="org-staff-role"
                    className="select"
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as 'pos' | 'scanner')}
                    disabled={staffSubmitting}
                  >
                    {STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="org-staff-password">Initial Password</label>
                <input
                  id="org-staff-password"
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

export default OrganizationPage;

