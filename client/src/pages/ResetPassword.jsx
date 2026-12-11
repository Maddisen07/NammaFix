import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { evaluatePasswordStrength, PASSWORD_POLICY_MESSAGE } from '../utils/passwordPolicy';
import OtpInput from '../components/OtpInput';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter';
import ErrorMessage from '../components/ErrorMessage';
import SuccessCheckmark from '../components/SuccessCheckmark';

export default function ResetPassword() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { resendOtp } = useAuth();

  const initialEmail = location.state?.email || searchParams.get('email') || '';

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(initialEmail ? 60 : 0);
  const [resending, setResending] = useState(false);
  const [resendInfo, setResendInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.title = 'Reset Password | NammaFix';
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResendInfo('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (otp.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    if (!evaluatePasswordStrength(newPassword).isValid) {
      setError(PASSWORD_POLICY_MESSAGE);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', {
        email: trimmedEmail,
        otp,
        newPassword,
      });
      setDone(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to reset password. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setResendInfo('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setError('Enter your registered email address first.');
      return;
    }

    setResending(true);
    try {
      const res = await resendOtp({ email: trimmedEmail, purpose: 'reset_password' });
      setCooldown(60);
      setOtp('');
      setResendInfo(res?.message || 'If an account matches this email, a reset code was sent.');
    } catch (err) {
      const retrySec = err.response?.data?.data?.retryAfterSeconds;
      if (typeof retrySec === 'number' && retrySec > 0) setCooldown(retrySec);
      setError(getApiErrorMessage(err, 'Unable to resend reset code right now.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-layout">
      <Link to="/forgot-password" className="back-link">
        &larr; Back to Forgot Password
      </Link>

      <div className="editorial-panel">
        <div className="auth-header">
          <p className="eyebrow">Account recovery</p>
          <h1>Set a new password</h1>
          <p>Enter your 6-digit reset code and choose a strong new password.</p>
        </div>

        {done ? (
          <div className="form-stack">
            <SuccessCheckmark label="Password reset successful. Previous sessions have been signed out." />
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
              <Link to="/login/citizen" className="btn btn-primary" style={{ flex: 1 }}>
                Citizen Sign In
              </Link>
              <Link to="/login/admin" className="btn btn-outline" style={{ flex: 1 }}>
                Staff Sign In
              </Link>
            </div>
          </div>
        ) : (
          <>
            <ErrorMessage message={error} />
            {resendInfo && (
              <div className="success-banner" role="status">
                {resendInfo}
              </div>
            )}

            <form className="form-stack" onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="reset-email" className="form-label">
                  Email address <span className="required-mark" aria-hidden="true">*</span>
                </label>
                <input
                  id="reset-email"
                  type="email"
                  className="form-control"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="form-group">
                <span className="form-label" style={{ textAlign: 'center', display: 'block' }}>
                  6-digit reset code <span className="required-mark" aria-hidden="true">*</span>
                </span>
                <OtpInput
                  value={otp}
                  onChange={(val) => {
                    setOtp(val);
                    setError('');
                  }}
                  disabled={submitting}
                  hasError={Boolean(error)}
                />
                <div className="otp-meta-row" style={{ justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={cooldown > 0 || resending}
                    onClick={handleResend}
                  >
                    {resending
                      ? 'Sending...'
                      : cooldown > 0
                        ? `Resend code (${cooldown}s)`
                        : 'Resend reset code'}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="reset-new-password" className="form-label">
                  New password <span className="required-mark" aria-hidden="true">*</span>
                </label>
                <div className="password-wrapper">
                  <input
                    id="reset-new-password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-control"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setError('');
                    }}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <PasswordStrengthMeter password={newPassword} />
              </div>

              <div className="form-group">
                <label htmlFor="reset-confirm-password" className="form-label">
                  Confirm new password <span className="required-mark" aria-hidden="true">*</span>
                </label>
                <input
                  id="reset-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError('');
                  }}
                  autoComplete="new-password"
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting ? 'Updating password...' : 'Reset Password'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
