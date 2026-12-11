import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDashboardPath } from '../utils/constants';
import ErrorMessage from '../components/ErrorMessage';

const validateLoginField = (name, value) => {
  if (name === 'email') {
    if (!value.trim()) return 'Email address is required.';
    if (!/^\S+@\S+\.\S+$/.test(value.trim())) {
      return 'Enter an email address in the format you@example.com.';
    }
  }
  if (name === 'password') {
    if (!value) return 'Password is required.';
  }
  return '';
};

const PORTAL_CONFIG = {
  citizen: {
    eyebrow: 'Citizen portal',
    heading: 'Citizen sign in',
    subtitle: 'Sign in to report civic issues and track your ward complaints.',
    title: 'Citizen Sign In | NammaFix',
    allowedRoles: ['citizen'],
    showRegister: true,
    demoAccounts: [
      {
        label: 'Citizen (Koramangala)',
        email: 'citizen1@nammafix.com',
        password: 'Citizen@123',
      },
    ],
  },
  admin: {
    eyebrow: 'Staff portal',
    heading: 'Staff sign in',
    subtitle: 'For municipal administrators and ward officials managing complaints.',
    title: 'Staff Sign In | NammaFix',
    allowedRoles: ['admin', 'official'],
    showRegister: false,
    demoAccounts: [
      {
        label: 'Admin',
        email: 'admin@nammafix.com',
        password: 'Admin@123',
      },
      {
        label: 'Ward Official (Koramangala)',
        email: 'official.koramangala@nammafix.com',
        password: 'Official@123',
      },
    ],
  },
};

export default function Login({ portal = 'citizen' }) {
  const config = PORTAL_CONFIG[portal] || PORTAL_CONFIG.citizen;
  const defaultDemo = config.demoAccounts[0];
  const { login, isAuthenticated, user, sessionExpired, clearSessionExpired } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState({
    email: defaultDemo.email,
    password: defaultDemo.password,
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => {
    document.title = config.title;
    const starter = (PORTAL_CONFIG[portal] || PORTAL_CONFIG.citizen).demoAccounts[0];
    setValues({ email: starter.email, password: starter.password });
    setServerError('');
    setErrors({});
    setUnverifiedEmail('');
  }, [config.title, portal]);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getDashboardPath(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setServerError('');
    if (sessionExpired) clearSessionExpired();
    if (errors[name]) {
      const nextErr = validateLoginField(name, value);
      setErrors((prev) => ({ ...prev, [name]: nextErr }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    if (value || errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateLoginField(name, value) }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    setUnverifiedEmail('');

    const nextErrors = {
      email: validateLoginField('email', values.email),
      password: validateLoginField('password', values.password),
    };
    setErrors(nextErrors);

    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.password) {
      passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(
        values.email.trim(),
        values.password,
        config.allowedRoles
      );
      navigate(getDashboardPath(loggedInUser.role), { replace: true });
    } catch (err) {
      const respCode = err.response?.data?.code || err.response?.data?.data?.code;
      if (respCode === 'EMAIL_NOT_VERIFIED') {
        const targetEmail = err.response?.data?.data?.email || values.email.trim().toLowerCase();
        setUnverifiedEmail(targetEmail);
        setServerError('');
      } else {
        const msg =
          err.isPortalMismatch
            ? err.message
            : err.response?.data?.message ||
              err.friendlyMessage ||
              'Unable to sign in. Please check your connection.';
        setServerError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-layout">
      <Link to="/" className="back-link">
        &larr; Back
      </Link>

      <div className="editorial-panel">
        <div className="auth-header">
          <p className="eyebrow">{config.eyebrow}</p>
          <h1>{config.heading}</h1>
          <p>{config.subtitle}</p>
        </div>

        {sessionExpired && (
          <div className="notice-banner" role="status">
            Your session has expired. Please sign in again to continue.
          </div>
        )}

        {unverifiedEmail && (
          <div
            className="notice-banner"
            role="alert"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            <span>
              Your email (<strong className="mono">{unverifiedEmail}</strong>) is not verified yet.
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                navigate('/verify-email', { state: { email: unverifiedEmail } })
              }
            >
              Verify email now
            </button>
          </div>
        )}

        <ErrorMessage message={serverError} />

        <div
          className="notice-banner"
          style={{
            marginBottom: '1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
          }}
        >
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-navy)' }}>
            Demo account pre-filled for quick login:
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {config.demoAccounts.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setValues({ email: acc.email, password: acc.password });
                  setErrors({});
                  setServerError('');
                  setUnverifiedEmail('');
                }}
              >
                {acc.label}: <span className="mono">{acc.email}</span>
              </button>
            ))}
          </div>
        </div>

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="login-email" className="form-label">
              Email address <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              ref={emailRef}
              id="login-email"
              name="email"
              type="email"
              className="form-control"
              value={values.email}
              onChange={handleChange}
              onBlur={handleBlur}
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck="false"
              required
              aria-invalid={errors.email ? 'true' : 'false'}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
            />
            {errors.email && (
              <p id="login-email-error" className="field-error">
                Error: {errors.email}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="login-password" className="form-label">
              Password <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <div className="password-wrapper">
              <input
                ref={passwordRef}
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="form-control"
                value={values.password}
                onChange={handleChange}
                onBlur={handleBlur}
                autoComplete="current-password"
                required
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
              />
              <button
                type="button"
                className="password-toggle"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {errors.password && (
              <p id="login-password-error" className="field-error">
                Error: {errors.password}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Link to="/forgot-password" style={{ fontSize: '0.86rem', fontWeight: 600 }}>
              Forgot password?
            </Link>
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {config.showRegister ? (
          <p className="auth-footer">
            New to NammaFix? <Link to="/register">Create a citizen account</Link>
          </p>
        ) : (
          <p className="auth-footer">
            Staff accounts are provisioned by a municipal administrator.
          </p>
        )}
      </div>
    </div>
  );
}
