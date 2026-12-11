export default function CategoryIcon({ category }) {
  switch (category) {
    case 'Pothole':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 16h4l2 3h6l2-3h4" />
          <path d="M5 10l2-4h10l2 4" />
          <path d="M9 13h6" />
        </svg>
      );
    case 'Garbage':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 7h16" />
          <path d="M9 7V4h6v3" />
          <path d="M6 7l1 13h10l1-13" />
          <path d="M10 11v5M14 11v5" />
        </svg>
      );
    case 'Streetlight':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 21V7a3 3 0 0 1 3-3h3" />
          <path d="M15 7h5l-1.5 3h-2L15 7z" />
          <path d="M16 13v1M19 13l1 1M9 21h6" />
        </svg>
      );
    case 'Water':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3.5C12 3.5 6.5 10 6.5 14.5a5.5 5.5 0 0 0 11 0C17.5 10 12 3.5 12 3.5z" />
          <path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5" />
        </svg>
      );
    case 'Drainage':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="5" width="16" height="6" rx="1" />
          <path d="M8 5v6M12 5v6M16 5v6" />
          <path d="M5 15c2 0 2 2 4 2s2-2 4-2 2 2 4 2 2-2 2-2" />
          <path d="M5 19c2 0 2 2 4 2s2-2 4-2 2 2 4 2 2-2 2-2" />
        </svg>
      );
    case 'Other':
    default:
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 21V4" />
          <path d="M5 5h12l-2 4 2 4H5" />
        </svg>
      );
  }
}
