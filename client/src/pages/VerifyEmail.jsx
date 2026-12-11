import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../api/axios';
import OtpInput from '../components/OtpInput';
import ErrorMessage from '../components/ErrorMessage';
import SuccessCheckmark from '../components/SuccessCheckmark';

const EXPIRY_SECONDS = 10 * 60;
const COOLDOWN_SECONDS = 60;

const formatCountdown = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export default function VerifyEmail() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { verifyEmail, resendOtp } = useAuth();
  const { showToast } = useToast();

  const initialEmail = location.state?.email || searchParams.get('email') || '';

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [expiresIn, setExpiresIn] = useState(EXPIRY_SECONDS);
  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS);
  const [error, setError] = useState('');
  const [resendMessage, setResendMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);

  useEffect(() => {
    document.title = 'Verify Your Email | NammaFix';
  }, []);

  useEffect(() => {
    if (verifiedSuccess) return undefined;
    const timer = setInterval(() => {
      setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [verifiedSuccess]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setResendMessage('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setError('Please enter a valid registered email address.');
      return;
    }

    if (otp.length !== 6) {
      setError('Please enter the complete 6-digit verification code.');
      return;
    }

    setSubmitting(true);
    try {
      await verifyEmail({ email: trimmedEmail, otp });
      setVerifiedSuccess(true);
      showToast('Email verified. Signing you in...', 'success');
      setTimeout(() => {
        navigate('/citizen', { replace: true });
      }, 950);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Verification failed. Please check your code.');
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setResendMessage('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setError('Enter your registered email address before resending a code.');
      return;
    }

    setResending(true);
    try {
      const res = await resendOtp({ email: trimmedEmail, purpose: 'verify_email' });
      setCooldown(COOLDOWN_SECONDS);
      setExpiresIn(EXPIRY_SECONDS);
      setOtp('');
      setResendMessage(res?.message || 'A new verification code has been issued.');
      showToast('Verification code sent.', 'info');
    } catch (err) {
      const retrySec = err.response?.data?.data?.retryAfterSeconds;
      if (typeof retrySec === 'number' && retrySec > 0) {
        setCooldown(retrySec);
      }
      setError(getApiErrorMessage(err, 'Unable to resend verification code right now.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-layout">
      <Link to="/login/citizen" className="back-link">
        &larr; Back to Citizen sign in
      </Link>

      <div className="editorial-panel">
        <div className="auth-header">
          <p className="eyebrow">Account verification</p>
          <h1>Verify your email</h1>
          <p>
            Enter the 6-digit one-time code sent to your email address to activate your citizen
            account.
          </p>
        </div>

        {verifiedSuccess ? (
          <div style={{ padding: '1rem 0' }}>
            <SuccessCheckmark label="Email verified! Redirecting to your citizen dashboard..." />
          </div>
        ) : (
          <>
            <ErrorMessage message={error} />

            {resendMessage && (
              <div className="success-banner" role="status">
                {resendMessage}
              </div>
            )}

            <form className="form-stack" onSubmit={handleVerify} noValidate>
              <div className="form-group">
                <label htmlFor="verify-email-input" className="form-label">
                  Email address <span className="required-mark" aria-hidden="true">*</span>
                </label>
                <input
                  id="verify-email-input"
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
                  6-digit verification code{' '}
                  <span className="required-mark" aria-hidden="true">
                    *
                  </span>
                </span>
                <OtpInput
                  value={otp}
                  onChange={(nextVal) => {
                    setOtp(nextVal);
                    setError('');
                  }}
                  disabled={submitting}
                  hasError={Boolean(error)}
                />
                <div className="otp-meta-row">
                  <span className="mono">
                    {expiresIn > 0
                      ? `Expires in ${formatCountdown(expiresIn)}`
                      : 'Code expired — please request a new code'}
                  </span>
                  <span>Maximum 5 attempts</span>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-block"
                disabled={submitting || otp.length !== 6}
              >
                {submitting ? 'Verifying code...' : 'Verify & Continue'}
              </button>
            </form>

            <div
              style={{
                marginTop: '1.1rem',
                paddingTop: '1rem',
                borderTop: '1px solid var(--color-border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: '0.86rem', color: 'var(--color-muted)' }}>
                Didn&apos;t receive a code?
              </span>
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
                    : 'Resend code'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
