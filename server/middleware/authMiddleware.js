const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendResponse } = require('../utils/apiResponse');

/**
 * Verify JWT from Authorization: Bearer header, reject inactive accounts
 * and tokens issued before the user's latest password change.
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendResponse(res, 401, false, 'Not authorized: token missing');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return sendResponse(res, 401, false, 'Not authorized: token missing');
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('+passwordChangedAt');

    if (!user) {
      return sendResponse(res, 401, false, 'Not authorized: user no longer exists');
    }

    if (user.isActive === false) {
      return sendResponse(res, 401, false, 'Not authorized: account has been deactivated');
    }

    if (typeof decoded.iat === 'number' && user.changedPasswordAfter(decoded.iat)) {
      return sendResponse(
        res,
        401,
        false,
        'Not authorized: password was recently changed, please sign in again'
      );
    }

    req.user = user;
    next();
  } catch (error) {
    return sendResponse(res, 401, false, 'Not authorized: invalid or expired token');
  }
};

/**
 * Restrict route access to specific user roles.
 */
const allowRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return sendResponse(
        res,
        403,
        false,
        'Forbidden: you do not have permission to perform this action'
      );
    }
    next();
  };
};

module.exports = { protect, allowRoles };
