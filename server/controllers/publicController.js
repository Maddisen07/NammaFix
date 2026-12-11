const Complaint = require('../models/Complaint');
const { sendResponse } = require('../utils/apiResponse');

/**
 * GET /api/public/stats
 * Public, read-only aggregate metrics. Never exposes personal data or individual complaints.
 */
const getPublicStats = async (req, res, next) => {
  try {
    const [result] = await Complaint.aggregate([
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalReported: { $sum: 1 },
                totalResolved: {
                  $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
                },
              },
            },
          ],
          resolutionDays: [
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
                days: {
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
              },
            },
            {
              $group: {
                _id: null,
                avgDays: { $avg: '$days' },
              },
            },
          ],
        },
      },
    ]);

    const totals = result?.totals?.[0] || { totalReported: 0, totalResolved: 0 };
    const rawAvgDays = result?.resolutionDays?.[0]?.avgDays;
    const avgDaysToFix =
      typeof rawAvgDays === 'number' && Number.isFinite(rawAvgDays)
        ? Math.round(rawAvgDays * 10) / 10
        : 0;

    return sendResponse(res, 200, true, 'Public stats fetched successfully', {
      totalReported: totals.totalReported || 0,
      totalResolved: totals.totalResolved || 0,
      avgDaysToFix,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getPublicStats };
