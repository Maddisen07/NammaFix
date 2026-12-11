const AuditLog = require('../models/AuditLog');

const getClientIp = (req) => {
  if (!req) return '';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
};

/**
 * Persist an immutable security/operational audit record without throwing on caller paths.
 */
const logAudit = async ({ req = null, actor = null, actorEmail = '', action, target = '', metadata = null }) => {
  try {
    await AuditLog.create({
      actor: actor || null,
      actorEmail: (actorEmail || '').toLowerCase(),
      action,
      target: String(target || ''),
      metadata,
      ip: getClientIp(req),
      timestamp: new Date(),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error(`AuditLog write failed (${action}): ${err.message}`);
    }
  }
};

module.exports = { logAudit, getClientIp };
