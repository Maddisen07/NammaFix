import { Link, useLocation } from 'react-router-dom';

const buildCrumbs = (pathname) => {
  if (pathname === '/') return [];

  const crumbs = [{ label: 'Home', to: '/' }];

  if (pathname === '/login/citizen') {
    crumbs.push({ label: 'Citizen Sign In' });
  } else if (pathname === '/login/admin') {
    crumbs.push({ label: 'Staff Sign In' });
  } else if (pathname === '/register') {
    crumbs.push({ label: 'Citizen Registration' });
  } else if (pathname === '/verify-email') {
    crumbs.push({ label: 'Verify Email' });
  } else if (pathname === '/forgot-password') {
    crumbs.push({ label: 'Forgot Password' });
  } else if (pathname === '/reset-password') {
    crumbs.push({ label: 'Reset Password' });
  } else if (pathname === '/change-password') {
    crumbs.push({ label: 'Change Password' });
  } else if (pathname === '/citizen') {
    crumbs.push({ label: 'Citizen', to: '/citizen' });
    crumbs.push({ label: 'My Complaints' });
  } else if (pathname === '/citizen/new') {
    crumbs.push({ label: 'Citizen', to: '/citizen' });
    crumbs.push({ label: 'Report an Issue' });
  } else if (pathname === '/citizen/community') {
    crumbs.push({ label: 'Citizen', to: '/citizen' });
    crumbs.push({ label: 'Issues in Your Ward' });
  } else if (pathname.startsWith('/citizen/complaints/')) {
    crumbs.push({ label: 'Citizen', to: '/citizen' });
    crumbs.push({ label: 'Complaint Details' });
  } else if (pathname === '/official') {
    crumbs.push({ label: 'Official', to: '/official' });
    crumbs.push({ label: 'Ward Complaints' });
  } else if (pathname === '/admin') {
    crumbs.push({ label: 'Admin', to: '/admin' });
    crumbs.push({ label: 'Analytics & Dispatch' });
  } else if (pathname === '/admin/officials') {
    crumbs.push({ label: 'Admin', to: '/admin' });
    crumbs.push({ label: 'Manage Officials' });
  } else if (pathname === '/admin/audit-logs') {
    crumbs.push({ label: 'Admin', to: '/admin' });
    crumbs.push({ label: 'Audit Logs' });
  } else if (pathname.startsWith('/complaints/')) {
    crumbs.push({ label: 'Complaint Details' });
  } else if (pathname === '/privacy-policy') {
    crumbs.push({ label: 'Privacy Policy' });
  } else if (pathname === '/terms') {
    crumbs.push({ label: 'Terms of Use' });
  } else if (pathname === '/accessibility') {
    crumbs.push({ label: 'Accessibility Statement' });
  } else if (pathname === '/contact') {
    crumbs.push({ label: 'Contact & Help' });
  } else {
    crumbs.push({ label: 'Page Not Found' });
  }

  return crumbs;
};

export default function Breadcrumbs() {
  const { pathname } = useLocation();
  const crumbs = buildCrumbs(pathname);

  if (crumbs.length === 0) return null;

  return (
    <nav className="breadcrumb-nav no-print" aria-label="Breadcrumb">
      <ol className="breadcrumb-list">
        {crumbs.map((crumb, idx) => {
          const isLast = idx === crumbs.length - 1;
          return (
            <li key={`${crumb.label}-${idx}`} className="breadcrumb-item">
              {!isLast && crumb.to ? (
                <Link to={crumb.to}>{crumb.label}</Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined}>{crumb.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
