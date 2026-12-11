import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { getDashboardPath } from '../utils/constants';
import NammaFixLogo from './NammaFixLogo';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const {
    textSize,
    setTextSize,
    highContrast,
    toggleHighContrast,
    lang,
    toggleLang,
    t,
  } = useAccessibility();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/');
  };

  const closeMenu = () => setMenuOpen(false);
  const homePath = isAuthenticated ? getDashboardPath(user.role) : '/';

  const isAdminOverview =
    location.pathname === '/admin' && location.hash !== '#complaints';
  const isAdminComplaints =
    location.pathname === '/admin' && location.hash === '#complaints';

  return (
    <header className="site-header">
      <div className="utility-bar" role="region" aria-label="Accessibility and display controls">
        <div className="container utility-inner">
          <a href="#main-content" className="utility-skip">
            {t('skipToMain')}
          </a>

          <div className="utility-controls">
            <div className="utility-size-group" role="group" aria-label="Text size">
              <button
                type="button"
                className={`utility-btn ${textSize === 'sm' ? 'is-active' : ''}`}
                aria-pressed={textSize === 'sm'}
                aria-label="Decrease text size"
                onClick={() => setTextSize('sm')}
              >
                A-
              </button>
              <button
                type="button"
                className={`utility-btn ${textSize === 'md' ? 'is-active' : ''}`}
                aria-pressed={textSize === 'md'}
                aria-label="Default text size"
                onClick={() => setTextSize('md')}
              >
                A
              </button>
              <button
                type="button"
                className={`utility-btn ${textSize === 'lg' ? 'is-active' : ''}`}
                aria-pressed={textSize === 'lg'}
                aria-label="Increase text size"
                onClick={() => setTextSize('lg')}
              >
                A+
              </button>
            </div>

            <button
              type="button"
              className={`utility-btn ${highContrast ? 'is-active' : ''}`}
              aria-pressed={highContrast}
              onClick={toggleHighContrast}
            >
              {highContrast ? t('standardContrast') : t('highContrast')}
            </button>

            <button
              type="button"
              className="utility-btn"
              onClick={toggleLang}
              aria-label={lang === 'en' ? 'Switch language to Kannada' : 'Switch language to English'}
            >
              {lang === 'en' ? 'EN / ಕನ್ನಡ' : 'ಕನ್ನಡ / EN'}
            </button>

            {!isAuthenticated && (
              <Link to="/login/citizen" className="utility-signin">
                {t('signIn')}
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="tricolour-stripe" aria-hidden="true">
        <span className="stripe-saffron" />
        <span className="stripe-white" />
        <span className="stripe-green" />
      </div>

      <div className="container navbar-inner">
        <Link to={homePath} className="brand-link" onClick={closeMenu}>
          <NammaFixLogo />
          <span className="brand-text-wrap">
            <span className="brand-wordmark">NammaFix</span>
            <span className="brand-sub">{t('tagline')}</span>
          </span>
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span>{menuOpen ? 'Close' : 'Menu'}</span>
        </button>

        <nav
          id="primary-navigation"
          aria-label="Primary"
          className={`primary-nav ${menuOpen ? 'is-open' : ''}`}
        >
          {isAuthenticated ? (
            <>
              <div className="nav-links-list">
                {user.role === 'citizen' && (
                  <>
                    <NavLink to="/citizen" end className="nav-link" onClick={closeMenu}>
                      {t('navMyComplaints')}
                    </NavLink>
                    <NavLink to="/citizen/community" className="nav-link" onClick={closeMenu}>
                      {t('navWardIssues')}
                    </NavLink>
                    <NavLink to="/citizen/new" className="nav-link" onClick={closeMenu}>
                      {t('navReportIssue')}
                    </NavLink>
                  </>
                )}

                {user.role === 'official' && (
                  <NavLink to="/official" end className="nav-link" onClick={closeMenu}>
                    {t('navWardComplaints')}
                  </NavLink>
                )}

                {user.role === 'admin' && (
                  <>
                    <Link
                      to="/admin"
                      className={`nav-link ${isAdminOverview ? 'active' : ''}`}
                      onClick={() => {
                        closeMenu();
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      {t('navOverview')}
                    </Link>
                    <Link
                      to="/admin#complaints"
                      className={`nav-link ${isAdminComplaints ? 'active' : ''}`}
                      onClick={closeMenu}
                    >
                      {t('navComplaints')}
                    </Link>
                    <NavLink to="/admin/officials" className="nav-link" onClick={closeMenu}>
                      {t('navManageOfficials')}
                    </NavLink>
                    <NavLink to="/admin/audit-logs" className="nav-link" onClick={closeMenu}>
                      Audit logs
                    </NavLink>
                  </>
                )}
              </div>

              <div className="nav-user-group">
                <span className="nav-user-meta">
                  <span className="nav-user-name">{user.name}</span>
                  <span className="nav-role-tag">{user.role}</span>
                </span>
                <NavLink to="/change-password" className="nav-link" onClick={closeMenu}>
                  Password
                </NavLink>
                <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
                  {t('logout')}
                </button>
              </div>
            </>
          ) : (
            <div className="nav-links-list">
              <NavLink to="/" end className="nav-link" onClick={closeMenu}>
                {t('navHome')}
              </NavLink>
              <NavLink to="/login/citizen" className="nav-link" onClick={closeMenu}>
                {t('navCitizenSignIn')}
              </NavLink>
              <NavLink to="/login/admin" className="nav-link" onClick={closeMenu}>
                {t('navStaffSignIn')}
              </NavLink>
              <NavLink to="/contact" className="nav-link" onClick={closeMenu}>
                Contact
              </NavLink>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
