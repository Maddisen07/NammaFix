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
 * Fails fast with a clear human-readable message if invalid.
 */
const validateEnv = () => {
  const env = process.env.NODE_ENV || 'development';
  const errors = [];

  if (!process.env.MONGO_URI || process.env.MONGO_URI.includes('<username>') || process.env.MONGO_URI.includes('<cluster>')) {
    if (env !== 'test') {
      errors.push('MONGO_URI is missing or still contains placeholder values.');
    }
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 32) {
    errors.push('JWT_SECRET must be set and at least 32 characters long.');
  }

  if (!process.env.OTP_SECRET || process.env.OTP_SECRET.trim().length < 32) {
    errors.push('OTP_SECRET must be set and at least 32 characters long.');
  }

  if (!process.env.CLIENT_URL || !process.env.CLIENT_URL.trim()) {
    errors.push('CLIENT_URL is missing.');
  }

  const provider = getMailProvider();
  if (!ALLOWED_MAIL_PROVIDERS.includes(provider)) {
    const keyHint = provider.startsWith('xsmtpsib-')
      ? ' (Looks like a Brevo SMTP key — keep MAIL_PROVIDER=smtp and put that key in SMTP_PASS with SMTP_HOST=smtp-relay.brevo.com, SMTP_PORT=587, and SMTP_USER=<your Brevo SMTP login>)'
      : provider.startsWith('xkeysib-')
        ? ' (Looks like a Brevo API key — keep MAIL_PROVIDER=brevo and put that key in BREVO_API_KEY)'
        : provider.startsWith('re_')
          ? ' (Looks like a Resend API key — keep MAIL_PROVIDER=resend and put that key in RESEND_API_KEY)'
          : '';
    errors.push(
      `MAIL_PROVIDER must be one of: ${ALLOWED_MAIL_PROVIDERS.join(', ')}.${keyHint}`
    );
  } else if (env === 'production' && !isMailConfigured()) {
    errors.push(
      `Mail configuration for MAIL_PROVIDER="${provider}" is incomplete. Production startup requires configured mail credentials and MAIL_FROM.`
    );
  }

  if (errors.length > 0) {
    throw new Error(`Environment validation failed:\n- ${errors.join('\n- ')}`);
  }

  if (env === 'development' && !isMailConfigured()) {
    console.warn(
      '[DEV MAIL FALLBACK] Mail credentials are incomplete (need SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and a verified MAIL_FROM — or RESEND_API_KEY / BREVO_API_KEY). OTP codes will be printed in the server terminal.'
    );
  }
};

module.exports = {
  ALLOWED_MAIL_PROVIDERS,
  getMailProvider,
  isMailConfigured,
  validateEnv,
};
