import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getDashboardPath } from '../utils/constants';
import { evaluatePasswordStrength, PASSWORD_POLICY_MESSAGE } from '../utils/passwordPolicy';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter';
import ErrorMessage from '../components/ErrorMessage';
import SuccessCheckmark from '../components/SuccessCheckmark';

export default function ChangePassword() {
  const { user, updateSession } = useAuth();
  const { showToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.title = 'Change Password | NammaFix';
  }, []);

  const backPath = user ? getDashboardPath(user.role) : '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setDone(false);

    if (!currentPassword) {
      setError('Current password is required.');
      return;
    }
    if (!evaluatePasswordStrength(newPassword).isValid) {
      setError(PASSWORD_POLICY_MESSAGE);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (currentPassword === newPassword) {
      setError('New password must differ from your current password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      const { token, user: nextUser } = res.data.data;
      updateSession(token, nextUser);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setDone(true);
      showToast('Password updated and older tokens invalidated.', 'success');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to change password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-layout">
      <Link to={backPath} className="back-link">
        &larr; Back to Dashboard
      </Link>

      <div className="editorial-panel">
        <div className="auth-header">
          <p className="eyebrow">Account security</p>
          <h1>Change password</h1>
          <p>
            Updating your password automatically invalidates all previously issued session tokens.
          </p>
        </div>

        {done && (
          <div style={{ marginBottom: '1rem' }}>
            <SuccessCheckmark label="Password changed successfully. Your current session has been refreshed." />
          </div>
        )}

        <ErrorMessage message={error} />

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="current-password" className="form-label">
              Current password <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <div className="password-wrapper">
              <input
                id="current-password"
                type={showPasswords ? 'text' : 'password'}
                className="form-control"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setError('');
                }}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                aria-pressed={showPasswords}
                onClick={() => setShowPasswords((prev) => !prev)}
              >
                {showPasswords ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="new-password" className="form-label">
              New password <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id="new-password"
              type={showPasswords ? 'text' : 'password'}
              className="form-control"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setError('');
              }}
              autoComplete="new-password"
              required
            />
            <PasswordStrengthMeter password={newPassword} />
          </div>

          <div className="form-group">
            <label htmlFor="confirm-new-password" className="form-label">
              Confirm new password <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id="confirm-new-password"
              type={showPasswords ? 'text' : 'password'}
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
            {submitting ? 'Updating password...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
