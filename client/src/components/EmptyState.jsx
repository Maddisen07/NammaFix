import { Link } from 'react-router-dom';

export default function EmptyState({
  title = 'No records in this view',
  description = 'There are no complaints matching this filter.',
  actionLabel,
  actionTo,
}) {
  return (
    <div className="empty-state">
      <h2 className="empty-title">{title}</h2>
      <p className="empty-desc">{description}</p>
      {actionLabel && actionTo && (
        <Link to={actionTo} className="btn btn-primary">
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
