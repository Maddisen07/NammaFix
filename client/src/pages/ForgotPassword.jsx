import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import ErrorMessage from '../components/ErrorMessage';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [serverError, setServerError] = useState('');
  const [sentMessage, setSentMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Forgot Password | NammaFix';
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFieldError('');
    setServerError('');

    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setFieldError('Email address is required.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
      setFieldError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: trimmed });
      setSentMessage(
        res.data?.message ||
          'If an account exists for this email, a password reset code has been sent.'
      );
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Unable to send password reset code right now.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-layout">
      <Link to="/" className="back-link">
        &larr; Back to Home
      </Link>

      <div className="editorial-panel">
        <div className="auth-header">
          <p className="eyebrow">Account recovery</p>
          <h1>Forgot your password?</h1>
          <p>
            Enter your registered email address and we will send a 6-digit password reset code.
          </p>
        </div>

        <ErrorMessage message={serverError} />

        {sentMessage ? (
          <div className="form-stack">
            <div className="success-banner" role="status">
              {sentMessage}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() =>
                navigate('/reset-password', {
                  state: { email: email.trim().toLowerCase() },
                })
              }
            >
              Enter 6-Digit Reset Code
            </button>
            <button
              type="button"
              className="btn btn-outline btn-block"
              onClick={() => setSentMessage('')}
            >
              Use another email address
            </button>
          </div>
        ) : (
          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="forgot-email" className="form-label">
                Registered email address <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="forgot-email"
                type="email"
                className="form-control"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldError('');
                  setServerError('');
                }}
                autoComplete="email"
                required
                aria-invalid={fieldError ? 'true' : 'false'}
              />
              {fieldError && <p className="field-error">Error: {fieldError}</p>}
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? 'Sending reset code...' : 'Send Reset Code'}
            </button>
          </form>
        )}

        <p className="auth-footer">
          Already have a code? <Link to="/reset-password">Reset password</Link>
        </p>
      </div>
    </div>
  );
}
