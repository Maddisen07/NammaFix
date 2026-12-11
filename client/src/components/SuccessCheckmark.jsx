export default function SuccessCheckmark({ label = 'Action completed' }) {
  return (
    <span className="success-check-wrap" role="img" aria-label={label}>
      <svg
        viewBox="0 0 28 28"
        width="26"
        height="26"
        fill="none"
        className="success-check-svg"
        aria-hidden="true"
      >
        <circle
          cx="14"
          cy="14"
          r="12"
          stroke="currentColor"
          strokeWidth="2"
          className="success-check-circle"
        />
        <path
          d="M8.5 14.5l3.5 3.5 7.5-8"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="success-check-path"
        />
      </svg>
    </span>
  );
}
