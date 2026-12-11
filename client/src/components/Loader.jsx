export default function Loader({
  label = 'Loading...',
  fullPage = false,
  variant = 'skeleton',
}) {
  return (
    <div
      className={fullPage ? 'loader-full' : 'skeleton-stack'}
      role="status"
      aria-live="polite"
    >
      {variant === 'skeleton' && !fullPage ? (
        <>
          <div className="skeleton-row">
            <div className="skeleton-line" style={{ width: '22%' }} />
            <div className="skeleton-line" style={{ width: '74%' }} />
            <div className="skeleton-line" style={{ width: '48%' }} />
          </div>
          <div className="skeleton-row">
            <div className="skeleton-line" style={{ width: '18%' }} />
            <div className="skeleton-line" style={{ width: '66%' }} />
            <div className="skeleton-line" style={{ width: '40%' }} />
          </div>
          <div className="skeleton-row">
            <div className="skeleton-line" style={{ width: '25%' }} />
            <div className="skeleton-line" style={{ width: '58%' }} />
          </div>
        </>
      ) : (
        <div className="skeleton-line" style={{ width: '240px', maxWidth: '100%' }} />
      )}
      <p className="loader-text">{label}</p>
    </div>
  );
}
