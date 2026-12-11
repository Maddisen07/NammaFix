import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CATEGORIES, PRIORITIES, STATUSES, WARDS } from '../utils/constants';
import StatusBadge from '../components/StatusBadge';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

const STATUS_COLOR_MAP = {
  Pending: '#B45309',
  Assigned: '#0B5CAD',
  'In Progress': '#E8710A',
  Resolved: '#1B7F3B',
  Rejected: '#B3261E',
};

const CATEGORY_COLORS = ['#0B3C6F', '#0B5CAD', '#E8710A', '#1B7F3B', '#B3261E', '#4A5668'];

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #0B3C6F',
  borderRadius: '4px',
  fontFamily: 'Noto Sans, sans-serif',
  color: '#1A2433',
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();

  const [analytics, setAnalytics] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [officials, setOfficials] = useState([]);

  const [statusFilter, setStatusFilter] = useState('');
  const [wardFilter, setWardFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  // Assign Modal State
  const dialogRef = useRef(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedOfficialId, setSelectedOfficialId] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('Medium');
  const [assignError, setAssignError] = useState('');
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    document.title = 'Admin Dashboard | NammaFix';
  }, []);

  useEffect(() => {
    if (location.hash === '#complaints') {
      document.getElementById('complaints')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.hash]);

  const fetchOverview = useCallback(async () => {
    const [analyticsRes, usersRes] = await Promise.all([
      api.get('/admin/analytics'),
      api.get('/admin/users', { params: { role: 'official' } }),
    ]);
    setAnalytics(analyticsRes.data?.data || null);
    setOfficials(usersRes.data?.data?.users || []);
  }, []);

  const fetchComplaints = useCallback(async () => {
    const params = { page, limit: 10, sort: sortBy };
    if (statusFilter) params.status = statusFilter;
    if (wardFilter) params.ward = wardFilter;
    if (categoryFilter) params.category = categoryFilter;

    const res = await api.get('/complaints', { params });
    const payload = res.data?.data || {};
    setComplaints(payload.complaints || []);
    setTotal(payload.total || 0);
    setTotalPages(payload.totalPages || 1);
  }, [page, statusFilter, wardFilter, categoryFilter, sortBy]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      await Promise.all([fetchOverview(), fetchComplaints()]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.friendlyMessage ||
          'Failed to load municipal dashboard data.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchOverview, fetchComplaints]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openAssignModal = (complaint) => {
    setAssignError('');
    setAssignTarget(complaint);

    const existingOfficialId = complaint.assignedTo?._id || '';
    const wardMatch = officials.find((off) => off.ward === complaint.ward);
    setSelectedOfficialId(existingOfficialId || wardMatch?.id || officials[0]?.id || '');
    setSelectedPriority(complaint.priority || 'Medium');

    dialogRef.current?.showModal();
  };

  const closeAssignModal = () => {
    dialogRef.current?.close();
    setAssignTarget(null);
    setAssignError('');
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignTarget) return;
    setAssignError('');

    if (!selectedOfficialId) {
      setAssignError('Please select a ward official.');
      return;
    }

    setAssigning(true);
    try {
      await api.patch(`/complaints/${assignTarget._id}/assign`, {
        officialId: selectedOfficialId,
        priority: selectedPriority,
      });

      const shortId = assignTarget._id.slice(-6).toUpperCase();
      closeAssignModal();
      const msg = `Complaint NF-${shortId} assigned successfully.`;
      setActionSuccess(msg);
      showToast(msg, 'success');
      await Promise.all([fetchOverview(), fetchComplaints()]);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.friendlyMessage ||
        'Unable to assign complaint.';
      setAssignError(msg);
      showToast(msg, 'error');
    } finally {
      setAssigning(false);
    }
  };

  const statusCounts = (analytics?.byStatus || []).reduce((acc, item) => {
    acc[item.status] = item.count;
    return acc;
  }, {});

  const wardChartData = analytics?.byWard || [];
  const rankedWards = [...wardChartData].sort(
    (a, b) => b.resolutionRate - a.resolutionRate || b.resolved - a.resolved || a.ward.localeCompare(b.ward)
  );
  const statusChartData = analytics?.byStatus || [];
  const categoryChartData = analytics?.byCategory || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <p className="eyebrow">Municipal oversight</p>
          <h1 className="page-title">Citywide Civic Analytics &amp; Dispatch</h1>
          <p className="page-subtitle">
            Signed in as <strong>{user?.name}</strong> ({user?.email})
          </p>
        </div>
        <Link to="/admin/officials" className="btn btn-secondary">
          Manage officials
        </Link>
      </div>

      <ErrorMessage message={error} onRetry={loadAll} />
      {actionSuccess && (
        <div className="success-banner" role="status" style={{ maxWidth: '720px' }}>
          {actionSuccess}
        </div>
      )}

      {loading && !analytics ? (
        <Loader label="Loading municipal analytics and ledger..." />
      ) : (
        <>
          <section aria-label="Citywide summary" className="summary-strip">
            <div className="summary-cell">
              <div className="summary-label">Total complaints</div>
              <div className="summary-num">{analytics?.total ?? 0}</div>
            </div>
            <div className="summary-cell">
              <div className="summary-label">Pending</div>
              <div className="summary-num" style={{ color: 'var(--status-pending-fg)' }}>
                {statusCounts.Pending ?? 0}
              </div>
            </div>
            <div className="summary-cell">
              <div className="summary-label">Resolved</div>
              <div className="summary-num" style={{ color: 'var(--status-resolved-fg)' }}>
                {statusCounts.Resolved ?? 0}
              </div>
            </div>
            <div className="summary-cell">
              <div className="summary-label">Avg resolution / Rating</div>
              <div className="summary-num">
                {analytics?.avgResolutionHours ?? 0}
                <span style={{ fontSize: '0.88rem', fontFamily: 'var(--font-mono)', marginLeft: '0.2rem' }}>
                  hrs
                </span>
              </div>
              <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--color-muted)', marginTop: '0.2rem' }}>
                {analytics?.avgRating != null
                  ? `Avg rating: ${analytics.avgRating} / 5 (${analytics.ratedCount})`
                  : 'No citizen ratings yet'}
              </div>
            </div>
          </section>

          <section aria-label="Complaint analytics charts" className="charts-split">
            <div className="chart-panel">
              <p className="eyebrow">Geographic volume</p>
              <h2 className="section-heading">Complaints by Bangalore Ward</h2>
              {wardChartData.length === 0 ? (
                <p className="page-subtitle" style={{ marginTop: '1rem' }}>
                  No ward data recorded yet.
                </p>
              ) : (
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={wardChartData} margin={{ top: 10, right: 12, left: -12, bottom: 18 }}>
                      <CartesianGrid stroke="#CBD5E1" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="ward"
                        tick={{ fill: '#1A2433', fontSize: 11, fontFamily: 'Noto Sans' }}
                        axisLine={{ stroke: '#CBD5E1' }}
                        tickLine={false}
                        interval={0}
                        angle={-18}
                        textAnchor="end"
                        height={52}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#4A5668', fontSize: 12, fontFamily: 'Roboto Mono' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="open" name="Open" fill="#E8710A" radius={[2, 2, 0, 0]} />
                      <Bar dataKey="resolved" name="Resolved" fill="#1B7F3B" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="chart-panel">
              <p className="eyebrow">Lifecycle breakdown</p>
              <h2 className="section-heading">Complaints by Status</h2>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusChartData} margin={{ top: 10, right: 24, left: -12, bottom: 8 }}>
                    <CartesianGrid stroke="#CBD5E1" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="status"
                      interval={0}
                      padding={{ left: 4, right: 10 }}
                      tick={{ fill: '#1A2433', fontSize: 11, fontFamily: 'Noto Sans' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#4A5668', fontSize: 12, fontFamily: 'Roboto Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="count" name="Complaints" radius={[2, 2, 0, 0]}>
                      {statusChartData.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLOR_MAP[entry.status] || '#4A5668'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          <section aria-label="Complaints by category" style={{ marginBottom: '2rem' }}>
            <div className="chart-panel">
              <p className="eyebrow">Issue types</p>
              <h2 className="section-heading">Complaints by Category</h2>
              <div className="chart-box" style={{ height: '240px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryChartData} margin={{ top: 10, right: 12, left: -12, bottom: 8 }}>
                    <CartesianGrid stroke="#CBD5E1" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="category"
                      tick={{ fill: '#1A2433', fontSize: 12, fontFamily: 'Noto Sans' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#4A5668', fontSize: 12, fontFamily: 'Roboto Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="count" name="Complaints" radius={[2, 2, 0, 0]}>
                      {categoryChartData.map((entry, idx) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Ward Report Card */}
          <section className="ruled-section" aria-labelledby="ward-report-card-heading">
            <p className="eyebrow">Performance ranking</p>
            <h2 id="ward-report-card-heading" className="section-heading" style={{ marginBottom: '0.85rem' }}>
              Ward Report Card
            </h2>

            {rankedWards.length === 0 ? (
              <EmptyState
                title="No ward report data yet"
                description="Ward performance rankings will appear once complaints are logged."
              />
            ) : (
              <table className="responsive-ledger" aria-label="Ranked ward report card">
                <thead>
                  <tr>
                    <th scope="col">Rank &amp; Ward</th>
                    <th scope="col">Open</th>
                    <th scope="col">Resolved / Total</th>
                    <th scope="col">Avg Days to Resolve</th>
                    <th scope="col">Resolution Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {rankedWards.map((row, idx) => (
                    <tr key={row.ward}>
                      <td data-label="Ward">
                        <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--color-muted)', marginRight: '0.4rem' }}>
                          #{idx + 1}
                        </span>
                        <strong>{row.ward}</strong>
                      </td>
                      <td data-label="Open" className="mono">
                        {row.open}
                      </td>
                      <td data-label="Resolved" className="mono">
                        {row.resolved} / {row.total}
                      </td>
                      <td data-label="Avg Days" className="mono">
                        {row.avgDaysToResolve != null ? `${row.avgDaysToResolve} days` : '—'}
                      </td>
                      <td data-label="Rate">
                        <div className="rate-bar-wrap">
                          <div className="rate-bar-track" aria-hidden="true">
                            <div
                              className="rate-bar-fill"
                              style={{ width: `${row.resolutionRate}%` }}
                            />
                          </div>
                          <span className="mono" style={{ fontSize: '0.82rem', minWidth: '3ch' }}>
                            {row.resolutionRate}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section id="complaints" className="ruled-section" aria-labelledby="recent-ledger-heading">
            <p className="eyebrow">Dispatch queue</p>
            <h2 id="recent-ledger-heading" className="section-heading" style={{ marginBottom: '0.85rem' }}>
              Recent Complaints Ledger
            </h2>

            <div className="filter-bar">
              <div className="filter-field">
                <label htmlFor="admin-status-filter" className="form-label" style={{ fontSize: '0.82rem' }}>
                  Status
                </label>
                <select
                  id="admin-status-filter"
                  className="inline-control"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All statuses</option>
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="filter-field">
                <label htmlFor="admin-ward-filter" className="form-label" style={{ fontSize: '0.82rem' }}>
                  Ward
                </label>
                <select
                  id="admin-ward-filter"
                  className="inline-control"
                  value={wardFilter}
                  onChange={(e) => {
                    setWardFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All wards</option>
                  {WARDS.map((ward) => (
                    <option key={ward} value={ward}>
                      {ward}
                    </option>
                  ))}
                </select>
              </div>

              <div className="filter-field">
                <label htmlFor="admin-category-filter" className="form-label" style={{ fontSize: '0.82rem' }}>
                  Category
                </label>
                <select
                  id="admin-category-filter"
                  className="inline-control"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(1);
                  }}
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
                <label htmlFor="admin-sort-select" className="form-label" style={{ fontSize: '0.82rem' }}>
                  Sort by
                </label>
                <select
                  id="admin-sort-select"
                  className="inline-control"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="newest">Newest first</option>
                  <option value="upvotes">Most upvoted</option>
                </select>
              </div>
            </div>

            {complaints.length === 0 ? (
              <EmptyState
                title={
                  wardFilter
                    ? `No complaints in ${wardFilter} matching these filters`
                    : 'No complaints match these filters'
                }
                description="Adjust the status, ward, or category filters above to view records."
              />
            ) : (
              <>
                <table className="responsive-ledger" aria-label="Citywide complaints ledger">
                  <thead>
                    <tr>
                      <th scope="col">Reference &amp; Issue</th>
                      <th scope="col">Ward &amp; Priority</th>
                      <th scope="col">Status &amp; Age</th>
                      <th scope="col">Assigned Official</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {complaints.map((row) => {
                      const shortId = row._id.slice(-6).toUpperCase();
                      const daysOpen = Math.max(
                        0,
                        Math.floor((Date.now() - new Date(row.createdAt).getTime()) / 86400000)
                      );
                      const isOverdue =
                        row.status !== 'Resolved' &&
                        row.status !== 'Rejected' &&
                        daysOpen >= 7;
                      const isTerminal = row.status === 'Resolved' || row.status === 'Rejected';

                      return (
                        <tr key={row._id}>
                          <td data-label="Issue">
                            <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--color-muted)' }}>
                              NF-{shortId} • {row.category}
                              {row.upvoteCount > 0 ? ` • ${row.upvoteCount} Me too` : ''}
                            </div>
                            <div style={{ fontWeight: 600, marginTop: '0.15rem' }}>
                              <Link to={`/complaints/${row._id}`}>{row.title}</Link>
                            </div>
                            {row.createdBy?.name && (
                              <div style={{ fontSize: '0.82rem', color: 'var(--color-muted)' }}>
                                By {row.createdBy.name}
                              </div>
                            )}
                          </td>

                          <td data-label="Ward">
                            <div>{row.ward}</div>
                            <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--color-muted)' }}>
                              Priority: {row.priority}
                            </div>
                          </td>

                          <td data-label="Status">
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                              <StatusBadge status={row.status} />
                              {isOverdue && <span className="overdue-badge">Overdue</span>}
                            </div>
                            <div className="age-label" style={{ marginTop: '0.3rem' }}>
                              {daysOpen === 0 ? 'Opened today' : `${daysOpen} days open`}
                            </div>
                          </td>

                          <td data-label="Assigned">
                            {row.assignedTo ? (
                              <div>
                                <div style={{ fontWeight: 600 }}>{row.assignedTo.name}</div>
                                <div style={{ fontSize: '0.8rem', color: 'var(--color-muted)' }}>
                                  {row.assignedTo.ward}
                                </div>
                              </div>
                            ) : (
                              <span style={{ color: 'var(--color-muted)' }}>Unassigned</span>
                            )}
                          </td>

                          <td data-label="Action">
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                              {!isTerminal && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => openAssignModal(row)}
                                >
                                  {row.assignedTo ? 'Reassign' : 'Assign'}
                                </button>
                              )}
                              <Link to={`/complaints/${row._id}`} className="btn btn-outline btn-sm">
                                Details
                              </Link>
                            </div>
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
          </section>
        </>
      )}

      {/* Assign Official Modal */}
      <dialog
        ref={dialogRef}
        className="editorial-dialog"
        aria-labelledby="assign-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          closeAssignModal();
        }}
      >
        <div className="dialog-head">
          <div>
            <p className="eyebrow mono" style={{ marginBottom: '0.2rem' }}>
              {assignTarget ? `NF-${assignTarget._id.slice(-6).toUpperCase()}` : ''}
            </p>
            <h2 id="assign-dialog-title" className="section-heading">
              Assign Complaint to Official
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={closeAssignModal}
            aria-label="Close assign modal"
          >
            Close
          </button>
        </div>

        {assignTarget && (
          <p style={{ margin: '0 0 1rem', fontSize: '0.92rem', color: 'var(--color-muted)' }}>
            <strong>{assignTarget.title}</strong> ({assignTarget.ward})
          </p>
        )}

        <ErrorMessage message={assignError} />

        {officials.length === 0 ? (
          <div>
            <p className="page-subtitle">No ward officials are registered yet.</p>
            <Link to="/admin/officials" className="btn btn-primary" style={{ marginTop: '0.75rem' }}>
              Add a ward official
            </Link>
          </div>
        ) : (
          <form className="form-stack" onSubmit={handleAssignSubmit}>
            <div className="form-group">
              <label htmlFor="modal-official-select" className="form-label">
                Ward official <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <select
                id="modal-official-select"
                className="form-control"
                value={selectedOfficialId}
                onChange={(e) => setSelectedOfficialId(e.target.value)}
                required
              >
                {officials.map((off) => (
                  <option key={off.id} value={off.id}>
                    {off.name} — {off.ward} ({off.department || 'General'})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="modal-priority-select" className="form-label">
                Priority
              </label>
              <select
                id="modal-priority-select"
                className="form-control"
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value)}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline" onClick={closeAssignModal}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={assigning}>
                {assigning ? 'Assigning...' : 'Confirm assignment'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
