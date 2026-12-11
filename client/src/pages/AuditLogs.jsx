import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

const AUDIT_ACTIONS = [
  'USER_REGISTERED',
  'EMAIL_VERIFIED',
  'OTP_RESENT',
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'LOGIN_BLOCKED_UNVERIFIED',
  'LOGIN_BLOCKED_LOCKED',
  'LOGIN_BLOCKED_INACTIVE',
  'PASSWORD_RESET_REQUESTED',
  'PASSWORD_RESET',
  'PASSWORD_CHANGED',
  'OFFICIAL_CREATED',
  'OFFICIAL_DELETED',
  'USER_DEACTIVATED',
  'USER_REACTIVATED',
  'COMPLAINT_ASSIGNED',
  'COMPLAINT_STATUS_UPDATED',
];

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Audit Logs | NammaFix';
  }, []);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 20 };
      if (actionFilter) params.action = actionFilter;

      const res = await api.get('/admin/audit-logs', { params });
      const data = res.data?.data || {};
      setLogs(data.logs || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load security audit logs.'));
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return (
    <div>
      <Link to="/admin" className="back-link">
        &larr; Back to Admin Overview
      </Link>

      <div className="page-header">
        <div>
          <p className="eyebrow">Security &amp; governance trail</p>
          <h1 className="page-title">System Audit Logs</h1>
          <p className="page-subtitle">
            Immutable event ledger covering authentication, OTP verification, role changes, and
            complaint lifecycle transitions.
          </p>
        </div>
      </div>

      <div className="filter-bar" aria-label="Filter audit logs">
        <div className="filter-field">
          <label htmlFor="audit-action-filter" className="form-label">
            Action type
          </label>
          <select
            id="audit-action-filter"
            className="form-control"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All actions ({total})</option>
            {AUDIT_ACTIONS.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>
        </div>
      </div>

      <ErrorMessage message={error} onRetry={fetchLogs} />

      {loading ? (
        <Loader label="Loading audit log entries..." />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No audit events found"
          description="No recorded events match the selected filter."
        />
      ) : (
        <>
          <table className="responsive-ledger">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Target</th>
                <th>IP Address</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((entry) => (
                <tr key={entry._id}>
                  <td data-label="Timestamp" className="mono" style={{ fontSize: '0.8rem' }}>
                    {new Date(entry.timestamp).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td data-label="Action">
                    <span className="status-badge status-assigned">{entry.action}</span>
                  </td>
                  <td data-label="Actor">
                    {entry.actor ? (
                      <div>
                        <div style={{ fontWeight: 600 }}>{entry.actor.name}</div>
                        <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--color-muted)' }}>
                          {entry.actor.email} ({entry.actor.role})
                        </div>
                      </div>
                    ) : (
                      <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>
                        {entry.actorEmail || 'Anonymous'}
                      </span>
                    )}
                  </td>
                  <td data-label="Target" className="mono" style={{ fontSize: '0.8rem' }}>
                    {entry.target || '—'}
                  </td>
                  <td data-label="IP Address" className="mono" style={{ fontSize: '0.8rem' }}>
                    {entry.ip || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="pagination-bar">
            <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--color-muted)' }}>
              Page {page} of {totalPages} · {total} entries
            </span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
