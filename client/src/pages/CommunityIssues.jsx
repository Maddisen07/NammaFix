import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { WARDS } from '../utils/constants';
import CategoryIcon from '../components/CategoryIcon';
import StatusBadge from '../components/StatusBadge';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

export default function CommunityIssues() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const initialWard = user?.ward && WARDS.includes(user.ward) ? user.ward : WARDS[0];
  const [selectedWard, setSelectedWard] = useState(initialWard);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [togglingId, setTogglingId] = useState(null);

  useEffect(() => {
    document.title = 'Issues in Your Ward | NammaFix';
  }, []);

  const fetchCommunity = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/complaints/community', {
        params: { ward: selectedWard },
      });
      setComplaints(res.data?.data?.complaints || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.friendlyMessage ||
          'Failed to load community issues.'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedWard]);

  useEffect(() => {
    fetchCommunity();
  }, [fetchCommunity]);

  const handleUpvote = async (id) => {
    setTogglingId(id);
    try {
      const res = await api.post(`/complaints/${id}/upvote`);
      const { upvoteCount, hasUpvoted } = res.data?.data || {};
      setComplaints((prev) =>
        prev.map((item) =>
          item._id === id
            ? { ...item, upvoteCount, hasUpvoted }
            : item
        )
      );
      showToast(hasUpvoted ? 'Added your "Me too" vote.' : 'Removed your vote.', 'info');
    } catch (err) {
      showToast(
        err.response?.data?.message || err.friendlyMessage || 'Could not update vote.',
        'error'
      );
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div>
      <Link to="/citizen" className="back-link">
        &larr; Back to my complaints
      </Link>

      <div className="page-header">
        <div>
          <p className="eyebrow">Community ledger</p>
          <h1 className="page-title">Issues in your ward</h1>
          <p className="page-subtitle">
            See civic problems reported by neighbours in your ward and tap &ldquo;Me too&rdquo;
            to help officials prioritize high-impact issues.
          </p>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-field">
          <label htmlFor="community-ward-select" className="form-label" style={{ fontSize: '0.85rem' }}>
            Bangalore ward
          </label>
          <select
            id="community-ward-select"
            className="inline-control"
            value={selectedWard}
            onChange={(e) => setSelectedWard(e.target.value)}
          >
            {WARDS.map((ward) => (
              <option key={ward} value={ward}>
                {ward}
              </option>
            ))}
          </select>
        </div>
      </div>

      <ErrorMessage message={error} onRetry={fetchCommunity} />

      {loading ? (
        <Loader label={`Loading issues in ${selectedWard}...`} />
      ) : complaints.length === 0 && !error ? (
        <EmptyState
          title={`No other citizen issues in ${selectedWard} yet`}
          description="You haven't missed anything—or start by filing a new complaint in this ward."
          actionLabel="Report an issue"
          actionTo="/citizen/new"
        />
      ) : (
        <ul className="ruled-list stagger-list">
          {complaints.map((item) => {
            const days = Math.max(
              0,
              Math.floor((Date.now() - new Date(item.createdAt).getTime()) / 86400000)
            );
            const isOverdue =
              item.status !== 'Resolved' && item.status !== 'Rejected' && days >= 7;

            return (
              <li key={item._id} className="ruled-row">
                <div className="ruled-row-main">
                  <div className="ruled-row-meta" style={{ marginBottom: '0.15rem' }}>
                    <span className="category-chip-left" style={{ fontWeight: 600, color: 'var(--color-ink)' }}>
                      <CategoryIcon category={item.category} />
                      <span>{item.category}</span>
                    </span>
                    <span>{item.ward}</span>
                    <span className="age-label">
                      {days === 0 ? 'Opened today' : `${days} days open`}
                    </span>
                  </div>
                  <h2 className="ruled-row-title">{item.title}</h2>
                </div>

                <div className="ruled-row-right">
                  {isOverdue && <span className="overdue-badge">Overdue</span>}
                  <StatusBadge status={item.status} />
                  <button
                    type="button"
                    className={`btn btn-sm btn-upvote ${item.hasUpvoted ? 'is-upvoted' : ''}`}
                    aria-pressed={item.hasUpvoted}
                    disabled={togglingId === item._id}
                    onClick={() => handleUpvote(item._id)}
                  >
                    Me too ({item.upvoteCount})
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
