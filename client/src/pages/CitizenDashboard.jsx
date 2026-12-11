import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { STATUSES } from '../utils/constants';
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

export default function CitizenDashboard() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [activeStatus, setActiveStatus] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'My Complaints | NammaFix';
  }, []);

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/complaints/mine');
      setComplaints(res.data?.data?.complaints || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.friendlyMessage ||
          'Failed to load your complaints. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  const total = complaints.length;
  const pendingCount = complaints.filter((c) => c.status === 'Pending').length;
  const activeCount = complaints.filter(
    (c) => c.status === 'Assigned' || c.status === 'In Progress'
  ).length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;

  const filteredComplaints =
    activeStatus === 'All'
      ? complaints
      : complaints.filter((c) => c.status === activeStatus);

  const filterTabs = ['All', ...STATUSES];

  return (
    <div>
      <div className="mobile-action-dock">
        <Link to="/citizen/new" className="btn btn-primary btn-lg btn-block">
          Report an issue
        </Link>
      </div>

      <div className="page-header">
        <div>
          <p className="eyebrow">Citizen ledger</p>
          <h1 className="page-title">Welcome, {user?.name}</h1>
          <p className="page-subtitle">
            {user?.ward ? `Registered ward: ${user.ward} • ` : ''}
            Your submitted civic complaints and their current ward status.
          </p>
        </div>
        <div className="desktop-action-wrap" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link to="/citizen/new" className="btn btn-primary btn-lg">
            Report an issue
          </Link>
          <Link to="/citizen/community" className="btn btn-outline btn-lg">
            Issues in your ward
          </Link>
        </div>
      </div>

      <section aria-label="Complaint summary" className="summary-strip">
        <div className="summary-cell">
          <div className="summary-label">Total filed</div>
          <div className="summary-num">{total}</div>
        </div>
        <div className="summary-cell">
          <div className="summary-label">Pending</div>
          <div className="summary-num">{pendingCount}</div>
        </div>
        <div className="summary-cell">
          <div className="summary-label">Active</div>
          <div className="summary-num">{activeCount}</div>
        </div>
        <div className="summary-cell">
          <div className="summary-label">Resolved</div>
          <div className="summary-num" style={{ color: 'var(--status-resolved-fg)' }}>
            {resolvedCount}
          </div>
        </div>
      </section>

      <div className="tab-row" role="tablist" aria-label="Filter complaints by status">
        {filterTabs.map((status) => {
          const count =
            status === 'All'
              ? complaints.length
              : complaints.filter((c) => c.status === status).length;
          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={activeStatus === status}
              className={`tab-btn ${activeStatus === status ? 'is-active' : ''}`}
              onClick={() => setActiveStatus(status)}
            >
              {status} ({count})
            </button>
          );
        })}
      </div>

      <ErrorMessage message={error} onRetry={fetchComplaints} />

      {loading ? (
        <Loader label="Loading your complaints..." />
      ) : complaints.length === 0 && !error ? (
        <EmptyState
          title="No complaints yet"
          description="You haven't reported anything yet. Start with the pothole outside your gate."
          actionLabel="Report an issue"
          actionTo="/citizen/new"
        />
      ) : filteredComplaints.length === 0 && !error ? (
        <EmptyState
          title={`No ${activeStatus.toLowerCase()} complaints`}
          description={`None of your filed complaints are currently marked ${activeStatus}.`}
        />
      ) : (
        <ul className="ruled-list stagger-list">
          {filteredComplaints.map((complaint) => {
            const { days, label: ageLabel } = formatDaysOpen(complaint.createdAt);
            const isOverdue =
              complaint.status !== 'Resolved' &&
              complaint.status !== 'Rejected' &&
              days >= 7;
            const shortId = complaint._id ? complaint._id.slice(-6).toUpperCase() : '------';

            return (
              <li key={complaint._id} className="ruled-row">
                <div className="ruled-row-main">
                  <span className="ruled-row-id">NF-{shortId}</span>
                  <h2 className="ruled-row-title">
                    <Link to={`/citizen/complaints/${complaint._id}`}>{complaint.title}</Link>
                  </h2>
                  <div className="ruled-row-meta">
                    <span>{complaint.ward}</span>
                    <span>{complaint.category}</span>
                    <span className="age-label">{ageLabel}</span>
                    {complaint.upvoteCount > 0 && (
                      <span className="mono">{complaint.upvoteCount} Me too</span>
                    )}
                  </div>
                </div>

                <div className="ruled-row-right">
                  {isOverdue && <span className="overdue-badge">Overdue</span>}
                  <StatusBadge status={complaint.status} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
