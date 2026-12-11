import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { WARDS } from '../utils/constants';
import { evaluatePasswordStrength, PASSWORD_POLICY_MESSAGE } from '../utils/passwordPolicy';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter';

export default function ManageOfficials() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [values, setValues] = useState({
    name: '',
    email: '',
    password: '',
    ward: WARDS[0],
    department: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [togglingStatusId, setTogglingStatusId] = useState(null);

  useEffect(() => {
    document.title = 'Manage Officials | NammaFix';
  }, []);

  const fetchOfficials = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/users', { params: { limit: 50 } });
      setUsers(res.data?.data?.users || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.friendlyMessage ||
          'Failed to load portal accounts.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const officials = users.filter((u) => u.role === 'official');
  const nonOfficialUsers = users.filter((u) => u.role !== 'official');

  useEffect(() => {
    fetchOfficials();
  }, [fetchOfficials]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setServerError('');
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    setSuccessMessage('');

    const nextErrors = {};
    if (!values.name.trim()) nextErrors.name = 'Full name is required.';
    if (!values.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!values.password) {
      nextErrors.password = 'Password is required.';
    } else if (!evaluatePasswordStrength(values.password).isValid) {
      nextErrors.password = PASSWORD_POLICY_MESSAGE;
    }
    if (!values.ward) nextErrors.ward = 'Ward is required.';
    if (!values.department.trim()) nextErrors.department = 'Department is required.';

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await api.post('/admin/officials', {
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        ward: values.ward,
        department: values.department.trim(),
      });

      const created = res.data?.data?.user;
      const msg = `Created ward official ${created?.name || values.name} (${values.ward}).`;
      setSuccessMessage(msg);
      showToast(msg, 'success');
      setValues({
        name: '',
        email: '',
        password: '',
        ward: WARDS[0],
        department: '',
      });
      await fetchOfficials();
    } catch (err) {
      const apiDetails = err.response?.data?.data;
      if (Array.isArray(apiDetails)) {
        const mapped = {};
        for (const item of apiDetails) {
          if (item.field) mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      }
      setServerError(err.response?.data?.message || err.friendlyMessage || 'Unable to create ward official.');
      showToast(err.response?.data?.message || 'Unable to create ward official.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    setServerError('');
    setSuccessMessage('');
    try {
      await api.delete(`/admin/officials/${id}`);
      setConfirmDeleteId(null);
      setSuccessMessage('Ward official removed.');
      showToast('Ward official removed.', 'info');
      await fetchOfficials();
    } catch (err) {
      setServerError(err.response?.data?.message || err.friendlyMessage || 'Unable to remove ward official.');
      showToast(err.response?.data?.message || 'Unable to remove ward official.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleActive = async (targetUser) => {
    const nextActive = targetUser.isActive === false;
    setTogglingStatusId(targetUser.id);
    setServerError('');
    setSuccessMessage('');
    try {
      const res = await api.patch(`/admin/users/${targetUser.id}/status`, {
        isActive: nextActive,
      });
      const msg = res.data?.message || (nextActive ? 'User reactivated.' : 'User deactivated.');
      setSuccessMessage(msg);
      showToast(msg, 'info');
      await fetchOfficials();
    } catch (err) {
      const msg =
        err.response?.data?.message || err.friendlyMessage || 'Unable to update user status.';
      setServerError(msg);
      showToast(msg, 'error');
    } finally {
      setTogglingStatusId(null);
    }
  };

  return (
    <div>
      <Link to="/admin" className="back-link">
        &larr; Back to Admin Dashboard
      </Link>

      <div className="page-header">
        <div>
          <p className="eyebrow">Personnel directory</p>
          <h1 className="page-title">Manage Ward Officials</h1>
          <p className="page-subtitle">
            Create ward-scoped official accounts and inspect current municipal assignments.
          </p>
        </div>
      </div>

      {successMessage && (
        <div className="success-banner" role="status">
          {successMessage}
        </div>
      )}
      <ErrorMessage message={error} onRetry={fetchOfficials} />

      <div className="split-7-5">
        <div>
          <h2 className="section-heading" style={{ marginBottom: '0.75rem' }}>
            Active Officials ({officials.length})
          </h2>

          {loading ? (
            <Loader label="Loading officials..." />
          ) : officials.length === 0 ? (
            <EmptyState
              title="No ward officials registered"
              description="Use the form beside this list to create the first ward official account."
            />
          ) : (
            <ul className="ruled-list stagger-list" style={{ borderTop: '1px solid var(--color-border)' }}>
              {officials.map((off) => (
                <li key={off.id} className="ruled-row">
                  <div className="ruled-row-main">
                    <span className="ruled-row-id">{off.email}</span>
                    <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{off.name}</div>
                    <div className="ruled-row-meta">
                      <span>Ward: {off.ward || 'Unassigned'}</span>
                      <span>{off.department || 'General'}</span>
                      <span
                        className={`account-pill ${
                          off.isActive === false ? 'account-pill-inactive' : 'account-pill-active'
                        }`}
                      >
                        {off.isActive === false ? 'Inactive' : 'Active'}
                      </span>
                    </div>
                  </div>

                  <div className="ruled-row-right">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={togglingStatusId === off.id}
                      onClick={() => handleToggleActive(off)}
                    >
                      {togglingStatusId === off.id
                        ? 'Saving...'
                        : off.isActive === false
                          ? 'Reactivate'
                          : 'Deactivate'}
                    </button>
                    {confirmDeleteId === off.id ? (
                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={deletingId === off.id}
                          onClick={() => handleDelete(off.id)}
                        >
                          {deletingId === off.id ? 'Removing...' : 'Confirm remove'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setConfirmDeleteId(off.id)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="editorial-panel">
          <h2 className="section-heading" style={{ marginBottom: '0.75rem' }}>
            Create Ward Official
          </h2>

          <ErrorMessage message={serverError} />

          {Object.keys(fieldErrors).length > 0 && (
            <div className="error-summary" role="alert">
              <p className="error-summary-title">Please fix the following fields:</p>
              <ul className="error-summary-list">
                {Object.entries(fieldErrors)
                  .filter(([, message]) => Boolean(message))
                  .map(([field, message]) => (
                    <li key={field}>{message}</li>
                  ))}
              </ul>
            </div>
          )}

          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="off-name" className="form-label">
                Full name <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="off-name"
                name="name"
                type="text"
                className="form-control"
                value={values.name}
                onChange={handleChange}
                aria-invalid={fieldErrors.name ? 'true' : 'false'}
              />
              {fieldErrors.name && (
                <p className="field-error">Error: {fieldErrors.name}</p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="off-email" className="form-label">
                Official email <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="off-email"
                name="email"
                type="email"
                className="form-control"
                value={values.email}
                onChange={handleChange}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck="false"
                aria-invalid={fieldErrors.email ? 'true' : 'false'}
              />
              {fieldErrors.email && (
                <p className="field-error">Error: {fieldErrors.email}</p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="off-password" className="form-label">
                Initial password <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <span className="form-hint">Minimum 8 characters with letters and numbers.</span>
              <input
                id="off-password"
                name="password"
                type="password"
                className="form-control"
                value={values.password}
                onChange={handleChange}
                aria-invalid={fieldErrors.password ? 'true' : 'false'}
              />
              {fieldErrors.password && (
                <p className="field-error">Error: {fieldErrors.password}</p>
              )}
              <PasswordStrengthMeter password={values.password} />
            </div>

            <div className="form-group">
              <label htmlFor="off-ward" className="form-label">
                Assigned ward <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <select
                id="off-ward"
                name="ward"
                className="form-control"
                value={values.ward}
                onChange={handleChange}
                aria-invalid={fieldErrors.ward ? 'true' : 'false'}
              >
                {WARDS.map((ward) => (
                  <option key={ward} value={ward}>
                    {ward}
                  </option>
                ))}
              </select>
              {fieldErrors.ward && (
                <p className="field-error">Error: {fieldErrors.ward}</p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="off-department" className="form-label">
                Department <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="off-department"
                name="department"
                type="text"
                className="form-control"
                placeholder="e.g. Roads & Infrastructure"
                value={values.department}
                onChange={handleChange}
                aria-invalid={fieldErrors.department ? 'true' : 'false'}
              />
              {fieldErrors.department && (
                <p className="field-error">Error: {fieldErrors.department}</p>
              )}
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating official...' : 'Create official'}
            </button>
          </form>
        </div>
      </div>

      {!loading && nonOfficialUsers.length > 0 && (
        <section className="ruled-section" aria-labelledby="all-users-heading">
          <p className="eyebrow">Directory</p>
          <h2 id="all-users-heading" className="section-heading" style={{ marginBottom: '0.85rem' }}>
            Citizens &amp; Administrators ({nonOfficialUsers.length})
          </h2>
          <table className="responsive-ledger">
            <thead>
              <tr>
                <th>Name &amp; Email</th>
                <th>Role</th>
                <th>Email Verified</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {nonOfficialUsers.map((u) => {
                const isSelf = currentUser?.id === u.id || currentUser?._id === u.id;
                return (
                  <tr key={u.id}>
                    <td data-label="User">
                      <div style={{ fontWeight: 700 }}>{u.name}</div>
                      <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>
                        {u.email}
                      </div>
                    </td>
                    <td data-label="Role">
                      <span className="nav-role-tag">{u.role}</span>
                    </td>
                    <td data-label="Email Verified">
                      {u.isEmailVerified ? 'Verified' : 'Pending OTP'}
                    </td>
                    <td data-label="Status">
                      <span
                        className={`account-pill ${
                          u.isActive === false ? 'account-pill-inactive' : 'account-pill-active'
                        }`}
                      >
                        {u.isActive === false ? 'Inactive' : 'Active'}
                      </span>
                    </td>
                    <td data-label="Action">
                      {isSelf ? (
                        <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>
                          Current session
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={togglingStatusId === u.id}
                          onClick={() => handleToggleActive(u)}
                        >
                          {togglingStatusId === u.id
                            ? 'Saving...'
                            : u.isActive === false
                              ? 'Reactivate'
                              : 'Deactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
