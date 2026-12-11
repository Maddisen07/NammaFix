const STATUS_CLASS_MAP = {
  Pending: 'status-pending',
  Assigned: 'status-assigned',
  'In Progress': 'status-in-progress',
  Resolved: 'status-resolved',
  Rejected: 'status-rejected',
};

export default function StatusBadge({ status }) {
  const modifier = STATUS_CLASS_MAP[status] || 'status-pending';
  return (
    <span className={`status-badge ${modifier}`}>
      <span className="status-marker" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
