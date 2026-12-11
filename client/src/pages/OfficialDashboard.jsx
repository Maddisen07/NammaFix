import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  ALLOWED_STATUS_TRANSITIONS,
  CATEGORIES,
  STATUSES,
} from '../utils/constants';
import StatusBadge from '../components/StatusBadge';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

const formatDaysOpen = (createdAt) => {
  const days = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000));
  if (days === 0) return { days, label: 'Opened today' };
  if (days === 1) return { days, label: '1 day open' };
  return { days, label: `${days} days open` };
};

export default function OfficialDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState([]);
  const [summary, setSummary] = useState({
    Pending: 0,
    Assigned: 0,
    'In Progress': 0,
    Resolved: 0,
    Rejected: 0,
  });
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [actionError, setActionError] = useState('');

  const [drafts, setDrafts] = useState({});
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    document.title = 'Official Dashboard | NammaFix';
  }, []);

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 10, sort: sortBy };
      if (statusFilter !== 'All') params.status = statusFilter;
      if (categoryFilter) params.category = categoryFilter;

      const res = await api.get('/complaints', { params });
      const payload = res.data?.data || {};
      setComplaints(payload.complaints || []);
      setTotal(payload.total || 0);
      setTotalPages(payload.totalPages || 1);
      if (payload.summary) setSummary(payload.summary);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.friendlyMessage ||
          'Failed to load ward complaints.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, categoryFilter, sortBy]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  const handleStatusChange = (nextStatus) => {
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handleCategoryChange = (e) => {
    setCategoryFilter(e.target.value);
    setPage(1);
  };

  const handleSortChange = (e) => {
    setSortBy(e.target.value);
    setPage(1);
  };

  const handleDraftChange = (id, field, value) => {
    setActionError('');
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        status: prev[id]?.status || '',
        remark: prev[id]?.remark || '',
        [field]: value,
      },
    }));
  };

  const handleInlineUpdate = async (e, row) => {
    e.preventDefault();
    setActionError('');
    setActionSuccess('');

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[row.status] || [];
    const draft = drafts[row._id] || {};
    const nextStatus = draft.status || allowedNext[0] || '';
    const remark = (draft.remark || '').trim();

    if (!nextStatus) return;

    if ((nextStatus === 'Resolved' || nextStatus === 'Rejected') && !remark) {
      const msg = `Please enter a remark before marking NF-${row._id.slice(-6).toUpperCase()} as ${nextStatus}.`;
      setActionError(msg);
      showToast(msg, 'error');
      return;
    }

    setUpdatingId(row._id);
    try {
      await api.patch(`/complaints/${row._id}/status`, {
        status: nextStatus,
        remark,
      });
      const msg = `Complaint NF-${row._id.slice(-6).toUpperCase()} updated to ${nextStatus}.`;
      setActionSuccess(msg);
      showToast(msg, 'success');
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[row._id];
        return next;
      });
      await fetchComplaints();
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.friendlyMessage ||
        'Unable to update complaint status.';
      setActionError(msg);
      showToast(msg, 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <p className="eyebrow">Ward operations</p>
          <h1 className="page-title">Ward Official Queue</h1>
          <p className="page-subtitle">
            Signed in as <strong>{user?.name}</strong>
            {user?.ward ? ` • Ward: ${user.ward}` : ''}
            {user?.department ? ` • Department: ${user.department}` : ''}
          </p>
        </div>
      </div>

      <section aria-label="Ward complaint counts" className="uneven-stats">
        <div className="uneven-stat-primary">
          <div className="summary-label">Pending ({user?.ward || 'Ward'})</div>
          <div className="uneven-stat-num">{summary.Pending || 0}</div>
        </div>
        <div className="uneven-stat">
          <div className="summary-label">Assigned</div>
          <div className="uneven-stat-num">{summary.Assigned || 0}</div>
        </div>
        <div className="uneven-stat">
          <div className="summary-label">In Progress</div>
          <div className="uneven-stat-num">{summary['In Progress'] || 0}</div>
        </div>
        <div className="uneven-stat">
          <div className="summary-label">Resolved</div>
          <div className="uneven-stat-num" style={{ color: 'var(--status-resolved-fg)' }}>
            {summary.Resolved || 0}
          </div>
        </div>
      </section>

      <div className="tab-row" role="tablist" aria-label="Filter ward complaints by status">
        {['All', ...STATUSES].map((status) => (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={statusFilter === status}
            className={`tab-btn ${statusFilter === status ? 'is-active' : ''}`}
            onClick={() => handleStatusChange(status)}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="filter-bar">
        <div className="filter-field">
          <label htmlFor="official-category-filter" className="form-label" style={{ fontSize: '0.82rem' }}>
            Filter by category
          </label>
          <select
            id="official-category-filter"
            className="inline-control"
            value={categoryFilter}
            onChange={handleCategoryChange}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="official-sort-select" className="form-label" style={{ fontSize: '0.82rem' }}>
            Sort by
          </label>
          <select
            id="official-sort-select"
            className="inline-control"
            value={sortBy}
            onChange={handleSortChange}
          >
            <option value="newest">Newest first</option>
            <option value="upvotes">Most upvoted</option>
          </select>
        </div>
      </div>

      {actionSuccess && (
        <div className="success-banner" role="status" style={{ maxWidth: '720px' }}>
          {actionSuccess}
        </div>
      )}
      <ErrorMessage message={actionError} />
      <ErrorMessage message={error} onRetry={fetchComplaints} />

      {loading ? (
        <Loader label="Loading ward complaints..." />
      ) : complaints.length === 0 && !error ? (
        <EmptyState
          title={
            statusFilter === 'All' && !categoryFilter
              ? `No complaints yet in ${user?.ward || 'your ward'}`
              : `No complaints in ${user?.ward || 'your ward'} matching this filter`
          }
          description="Try selecting a different status tab or category filter."
        />
      ) : (
        <>
          <table className="responsive-ledger" aria-label="Ward complaints ledger">
            <thead>
              <tr>
                <th scope="col">Ref / Issue</th>
                <th scope="col">Address &amp; Resident</th>
                <th scope="col">Status &amp; Age</th>
                <th scope="col">Status Update</th>
              </tr>
            </thead>
            <tbody>
              {complaints.map((row) => {
                const { days, label: ageLabel } = formatDaysOpen(row.createdAt);
                const isOverdue =
                  row.status !== 'Resolved' && row.status !== 'Rejected' && days >= 7;
                const shortId = row._id.slice(-6).toUpperCase();
                const allowedNext = ALLOWED_STATUS_TRANSITIONS[row.status] || [];
                const draft = drafts[row._id] || {
                  status: allowedNext[0] || '',
                  remark: '',
                };

                return (
                  <tr key={row._id}>
                    <td data-label="Issue">
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--color-muted)' }}>
                        NF-{shortId} • {row.category} • {row.priority}
                        {row.upvoteCount > 0 ? ` • ${row.upvoteCount} Me too` : ''}
                      </div>
                      <div style={{ fontWeight: 600, marginTop: '0.2rem' }}>
                        <Link to={`/complaints/${row._id}`}>{row.title}</Link>
                      </div>
                      <div style={{ marginTop: '0.45rem' }}>
                        <Link to={`/complaints/${row._id}`} className="btn btn-outline btn-sm">
                          View details &amp; timeline
                        </Link>
                      </div>
                    </td>

                    <td data-label="Address" style={{ maxWidth: '280px' }}>
                      <div>{row.address}</div>
                      {row.createdBy?.name && (
                        <div style={{ fontSize: '0.82rem', color: 'var(--color-muted)', marginTop: '0.25rem' }}>
                          Reported by {row.createdBy.name}
                        </div>
                      )}
                    </td>

                    <td data-label="Status">
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                        <StatusBadge status={row.status} />
                        {isOverdue && <span className="overdue-badge">Overdue</span>}
                      </div>
                      <div className="age-label" style={{ marginTop: '0.35rem' }}>
                        {ageLabel}
                      </div>
                    </td>

                    <td data-label="Update">
                      {allowedNext.length === 0 ? (
                        <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>
                          Final state ({row.status})
                        </span>
                      ) : (
                        <form
                          className="inline-action-form"
                          onSubmit={(e) => handleInlineUpdate(e, row)}
                        >
                          <label htmlFor={`status-${row._id}`} className="visually-hidden">
                            Next status for NF-{shortId}
                          </label>
                          <select
                            id={`status-${row._id}`}
                            className="inline-control"
                            value={draft.status}
                            onChange={(e) => handleDraftChange(row._id, 'status', e.target.value)}
                          >
                            {allowedNext.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <label htmlFor={`remark-${row._id}`} className="visually-hidden">
                            Remark for NF-{shortId}
                          </label>
                          <input
                            id={`remark-${row._id}`}
                            type="text"
                            className="inline-control"
                            placeholder={
                              draft.status === 'Resolved' || draft.status === 'Rejected'
                                ? 'Remark required'
                                : 'Add remark (optional)'
                            }
                            value={draft.remark}
                            onChange={(e) => handleDraftChange(row._id, 'remark', e.target.value)}
                          />
                          <button
                            type="submit"
                            className="btn btn-secondary btn-sm"
                            disabled={updatingId === row._id}
                          >
                            {updatingId === row._id ? 'Saving...' : 'Update status'}
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="pagination-bar">
            <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--color-muted)' }}>
              Page {page} of {totalPages} • {total} complaint{total === 1 ? '' : 's'}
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
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
