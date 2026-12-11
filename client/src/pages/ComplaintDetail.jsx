import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ALLOWED_STATUS_TRANSITIONS, getDashboardPath } from '../utils/constants';
import StatusBadge from '../components/StatusBadge';
import Loader from '../components/Loader';
import ErrorMessage from '../components/ErrorMessage';
import SuccessCheckmark from '../components/SuccessCheckmark';

const PROGRESS_STEPS = [
  { key: 'Pending', label: 'Submitted' },
  { key: 'Assigned', label: 'Assigned' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Resolved', label: 'Resolved' },
];

export default function ComplaintDetail() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imgError, setImgError] = useState(false);

  const [nextStatus, setNextStatus] = useState('');
  const [remark, setRemark] = useState('');
  const [statusError, setStatusError] = useState('');
  const [statusSuccess, setStatusSuccess] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState(false);

  const [rating, setRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackError, setFeedbackError] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const fetchComplaint = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/complaints/${id}`);
      const loaded = res.data?.data?.complaint || null;
      setComplaint(loaded);
      setImgError(false);

      if (loaded) {
        const allowed = ALLOWED_STATUS_TRANSITIONS[loaded.status] || [];
        setNextStatus(allowed[0] || '');
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.friendlyMessage ||
          'Unable to load complaint details.'
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchComplaint();
  }, [fetchComplaint]);

  useEffect(() => {
    document.title = complaint ? `${complaint.title} | NammaFix` : 'Complaint Details | NammaFix';
  }, [complaint]);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setStatusError('');
    setStatusSuccess('');

    if (!nextStatus) {
      setStatusError('Please select a target status.');
      return;
    }

    const trimmedRemark = remark.trim();
    if ((nextStatus === 'Resolved' || nextStatus === 'Rejected') && !trimmedRemark) {
      setStatusError(`A remark is required when marking a complaint as ${nextStatus}.`);
      return;
    }

    setSubmittingStatus(true);
    try {
      const res = await api.patch(`/complaints/${id}/status`, {
        status: nextStatus,
        remark: trimmedRemark,
      });
      const updated = res.data?.data?.complaint;
      if (updated) {
        setComplaint(updated);
        const allowed = ALLOWED_STATUS_TRANSITIONS[updated.status] || [];
        setNextStatus(allowed[0] || '');
      } else {
        await fetchComplaint();
      }
      setRemark('');
      setStatusSuccess(`Complaint status updated to ${nextStatus}.`);
      showToast(`Status updated to ${nextStatus}.`, 'success');
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.friendlyMessage ||
        'Unable to update complaint status.';
      setStatusError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setFeedbackError('');

    if (rating < 1 || rating > 5) {
      setFeedbackError('Please choose a rating from 1 to 5.');
      return;
    }

    setSubmittingFeedback(true);
    try {
      const res = await api.patch(`/complaints/${id}/feedback`, {
        rating,
        feedback: feedbackText.trim(),
      });
      const updated = res.data?.data?.complaint;
      if (updated) setComplaint(updated);
      showToast('Thank you for rating the resolution.', 'success');
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.friendlyMessage ||
        'Unable to submit resolution feedback.';
      setFeedbackError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const backPath = user ? getDashboardPath(user.role) : '/';

  const daysOpen = complaint
    ? Math.max(0, Math.floor((Date.now() - new Date(complaint.createdAt).getTime()) / 86400000))
    : 0;
  const isOverdue =
    complaint &&
    complaint.status !== 'Resolved' &&
    complaint.status !== 'Rejected' &&
    daysOpen >= 7;
  const shortId = complaint?._id ? complaint._id.slice(-6).toUpperCase() : '';
  const canUpdateStatus = user?.role === 'official' || user?.role === 'admin';
  const allowedTransitions = complaint
    ? ALLOWED_STATUS_TRANSITIONS[complaint.status] || []
    : [];

  const currentUserId = user?.id || user?._id;
  const isOwner =
    Boolean(currentUserId && complaint?.createdBy?._id) &&
    complaint.createdBy._id.toString() === currentUserId.toString();

  const currentStepIndex = PROGRESS_STEPS.findIndex((s) => s.key === complaint?.status);
  const latestRejectedEntry =
    complaint?.status === 'Rejected'
      ? [...(complaint.history || [])].reverse().find((h) => h.status === 'Rejected')
      : null;

  return (
    <div>
      <div
        className="no-print"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
          marginBottom: '1rem',
        }}
      >
        <Link to={backPath} className="back-link" style={{ marginBottom: 0 }}>
          &larr; Back to Dashboard
        </Link>
        {complaint && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => window.print()}
          >
            Print / save as PDF
          </button>
        )}
      </div>

      {loading && <Loader label="Loading complaint details..." />}

      {!loading && error && <ErrorMessage message={error} onRetry={fetchComplaint} />}

      {!loading && !error && complaint && (
        <>
          {location.state?.justSubmitted && (
            <SuccessCheckmark label="Complaint submitted and recorded in your ward ledger" />
          )}
          <div className="detail-layout">
          <div>
            <section aria-labelledby="complaint-heading">
              <div className="detail-header">
                <div>
                  <p className="eyebrow mono">Reference NF-{shortId}</p>
                  <h1 id="complaint-heading" className="page-title">
                    {complaint.title}
                  </h1>
                  <p className="page-subtitle mono" style={{ fontSize: '0.82rem', margin: '0.35rem 0 0' }}>
                    Filed{' '}
                    {new Date(complaint.createdAt).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    • {daysOpen === 0 ? 'Opened today' : `${daysOpen} days open`}
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {isOverdue && <span className="overdue-badge">Overdue</span>}
                  <StatusBadge status={complaint.status} />
                </div>
              </div>

              <p className="detail-description">{complaint.description}</p>

              {/* Progress Stepper or Distinct Rejected State */}
              {complaint.status === 'Rejected' ? (
                <div className="rejected-banner" role="region" aria-label="Complaint rejected">
                  <p className="eyebrow" style={{ color: 'var(--status-rejected-fg)' }}>
                    Closed — Rejected
                  </p>
                  <p style={{ margin: 0, fontWeight: 600 }}>
                    {latestRejectedEntry?.remark || 'This complaint was closed as Rejected.'}
                  </p>
                </div>
              ) : (
                <div className="stepper-box" aria-label="Complaint progress">
                  <p className="eyebrow" style={{ marginBottom: 0 }}>
                    Resolution progress
                  </p>
                  <div className="stepper-track" aria-hidden="true">
                    <div
                      className="stepper-track-fill"
                      style={{
                        width: `${
                          complaint.status === 'Resolved'
                            ? 100
                            : Math.max(0, currentStepIndex) * (100 / (PROGRESS_STEPS.length - 1))
                        }%`,
                      }}
                    />
                  </div>
                  <ol className="stepper-list">
                    {PROGRESS_STEPS.map((step, idx) => {
                      const isCurrent = step.key === complaint.status;
                      const isDone = currentStepIndex > idx || complaint.status === 'Resolved';
                      return (
                        <li
                          key={step.key}
                          aria-current={isCurrent ? 'step' : undefined}
                          className={`stepper-step ${isCurrent ? 'is-current' : isDone ? 'is-done' : ''}`}
                        >
                          <span className="stepper-step-num">Step 0{idx + 1}</span>
                          <span>{step.label}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {complaint.imageUrl && !imgError ? (
                <div className="detail-photo">
                  <img
                    src={complaint.imageUrl}
                    alt={`Evidence for ${complaint.title}`}
                    onError={() => setImgError(true)}
                  />
                </div>
              ) : (
                <div
                  className="photo-placeholder"
                  aria-label={`No photo attached, category ${complaint.category}`}
                >
                  <span className="photo-placeholder-cat">{complaint.category}</span>
                  <span className="photo-placeholder-note">
                    No photo attached to this complaint
                  </span>
                </div>
              )}
            </section>

            {/* Citizen Owner Resolution Feedback (when Resolved) */}
            {user?.role === 'citizen' && isOwner && complaint.status === 'Resolved' && (
              <section className="timeline-section no-print" aria-labelledby="feedback-heading">
                <p className="eyebrow">Resident verification</p>
                <h2 id="feedback-heading" className="section-heading" style={{ marginBottom: '0.75rem' }}>
                  Rate This Resolution
                </h2>

                {complaint.rating != null ? (
                  <div className="editorial-panel">
                    <p style={{ margin: 0, fontWeight: 700 }}>
                      Your rating: <span className="mono">{complaint.rating} / 5</span>
                    </p>
                    {complaint.feedback && (
                      <p style={{ margin: '0.4rem 0 0', color: 'var(--color-muted)' }}>
                        &ldquo;{complaint.feedback}&rdquo;
                      </p>
                    )}
                  </div>
                ) : (
                  <form className="editorial-panel form-stack" onSubmit={handleFeedbackSubmit} noValidate>
                    <ErrorMessage message={feedbackError} />

                    <div className="form-group">
                      <span id="rating-label" className="form-label">
                        Satisfaction rating (1 = Poor, 5 = Excellent){' '}
                        <span className="required-mark" aria-hidden="true">*</span>
                      </span>
                      <div className="rating-row" role="radiogroup" aria-labelledby="rating-label">
                        {[1, 2, 3, 4, 5].map((num) => (
                          <button
                            key={num}
                            type="button"
                            role="radio"
                            aria-checked={rating === num}
                            className={`rating-btn ${rating === num ? 'is-selected' : ''}`}
                            onClick={() => {
                              setRating(num);
                              setFeedbackError('');
                            }}
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="feedback-comment" className="form-label">
                        Optional comment
                      </label>
                      <textarea
                        id="feedback-comment"
                        className="form-control"
                        value={feedbackText}
                        maxLength={500}
                        placeholder="Share whether the repair resolved the problem on site."
                        onChange={(e) => setFeedbackText(e.target.value)}
                      />
                    </div>

                    <div>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={submittingFeedback}
                      >
                        {submittingFeedback ? 'Submitting...' : 'Submit feedback'}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {canUpdateStatus && (
              <section className="timeline-section no-print" aria-labelledby="update-status-heading">
                <p className="eyebrow">Official action</p>
                <h2 id="update-status-heading" className="section-heading" style={{ marginBottom: '0.75rem' }}>
                  Update Complaint Status
                </h2>

                {statusSuccess && (
                  <div className="success-banner" role="status">
                    {statusSuccess}
                  </div>
                )}
                <ErrorMessage message={statusError} />

                {allowedTransitions.length === 0 ? (
                  <div className="notice-banner" role="note">
                    This complaint is <strong>{complaint.status}</strong> and cannot transition to
                    another status.
                  </div>
                ) : (
                  <form className="editorial-panel form-stack" onSubmit={handleStatusUpdate} noValidate>
                    <div className="form-group">
                      <label htmlFor="detail-next-status" className="form-label">
                        New status <span className="required-mark" aria-hidden="true">*</span>
                      </label>
                      <select
                        id="detail-next-status"
                        className="form-control"
                        value={nextStatus}
                        onChange={(e) => {
                          setNextStatus(e.target.value);
                          setStatusError('');
                        }}
                      >
                        {allowedTransitions.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="detail-status-remark" className="form-label">
                        Remark{' '}
                        {(nextStatus === 'Resolved' || nextStatus === 'Rejected') && (
                          <span className="required-mark" aria-hidden="true">*</span>
                        )}
                      </label>
                      <span id="detail-remark-hint" className="form-hint">
                        {nextStatus === 'Resolved' || nextStatus === 'Rejected'
                          ? `Required when marking a complaint as ${nextStatus}.`
                          : 'Optional note describing the action taken.'}
                      </span>
                      <textarea
                        id="detail-status-remark"
                        className="form-control"
                        value={remark}
                        onChange={(e) => {
                          setRemark(e.target.value);
                          setStatusError('');
                        }}
                        maxLength={500}
                        aria-describedby="detail-remark-hint"
                      />
                    </div>

                    <div>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={submittingStatus}
                      >
                        {submittingStatus ? 'Updating...' : 'Save status update'}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            <section className="timeline-section" aria-labelledby="history-heading">
              <p className="eyebrow">Audit log</p>
              <h2 id="history-heading" className="section-heading">
                Status History
              </h2>

              {complaint.history?.length ? (
                <ol className="timeline">
                  {complaint.history.map((entry, idx) => (
                    <li key={`${entry.at}-${idx}`} className="timeline-item">
                      <span className="timeline-marker" aria-hidden="true" />
                      <div className="timeline-head">
                        <StatusBadge status={entry.status} />
                        <span className="timeline-date">
                          {new Date(entry.at).toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                      </div>
                      {entry.remark && <p className="timeline-remark">{entry.remark}</p>}
                      <p className="timeline-actor">
                        Updated by {entry.updatedBy?.name || 'System'}
                        {entry.updatedBy?.role ? ` (${entry.updatedBy.role})` : ''}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="page-subtitle">No status updates recorded yet.</p>
              )}
            </section>
          </div>

          <aside className="metadata-aside" aria-labelledby="metadata-heading">
            <p className="eyebrow">Ledger record</p>
            <h2 id="metadata-heading" className="section-heading">
              Complaint Details
            </h2>

            <dl className="detail-facts">
              <div className="fact-item">
                <dt>Ward</dt>
                <dd>{complaint.ward}</dd>
              </div>
              <div className="fact-item">
                <dt>Category</dt>
                <dd>{complaint.category}</dd>
              </div>
              <div className="fact-item">
                <dt>Priority</dt>
                <dd>{complaint.priority}</dd>
              </div>
              <div className="fact-item">
                <dt>Address / Landmark</dt>
                <dd>{complaint.address}</dd>
              </div>
              {complaint.location?.lat != null && complaint.location?.lng != null && (
                <div className="fact-item">
                  <dt>GPS Coordinates</dt>
                  <dd className="mono">
                    {complaint.location.lat}, {complaint.location.lng}
                  </dd>
                </div>
              )}
              <div className="fact-item">
                <dt>Reported By</dt>
                <dd>{complaint.createdBy?.name || 'Citizen'}</dd>
              </div>
              <div className="fact-item">
                <dt>Assigned Official</dt>
                <dd>
                  {complaint.assignedTo
                    ? `${complaint.assignedTo.name}${
                        complaint.assignedTo.department
                          ? ` (${complaint.assignedTo.department})`
                          : ''
                      }`
                    : 'Not yet assigned'}
                </dd>
              </div>
              <div className="fact-item">
                <dt>Community Upvotes</dt>
                <dd className="mono">{complaint.upvoteCount || 0} Me too</dd>
              </div>
              {complaint.rating != null && (
                <div className="fact-item">
                  <dt>Resolution Rating</dt>
                  <dd className="mono">{complaint.rating} / 5</dd>
                </div>
              )}
            </dl>
          </aside>
        </div>
        </>
      )}
    </div>
  );
}
