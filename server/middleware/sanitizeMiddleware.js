const stripUnsafeKeys = (value) => {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      stripUnsafeKeys(value[i]);
    }
    return value;
  }

  if (value && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete value[key];
      } else {
        stripUnsafeKeys(value[key]);
      }
    }
  }

  return value;
};

/**
 * Recursively remove MongoDB query operator keys ($...) and dotted keys
 * from req.body, req.query, and req.params to prevent NoSQL injection.
 */
const sanitizeRequest = (req, res, next) => {
  if (req.body) stripUnsafeKeys(req.body);
  if (req.query) stripUnsafeKeys(req.query);
  if (req.params) stripUnsafeKeys(req.params);
  next();
};

module.exports = sanitizeRequest;
