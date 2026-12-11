const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const Complaint = require('../models/Complaint');
const AuditLog = require('../models/AuditLog');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { sendResponse } = require('../utils/apiResponse');
const { ROLES, STATUSES, CATEGORIES } = require('../utils/constants');
const { logAudit } = require('../utils/auditLogger');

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

/**
 * POST /api/admin/officials
 * Admin-only endpoint to create a new verified ward official account.
 */
const createOfficial = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));
    return sendResponse(res, 400, false, formatted[0].message, formatted);
  }

  const { name, email, password, ward, department } = req.body;

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    return sendResponse(res, 409, false, 'An account with this email already exists');
  }

  const official = await User.create({
    name,
    email,
    password,
    role: 'official',
    ward,
    department,
    isEmailVerified: true,
    isActive: true,
  });

  await logAudit({
    req,
    actor: req.user._id,
    actorEmail: req.user.email,
    action: 'OFFICIAL_CREATED',
    target: `User:${official._id}`,
    metadata: { email: official.email, ward: official.ward, department: official.department },
  });

  return sendResponse(res, 201, true, 'Ward official created successfully', {
    user: formatUser(official),
  });
});

/**
 * GET /api/admin/users
 * Admin-only paginated endpoint to list users with optional ?role= filter.
 */
const getUsers = asyncHandler(async (req, res) => {
  const { role } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 25));
  const skip = (page - 1) * limit;

  const filter = {};
  if (role) {
    if (!ROLES.includes(role)) {
      return sendResponse(res, 400, false, 'Invalid role filter');
    }
    filter.role = role;
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('name email role ward department isEmailVerified isActive lastLoginAt createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return sendResponse(res, 200, true, 'Users fetched successfully', {
    users: users.map(formatUser),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

/**
 * PATCH /api/admin/users/:id/status
 * Admin-only endpoint to deactivate or reactivate another user (cannot deactivate self).
 */
const updateUserStatus = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));
    return sendResponse(res, 400, false, formatted[0].message, formatted);
  }

  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid user ID', 400);
  }

  if (id === req.user._id.toString()) {
    throw new AppError('Administrators cannot deactivate or modify their own active status', 400);
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const nextActive = Boolean(req.body.isActive);
  user.isActive = nextActive;
  await user.save({ validateBeforeSave: false });

  await logAudit({
    req,
    actor: req.user._id,
    actorEmail: req.user.email,
    action: nextActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
    target: `User:${user._id}`,
    metadata: { email: user.email, role: user.role },
  });

  return sendResponse(
    res,
    200,
    true,
    nextActive ? 'User account reactivated' : 'User account deactivated',
    { user: formatUser(user) }
  );
});

/**
 * DELETE /api/admin/officials/:id
 */
const deleteOfficial = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid official ID', 400);
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError('Official not found', 404);
  }

  if (user.role !== 'official') {
    throw new AppError('Only official accounts can be removed here', 400);
  }

  await Promise.all([
    Complaint.updateMany({ assignedTo: user._id }, { $set: { assignedTo: null } }),
    User.deleteOne({ _id: user._id }),
  ]);

  await logAudit({
    req,
    actor: req.user._id,
    actorEmail: req.user.email,
    action: 'OFFICIAL_DELETED',
    target: `User:${id}`,
    metadata: { email: user.email, ward: user.ward },
  });

  return sendResponse(res, 200, true, 'Ward official removed successfully', {
    deletedId: id,
  });
});

/**
 * GET /api/admin/audit-logs
 * Admin-only paginated security & activity audit log stream.
 */
const getAuditLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;
  const actionFilter = (req.query.action || '').trim();

  const filter = {};
  if (actionFilter) {
    filter.action = actionFilter;
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit)
      .populate('actor', 'name email role')
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return sendResponse(res, 200, true, 'Audit logs fetched successfully', {
    logs,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

/**
 * GET /api/admin/analytics
 */
const getAnalytics = asyncHandler(async (req, res) => {
  const [facetResult] = await Complaint.aggregate([
    {
      $facet: {
        totalCount: [{ $count: 'count' }],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
        byWard: [
          {
            $addFields: {
              resolvedEntry: {
                $arrayElemAt: [
                  {
                    $filter: {
                      input: '$history',
                      as: 'h',
                      cond: { $eq: ['$$h.status', 'Resolved'] },
                    },
                  },
                  -1,
                ],
              },
            },
          },
          {
            $addFields: {
              resolvedDays: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$status', 'Resolved'] },
                      { $ne: ['$resolvedEntry', null] },
                      { $ne: ['$resolvedEntry.at', null] },
                    ],
                  },
                  {
                    $max: [
                      0,
                      {
                        $divide: [
                          { $subtract: ['$resolvedEntry.at', '$createdAt'] },
                          86400000,
                        ],
                      },
                    ],
                  },
                  null,
                ],
              },
            },
          },
          {
            $group: {
              _id: '$ward',
              total: { $sum: 1 },
              resolved: {
                $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
              },
              open: {
                $sum: {
                  $cond: [
                    { $in: ['$status', ['Pending', 'Assigned', 'In Progress']] },
                    1,
                    0,
                  ],
                },
              },
              avgDaysToResolve: { $avg: '$resolvedDays' },
            },
          },
          { $sort: { total: -1, _id: 1 } },
        ],
        resolutionTime: [
          { $match: { status: 'Resolved' } },
          {
            $addFields: {
              resolvedEntry: {
                $arrayElemAt: [
                  {
                    $filter: {
                      input: '$history',
                      as: 'h',
                      cond: { $eq: ['$$h.status', 'Resolved'] },
                    },
                  },
                  -1,
                ],
              },
            },
          },
          { $match: { 'resolvedEntry.at': { $exists: true, $ne: null } } },
          {
            $project: {
              hours: {
                $max: [
                  0,
                  {
                    $divide: [
                      { $subtract: ['$resolvedEntry.at', '$createdAt'] },
                      3600000,
                    ],
                  },
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              avgHours: { $avg: '$hours' },
            },
          },
        ],
        feedbackStats: [
          { $match: { rating: { $ne: null } } },
          {
            $group: {
              _id: null,
              avgRating: { $avg: '$rating' },
              ratedCount: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);

  const total = facetResult?.totalCount?.[0]?.count || 0;

  const statusMap = new Map((facetResult?.byStatus || []).map((r) => [r._id, r.count]));
  const byStatus = STATUSES.map((status) => ({
    status,
    count: statusMap.get(status) || 0,
  }));

  const categoryMap = new Map((facetResult?.byCategory || []).map((r) => [r._id, r.count]));
  const byCategory = CATEGORIES.map((category) => ({
    category,
    count: categoryMap.get(category) || 0,
  }));

  const byWard = (facetResult?.byWard || []).map((r) => ({
    ward: r._id,
    total: r.total,
    open: r.open,
    resolved: r.resolved,
    resolutionRate: r.total > 0 ? Math.round((r.resolved / r.total) * 100) : 0,
    avgDaysToResolve:
      typeof r.avgDaysToResolve === 'number' && Number.isFinite(r.avgDaysToResolve)
        ? Math.round(r.avgDaysToResolve * 10) / 10
        : null,
  }));

  const rawAvg = facetResult?.resolutionTime?.[0]?.avgHours;
  const avgResolutionHours =
    typeof rawAvg === 'number' && Number.isFinite(rawAvg)
      ? Math.round(rawAvg * 10) / 10
      : 0;

  const rawRating = facetResult?.feedbackStats?.[0]?.avgRating;
  const avgRating =
    typeof rawRating === 'number' && Number.isFinite(rawRating)
      ? Math.round(rawRating * 10) / 10
      : null;
  const ratedCount = facetResult?.feedbackStats?.[0]?.ratedCount || 0;

  return sendResponse(res, 200, true, 'Analytics fetched successfully', {
    total,
    byStatus,
    byCategory,
    byWard,
    avgResolutionHours,
    avgRating,
    ratedCount,
  });
});

module.exports = {
  createOfficial,
  getUsers,
  updateUserStatus,
  deleteOfficial,
  getAuditLogs,
  getAnalytics,
};
