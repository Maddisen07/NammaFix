const crypto = require('crypto');
const Otp = require('../models/Otp');
const User = require('../models/User');
const AppError = require('./AppError');

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_HOURLY_LIMIT = 5;
const OTP_MAX_ATTEMPTS = 5;

const hashOtpCode = (email, purpose, code) => {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('OTP_SECRET or JWT_SECRET is not configured');
  }
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase()}:${purpose}:${code}`)
    .digest('hex');
};

const safeHashEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

/**
 * Enforce 60s cooldown and 5 sends/hour/email, invalidate older OTPs, generate 6-digit HMAC-hashed OTP.
 */
const issueOtp = async ({ user, purpose }) => {
  const email = user.email.toLowerCase();
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;

  // Load recent send timestamps stored on User so hourly limit holds even after OTP invalidation/TTL
  const freshUser = await User.findById(user._id).select('+otpSendTimestamps');
  const recentTimestamps = (freshUser?.otpSendTimestamps || []).filter(
    (d) => new Date(d).getTime() > oneHourAgo
  );

  // Enforce 60s cooldown per purpose using the most recent OTP record for that purpose
  const latestForPurpose = await Otp.findOne({ email, purpose })
    .sort({ lastSentAt: -1 })
    .select('lastSentAt')
    .lean();

  if (latestForPurpose?.lastSentAt) {
    const elapsedMs = now - new Date(latestForPurpose.lastSentAt).getTime();
    if (elapsedMs < OTP_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - elapsedMs) / 1000);
      throw new AppError(
        `Please wait ${waitSeconds} second${waitSeconds === 1 ? '' : 's'} before requesting another code`,
        429,
        'OTP_COOLDOWN',
        { retryAfterSeconds: waitSeconds }
      );
    }
  }

  if (recentTimestamps.length >= OTP_HOURLY_LIMIT) {
    throw new AppError(
      'Maximum of 5 verification codes per hour reached for this email. Please try again later.',
      429,
      'OTP_HOURLY_LIMIT'
    );
  }

  // Invalidate any previous active OTPs for this email & purpose
  await Otp.updateMany(
    { email, purpose, invalidated: false },
    { $set: { invalidated: true } }
  );

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtpCode(email, purpose, code);
  const nowDate = new Date(now);
  const expiresAt = new Date(now + OTP_TTL_MS);

  await Otp.create({
    userId: user._id,
    email,
    purpose,
    codeHash,
    expiresAt,
    attempts: 0,
    invalidated: false,
    lastSentAt: nowDate,
    createdAt: nowDate,
  });

  if (freshUser) {
    freshUser.otpSendTimestamps = [...recentTimestamps, nowDate];
    await freshUser.save({ validateBeforeSave: false });
  }

  return { code, expiresAt };
};

/**
 * Verify a 6-digit OTP using constant-time HMAC comparison, expiry check, and 5-attempt lockout.
 */
const verifyOtpCode = async ({ email, purpose, code }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const otpDoc = await Otp.findOne({
    email: normalizedEmail,
    purpose,
    invalidated: false,
  }).sort({ createdAt: -1 });

  if (!otpDoc) {
    throw new AppError(
      'No active verification code found. Please request a new code.',
      400,
      'OTP_NOT_FOUND'
    );
  }

  if (otpDoc.expiresAt.getTime() <= Date.now()) {
    otpDoc.invalidated = true;
    await otpDoc.save();
    throw new AppError(
      'This verification code has expired. Please request a new code.',
      400,
      'OTP_EXPIRED'
    );
  }

  if (otpDoc.attempts >= OTP_MAX_ATTEMPTS) {
    otpDoc.invalidated = true;
    await otpDoc.save();
    throw new AppError(
      'Too many failed attempts. This code is no longer valid — please request a new code.',
      400,
      'OTP_MAX_ATTEMPTS'
    );
  }

  const candidateHash = hashOtpCode(normalizedEmail, purpose, String(code).trim());
  const isMatch = safeHashEqual(candidateHash, otpDoc.codeHash);

  if (!isMatch) {
    otpDoc.attempts += 1;
    if (otpDoc.attempts >= OTP_MAX_ATTEMPTS) {
      otpDoc.invalidated = true;
      await otpDoc.save();
      throw new AppError(
        'Too many failed attempts. This code has been invalidated — please request a new code.',
        400,
        'OTP_MAX_ATTEMPTS'
      );
    }
    await otpDoc.save();
    const remaining = OTP_MAX_ATTEMPTS - otpDoc.attempts;
    throw new AppError(
      `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      400,
      'OTP_INVALID',
      { attemptsRemaining: remaining }
    );
  }

  otpDoc.invalidated = true;
  await otpDoc.save();
  return otpDoc;
};

module.exports = {
  OTP_TTL_MS,
  OTP_COOLDOWN_MS,
  OTP_HOURLY_LIMIT,
  OTP_MAX_ATTEMPTS,
  hashOtpCode,
  safeHashEqual,
  issueOtp,
  verifyOtpCode,
};
