import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDashboardPath } from '../utils/constants';

export default function NotFound() {
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    document.title = 'Page Not Found | NammaFix';
  }, []);

  const target = isAuthenticated && user ? getDashboardPath(user.role) : '/';

  return (
    <div className="editorial-panel" style={{ maxWidth: '580px' }}>
      <p className="eyebrow mono">HTTP 404</p>
      <h1 className="page-title">Page not found</h1>
      <p className="page-subtitle" style={{ marginBottom: '1.25rem' }}>
        The page you are looking for does not exist or has been moved.
      </p>
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <Link to={target} className="btn btn-primary">
          {isAuthenticated ? 'Go to my dashboard' : 'Go to home page'}
        </Link>
        {!isAuthenticated && (
          <Link to="/login/citizen" className="btn btn-outline">
            Citizen sign in
          </Link>
        )}
      </div>
    </div>
  );
}
