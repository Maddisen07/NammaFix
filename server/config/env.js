const ALLOWED_MAIL_PROVIDERS = ['smtp', 'resend', 'brevo'];

const getMailProvider = () => (process.env.MAIL_PROVIDER || 'smtp').toLowerCase().trim();

const isMailConfigured = () => {
  const provider = getMailProvider();
  if (provider === 'smtp') {
    return Boolean(
      process.env.SMTP_HOST &&
        process.env.SMTP_PORT &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS &&
        process.env.MAIL_FROM
    );
  }
  if (provider === 'resend') {
    return Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
  }
  if (provider === 'brevo') {
    return Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM);
  }
  return false;
};

/**
 * Validate required environment variables at startup.
 * Mail configuration and OTP_SECRET are optional when email verification is disabled.
 */
const validateEnv = () => {
  const env = process.env.NODE_ENV || 'development';
  const errors = [];

  if (
    !process.env.MONGO_URI ||
    process.env.MONGO_URI.includes('<username>') ||
    process.env.MONGO_URI.includes('<cluster>')
  ) {
    if (env !== 'test') {
      errors.push('MONGO_URI is missing or still contains placeholder values.');
    }
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 32) {
    errors.push('JWT_SECRET must be set and at least 32 characters long.');
  }

  if (errors.length > 0) {
    throw new Error(`Environment validation failed:\n- ${errors.join('\n- ')}`);
  }

  if (!process.env.CLIENT_URL || !process.env.CLIENT_URL.trim()) {
    console.warn('[CONFIG] CLIENT_URL is not set; defaulting CORS origin to http://localhost:5173.');
  }

  if (env !== 'test' && !isMailConfigured()) {
    console.log('[MAIL] Email credentials not configured; optional email notifications are disabled.');
  }
};

module.exports = {
  ALLOWED_MAIL_PROVIDERS,
  getMailProvider,
  isMailConfigured,
  validateEnv,
};
