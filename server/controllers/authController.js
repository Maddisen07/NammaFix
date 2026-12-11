const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { sendResponse } = require('../utils/apiResponse');
const { issueOtp, verifyOtpCode } = require('../utils/otpService');
const {
  sendOtpEmail,
  sendWelcomeEmail,
  sendPasswordResetSuccessEmail,
} = require('../utils/mailer');
const { logAudit } = require('../utils/auditLogger');

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

const signToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1d',
  });
};

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  ward: user.ward,
  department: user.department,
  isEmailVerified: Boolean(user.isEmailVerified),
  isActive: user.isActive !== false,
  lastLoginAt: user.lastLoginAt || null,
  createdAt: user.createdAt,
});

const assertValid = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));
    sendResponse(res, 400, false, formatted[0].message, formatted);
    return false;
  }
  return true;
};

/**
 * POST /api/auth/register
 * Forces role 'citizen', marks unverified, sends 6-digit OTP email, returns no JWT.
 */
const register = asyncHandler(async (req, res) => {
  if (!assertValid(req, res)) return;

  const { name, email, password, ward } = req.body;

  const existingUser = await User.findOne({ email }).lean();
  if (existingUser) {
    return sendResponse(res, 409, false, 'An account with this email already exists');
  }

  const user = await User.create({
    name,
    email,
    password,
    role: 'citizen', // Forced to citizen; ignore req.body.role
    ward: ward || '',
    isEmailVerified: false,
    isActive: true,
  });

  try {
    const { code } = await issueOtp({ user, purpose: 'verify_email' });
    await sendOtpEmail({ to: user.email, name: user.name, otp: code, purpose: 'verify_email' });
  } catch (mailError) {
    await User.deleteOne({ _id: user._id });
    throw mailError;
  }

  await logAudit({
    req,
    actor: user._id,
    actorEmail: user.email,
    action: 'USER_REGISTERED',
    target: `User:${user._id}`,
  });

  return sendResponse(
    res,
    201,
    true,
    'Registration successful. Please verify your email using the 6-digit code sent to your inbox.',
    { email: user.email }
  );
});

/**
 * POST /api/auth/verify-email
 * Verifies 6-digit OTP, marks user verified, sends welcome email, returns JWT + user.
 */
const verifyEmail = asyncHandler(async (req, res) => {
  if (!assertValid(req, res)) return;

  const { email, otp } = req.body;
  const user = await User.findOne({ email });

  if (!user) {
    throw new AppError('Invalid email or verification code.', 400, 'OTP_NOT_FOUND');
  }

  if (user.isActive === false) {
    throw new AppError('Your account has been deactivated.', 403, 'ACCOUNT_INACTIVE');
  }

  if (user.isEmailVerified) {
    throw new AppError('Email is already verified. Please sign in.', 400, 'ALREADY_VERIFIED');
  }

  await verifyOtpCode({ email: user.email, purpose: 'verify_email', code: otp });

  user.isEmailVerified = true;
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  sendWelcomeEmail({ to: user.email, name: user.name }).catch((err) => {
    if (process.env.NODE_ENV !== 'test') {
      console.error(`Welcome email failed: ${err.message}`);
    }
  });

  await logAudit({
    req,
    actor: user._id,
    actorEmail: user.email,
    action: 'EMAIL_VERIFIED',
    target: `User:${user._id}`,
  });

  const token = signToken(user);

  return sendResponse(res, 200, true, 'Email verified successfully. Welcome to NammaFix.', {
    token,
    user: formatUser(user),
  });
});

/**
 * POST /api/auth/resend-otp
 * Resends OTP respecting 60s cooldown & 5/hr cap; uses generic reply to avoid user enumeration.
 */
const resendOtp = asyncHandler(async (req, res) => {
  if (!assertValid(req, res)) return;

  const { email } = req.body;
  const purpose = req.body.purpose === 'reset_password' ? 'reset_password' : 'verify_email';
  const genericMessage =
    'If an eligible account exists for this email, a verification code has been sent.';

  const user = await User.findOne({ email });
  if (!user || user.isActive === false) {
    return sendResponse(res, 200, true, genericMessage);
  }

  if (purpose === 'verify_email' && user.isEmailVerified) {
    return sendResponse(res, 200, true, genericMessage);
  }

  const { code } = await issueOtp({ user, purpose });
  await sendOtpEmail({ to: user.email, name: user.name, otp: code, purpose });

  await logAudit({
    req,
    actor: user._id,
    actorEmail: user.email,
    action: 'OTP_RESENT',
    target: `User:${user._id}`,
    metadata: { purpose },
  });

  return sendResponse(res, 200, true, genericMessage);
});

/**
 * POST /api/auth/login
 * Blocks unverified emails (403 EMAIL_NOT_VERIFIED), inactive users, and enforces 5-attempt lockout.
 */
const login = asyncHandler(async (req, res) => {
  if (!assertValid(req, res)) return;

  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password +failedLoginAttempts +lockUntil');
  if (!user) {
    await logAudit({
      req,
      actorEmail: email,
      action: 'LOGIN_FAILED',
      target: email,
      metadata: { reason: 'unknown_email' },
    });
    return sendResponse(res, 401, false, 'Invalid email or password');
  }

  if (user.isActive === false) {
    await logAudit({
      req,
      actor: user._id,
      actorEmail: user.email,
      action: 'LOGIN_BLOCKED_INACTIVE',
      target: `User:${user._id}`,
    });
    return sendResponse(
      res,
      403,
      false,
      'Your account has been deactivated. Please contact an administrator.'
    );
  }

  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    const minutesLeft = Math.max(1, Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000));
    await logAudit({
      req,
      actor: user._id,
      actorEmail: user.email,
      action: 'LOGIN_BLOCKED_LOCKED',
      target: `User:${user._id}`,
    });
    throw new AppError(
      `Account temporarily locked due to too many failed login attempts. Try again in ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`,
      423,
      'ACCOUNT_LOCKED',
      { lockUntil: user.lockUntil }
    );
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    const nextAttempts = (user.failedLoginAttempts || 0) + 1;
    user.failedLoginAttempts = nextAttempts;
    if (nextAttempts >= MAX_FAILED_LOGINS) {
      user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
    }
    await user.save({ validateBeforeSave: false });

    await logAudit({
      req,
      actor: user._id,
      actorEmail: user.email,
      action: 'LOGIN_FAILED',
      target: `User:${user._id}`,
      metadata: { attempts: nextAttempts, locked: Boolean(user.lockUntil) },
    });

    return sendResponse(res, 401, false, 'Invalid email or password');
  }

  if (!user.isEmailVerified) {
    await logAudit({
      req,
      actor: user._id,
      actorEmail: user.email,
      action: 'LOGIN_BLOCKED_UNVERIFIED',
      target: `User:${user._id}`,
    });
    return res.status(403).json({
      success: false,
      message: 'Please verify your email address before signing in.',
      code: 'EMAIL_NOT_VERIFIED',
      data: { code: 'EMAIL_NOT_VERIFIED', email: user.email },
    });
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  await logAudit({
    req,
    actor: user._id,
    actorEmail: user.email,
    action: 'LOGIN_SUCCESS',
    target: `User:${user._id}`,
  });

  const token = signToken(user);

  return sendResponse(res, 200, true, 'Login successful', {
    token,
    user: formatUser(user),
  });
});

/**
 * POST /api/auth/forgot-password
 */
const forgotPassword = asyncHandler(async (req, res) => {
  if (!assertValid(req, res)) return;

  const { email } = req.body;
  const genericMessage =
    'If an account exists for this email, a password reset code has been sent.';

  const user = await User.findOne({ email });
  if (!user || user.isActive === false) {
    return sendResponse(res, 200, true, genericMessage);
  }

  const { code } = await issueOtp({ user, purpose: 'reset_password' });
  await sendOtpEmail({ to: user.email, name: user.name, otp: code, purpose: 'reset_password' });

  await logAudit({
    req,
    actor: user._id,
    actorEmail: user.email,
    action: 'PASSWORD_RESET_REQUESTED',
    target: `User:${user._id}`,
  });

  return sendResponse(res, 200, true, genericMessage);
});

/**
 * POST /api/auth/reset-password
 * Verifies reset_password OTP, updates password, invalidates older JWTs via passwordChangedAt.
 */
const resetPassword = asyncHandler(async (req, res) => {
  if (!assertValid(req, res)) return;

  const { email, otp, newPassword } = req.body;
  const user = await User.findOne({ email });

  if (!user || user.isActive === false) {
    throw new AppError('Invalid or expired password reset request.', 400, 'OTP_NOT_FOUND');
  }

  await verifyOtpCode({ email: user.email, purpose: 'reset_password', code: otp });

  user.password = newPassword;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.isEmailVerified = true;
  await user.save();

  sendPasswordResetSuccessEmail({ to: user.email, name: user.name }).catch((err) => {
    if (process.env.NODE_ENV !== 'test') {
      console.error(`Password reset email failed: ${err.message}`);
    }
  });

  await logAudit({
    req,
    actor: user._id,
    actorEmail: user.email,
    action: 'PASSWORD_RESET',
    target: `User:${user._id}`,
  });

  return sendResponse(
    res,
    200,
    true,
    'Password reset successful. Please sign in with your new password.'
  );
});

/**
 * POST /api/auth/change-password
 * Logged-in password change requiring current password; invalidates older JWTs via passwordChangedAt.
 */
const changePassword = asyncHandler(async (req, res) => {
  if (!assertValid(req, res)) return;

  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    throw new AppError('User account not found', 404);
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 401);
  }

  if (currentPassword === newPassword) {
    throw new AppError('New password must differ from your current password', 400);
  }

  user.password = newPassword;
  await user.save();

  const token = signToken(user);

  sendPasswordResetSuccessEmail({ to: user.email, name: user.name }).catch((err) => {
    if (process.env.NODE_ENV !== 'test') {
      console.error(`Password change email failed: ${err.message}`);
    }
  });

  await logAudit({
    req,
    actor: user._id,
    actorEmail: user.email,
    action: 'PASSWORD_CHANGED',
    target: `User:${user._id}`,
  });

  return sendResponse(res, 200, true, 'Password changed successfully', {
    token,
    user: formatUser(user),
  });
});

/**
 * GET /api/auth/me
 */
const getMe = asyncHandler(async (req, res) => {
  return sendResponse(res, 200, true, 'Current user fetched', {
    user: formatUser(req.user),
  });
});

module.exports = {
  register,
  verifyEmail,
  resendOtp,
  login,
  forgotPassword,
  resetPassword,
  changePassword,
  getMe,
  formatUser,
};
