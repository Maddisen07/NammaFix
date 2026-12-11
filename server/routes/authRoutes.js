const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const {
  register,
  verifyEmail,
  resendOtp,
  login,
  forgotPassword,
  resetPassword,
  changePassword,
  getMe,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { isStrongPassword, PASSWORD_POLICY_MESSAGE } = require('../utils/passwordPolicy');
const { WARDS } = require('../utils/constants');

const router = express.Router();

const isTestEnv = process.env.NODE_ENV === 'test';

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTestEnv ? 500 : 50,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many authentication requests, please try again later.',
      data: null,
    });
  },
});

const otpRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTestEnv ? 500 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many verification code requests from this IP. Please try again later.',
      data: null,
    });
  },
});

const emailField = (fieldName = 'email') =>
  body(fieldName)
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .toLowerCase();

const strongPasswordField = (fieldName = 'password') =>
  body(fieldName)
    .notEmpty()
    .withMessage('Password is required')
    .custom((val) => {
      if (!isStrongPassword(val)) {
        throw new Error(PASSWORD_POLICY_MESSAGE);
      }
      return true;
    });

const otpField = body('otp')
  .trim()
  .notEmpty()
  .withMessage('Verification code is required')
  .matches(/^\d{6}$/)
  .withMessage('Verification code must be 6 digits');

const registerValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters'),
  emailField('email'),
  strongPasswordField('password'),
  body('ward')
    .trim()
    .notEmpty()
    .withMessage('Please select your ward')
    .isIn(WARDS)
    .withMessage('Please select a valid Bengaluru ward'),
];

const loginValidation = [
  emailField('email'),
  body('password').notEmpty().withMessage('Password is required'),
];

const verifyEmailValidation = [emailField('email'), otpField];

const resendOtpValidation = [
  emailField('email'),
  body('purpose').optional().isIn(['verify_email', 'reset_password']),
];

const forgotPasswordValidation = [emailField('email')];

const resetPasswordValidation = [
  emailField('email'),
  otpField,
  strongPasswordField('newPassword'),
];

const changePasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  strongPasswordField('newPassword'),
];

router.use(authRateLimiter);
router.post('/register', otpRateLimiter, registerValidation, register);
router.post('/verify-email', otpRateLimiter, verifyEmailValidation, verifyEmail);
router.post('/resend-otp', otpRateLimiter, resendOtpValidation, resendOtp);
router.post('/login', loginValidation, login);
router.post('/forgot-password', otpRateLimiter, forgotPasswordValidation, forgotPassword);
router.post('/reset-password', otpRateLimiter, resetPasswordValidation, resetPassword);
router.post('/change-password', protect, changePasswordValidation, changePassword);
router.get('/me', protect, getMe);

module.exports = router;
