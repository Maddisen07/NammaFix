import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { WARDS, getDashboardPath } from '../utils/constants';
import { evaluatePasswordStrength, PASSWORD_POLICY_MESSAGE } from '../utils/passwordPolicy';
import ErrorMessage from '../components/ErrorMessage';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter';

const validateRegisterField = (name, value) => {
  if (name === 'name') {
    if (!value.trim()) return 'Full name is required.';
    if (value.trim().length > 100) return 'Name cannot exceed 100 characters.';
  }
  if (name === 'email') {
    if (!value.trim()) return 'Email address is required.';
    if (!/^\S+@\S+\.\S+$/.test(value.trim())) {
      return 'Enter an email address in the format you@example.com.';
    }
  }
  if (name === 'ward') {
    if (!value) return 'Please select your ward.';
  }
  if (name === 'password') {
    if (!value) return 'Password is required.';
    if (!evaluatePasswordStrength(value).isValid) {
      return PASSWORD_POLICY_MESSAGE;
    }
  }
  return '';
};

export default function Register() {
  const { register, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState({
    name: '',
    email: '',
    ward: '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const wardRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => {
    document.title = 'Register | NammaFix';
  }, []);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getDashboardPath(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setServerError('');
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateRegisterField(name, value) }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    if (value || errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateRegisterField(name, value) }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const nextErrors = {
      name: validateRegisterField('name', values.name),
      email: validateRegisterField('email', values.email),
      ward: validateRegisterField('ward', values.ward),
      password: validateRegisterField('password', values.password),
    };
    setErrors(nextErrors);

    if (nextErrors.name) {
      nameRef.current?.focus();
      return;
    }
    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.ward) {
      wardRef.current?.focus();
      return;
    }
    if (nextErrors.password) {
      passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const normalizedEmail = values.email.trim().toLowerCase();
      await register({
        name: values.name.trim(),
        email: normalizedEmail,
        password: values.password,
        ward: values.ward,
      });
      navigate('/verify-email', {
        replace: true,
        state: { email: normalizedEmail },
      });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.friendlyMessage ||
        'Registration failed. Please try again.';
      setServerError(msg);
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
          <p className="eyebrow">Resident registration</p>
          <h1>Create Citizen Account</h1>
          <p>Register to file civic complaints and follow ward updates in Bangalore.</p>
        </div>

        <ErrorMessage message={serverError} />

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="register-name" className="form-label">
              Full name <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              ref={nameRef}
              id="register-name"
              name="name"
              type="text"
              className="form-control"
              value={values.name}
              onChange={handleChange}
              onBlur={handleBlur}
              autoComplete="name"
              required
              aria-invalid={errors.name ? 'true' : 'false'}
              aria-describedby={errors.name ? 'register-name-error' : undefined}
            />
            {errors.name && (
              <p id="register-name-error" className="field-error">
                Error: {errors.name}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="register-email" className="form-label">
              Email address <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <span id="register-email-hint" className="form-hint">
              Format: you@example.com
            </span>
            <input
              ref={emailRef}
              id="register-email"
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
              aria-describedby={
                errors.email ? 'register-email-hint register-email-error' : 'register-email-hint'
              }
            />
            {errors.email && (
              <p id="register-email-error" className="field-error">
                Error: {errors.email}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="register-ward" className="form-label">
              Bengaluru ward <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <select
              ref={wardRef}
              id="register-ward"
              name="ward"
              className="form-control"
              value={values.ward}
              onChange={handleChange}
              onBlur={handleBlur}
              required
              aria-required="true"
              aria-invalid={errors.ward ? 'true' : 'false'}
              aria-describedby={errors.ward ? 'register-ward-error' : undefined}
            >
              <option value="" disabled>
                Select your ward
              </option>
              {WARDS.map((ward) => (
                <option key={ward} value={ward}>
                  {ward}
                </option>
              ))}
            </select>
            {errors.ward && (
              <p id="register-ward-error" className="field-error">
                Error: {errors.ward}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="register-password" className="form-label">
              Password <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <span id="register-password-hint" className="form-hint">
              Minimum 8 characters with letters and numbers.
            </span>
            <div className="password-wrapper">
              <input
                ref={passwordRef}
                id="register-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="form-control"
                value={values.password}
                onChange={handleChange}
                onBlur={handleBlur}
                autoComplete="new-password"
                minLength={8}
                required
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={
                  errors.password
                    ? 'register-password-hint register-password-error'
                    : 'register-password-hint'
                }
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
              <p id="register-password-error" className="field-error">
                Error: {errors.password}
              </p>
            )}
            <PasswordStrengthMeter password={values.password} />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login/citizen">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
