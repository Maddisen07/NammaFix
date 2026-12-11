const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Complaint = require('../models/Complaint');
const User = require('../models/User');
const { sendResponse } = require('../utils/apiResponse');
const { isCloudinaryConfigured, uploadImageBuffer } = require('../config/cloudinary');
const { sendStatusUpdateEmail, sendAssignmentEmail } = require('../utils/mailer');
const { logAudit } = require('../utils/auditLogger');
const {
  CATEGORIES,
  STATUSES,
  WARDS,
  ALLOWED_STATUS_TRANSITIONS,
} = require('../utils/constants');

const parseLocation = (rawLocation) => {
  if (!rawLocation) return undefined;
  let parsed = rawLocation;
  if (typeof rawLocation === 'string') {
    try {
      parsed = JSON.parse(rawLocation);
    } catch {
      return undefined;
    }
  }
  if (
    parsed &&
    typeof parsed.lat === 'number' &&
    typeof parsed.lng === 'number' &&
    Number.isFinite(parsed.lat) &&
    Number.isFinite(parsed.lng)
  ) {
    return { lat: parsed.lat, lng: parsed.lng };
  }
  return undefined;
};

const POPULATE_COMPLAINT = [
  { path: 'createdBy', select: 'name email ward' },
  { path: 'assignedTo', select: 'name email ward department' },
  { path: 'history.updatedBy', select: 'name role' },
];

const withUpvoteCount = (complaintDoc) => {
  const obj = typeof complaintDoc.toObject === 'function' ? complaintDoc.toObject() : complaintDoc;
  return {
    ...obj,
    upvoteCount: Array.isArray(obj.upvotes) ? obj.upvotes.length : 0,
  };
};

/**
 * POST /api/complaints
 * Citizen-only endpoint to create a new complaint with optional image upload or imageUrl.
 */
const createComplaint = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const formatted = errors.array().map((err) => ({
        field: err.path,
        message: err.msg,
      }));
      return sendResponse(res, 400, false, formatted[0].message, formatted);
    }

    const { title, description, category, ward, address, priority, imageUrl, location } =
      req.body;

    let finalImageUrl = (imageUrl || '').trim();

    if (req.file) {
      if (!isCloudinaryConfigured()) {
        return sendResponse(
          res,
          400,
          false,
          'Cloudinary credentials are not configured. Please provide an optional imageUrl instead.'
        );
      }
      const uploadResult = await uploadImageBuffer(req.file.buffer);
      finalImageUrl = uploadResult.secure_url;
    }

    const complaintData = {
      title,
      description,
      category,
      ward,
      address,
      priority: priority || 'Medium',
      imageUrl: finalImageUrl,
      status: 'Pending',
      createdBy: req.user._id,
      history: [
        {
          status: 'Pending',
          remark: 'Complaint submitted',
          updatedBy: req.user._id,
        },
      ],
    };

    const parsedLocation = parseLocation(location);
    if (parsedLocation) {
      complaintData.location = parsedLocation;
    }

    const complaint = await Complaint.create(complaintData);
    await complaint.populate([
      { path: 'createdBy', select: 'name email ward' },
      { path: 'history.updatedBy', select: 'name role' },
    ]);

    return sendResponse(res, 201, true, 'Complaint submitted successfully', {
      complaint: withUpvoteCount(complaint),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/complaints/mine
 * Citizen-only endpoint returning complaints created by the logged-in citizen.
 */
const getMyComplaints = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const skip = (page - 1) * limit;

    const [complaints, total] = await Promise.all([
      Complaint.find({ createdBy: req.user._id })
        .select('title description category ward address location imageUrl status priority createdBy assignedTo upvotes rating feedback feedbackAt history createdAt updatedAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('assignedTo', 'name ward department')
        .lean(),
      Complaint.countDocuments({ createdBy: req.user._id }),
    ]);

    return sendResponse(res, 200, true, 'Complaints fetched successfully', {
      complaints: complaints.map(withUpvoteCount),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/complaints/community?ward=
 * Citizen-only endpoint returning other citizens' complaints in the chosen ward
 * without exposing personal names, emails, or addresses.
 */
const getCommunityComplaints = async (req, res, next) => {
  try {
    const requestedWard = (req.query.ward || '').trim();
    const filter = {
      createdBy: { $ne: req.user._id },
    };

    if (requestedWard) {
      if (!WARDS.includes(requestedWard)) {
        return sendResponse(res, 400, false, 'Please select a valid Bangalore ward');
      }
      filter.ward = requestedWard;
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const skip = (page - 1) * limit;

    const [complaints, total] = await Promise.all([
      Complaint.find(filter)
        .select('title category status ward upvotes createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Complaint.countDocuments(filter),
    ]);

    const userId = req.user._id.toString();
    const sanitized = complaints.map((item) => {
      const upvoteList = Array.isArray(item.upvotes) ? item.upvotes : [];
      return {
        _id: item._id,
        title: item.title,
        category: item.category,
        status: item.status,
        ward: item.ward,
        upvoteCount: upvoteList.length,
        hasUpvoted: upvoteList.some((uid) => uid.toString() === userId),
        createdAt: item.createdAt,
      };
    });

    sanitized.sort((a, b) => b.upvoteCount - a.upvoteCount || new Date(b.createdAt) - new Date(a.createdAt));

    return sendResponse(res, 200, true, 'Community complaints fetched successfully', {
      complaints: sanitized,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/complaints/:id/upvote
 * Citizen-only toggle upvote on another citizen's complaint.
 */
const toggleUpvote = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendResponse(res, 400, false, 'Invalid complaint ID');
    }

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return sendResponse(res, 404, false, 'Complaint not found');
    }

    const userId = req.user._id.toString();
    if (complaint.createdBy.toString() === userId) {
      return sendResponse(res, 400, false, 'You cannot upvote your own complaint');
    }

    const existingIndex = (complaint.upvotes || []).findIndex(
      (uid) => uid.toString() === userId
    );

    let hasUpvoted = false;
    if (existingIndex >= 0) {
      complaint.upvotes.splice(existingIndex, 1);
      hasUpvoted = false;
    } else {
      complaint.upvotes.push(req.user._id);
      hasUpvoted = true;
    }

    await complaint.save();

    return sendResponse(
      res,
      200,
      true,
      hasUpvoted ? 'Complaint upvoted' : 'Upvote removed',
      {
        complaintId: complaint._id,
        upvoteCount: complaint.upvotes.length,
        hasUpvoted,
      }
    );
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/complaints/:id/feedback
 * Owner-only resolution rating (1-5) and optional comment, allowed once when Resolved.
 */
const submitFeedback = async (req, res, next) => {
  try {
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
      return sendResponse(res, 400, false, 'Invalid complaint ID');
    }

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return sendResponse(res, 404, false, 'Complaint not found');
    }

    if (complaint.createdBy.toString() !== req.user._id.toString()) {
      return sendResponse(
        res,
        403,
        false,
        'Forbidden: only the complaint owner can rate the resolution'
      );
    }

    if (complaint.status !== 'Resolved') {
      return sendResponse(
        res,
        400,
        false,
        'Feedback can only be submitted after the complaint is Resolved'
      );
    }

    if (complaint.rating !== null && complaint.rating !== undefined) {
      return sendResponse(
        res,
        400,
        false,
        'Resolution feedback has already been submitted for this complaint'
      );
    }

    const numericRating = Number(req.body.rating);
    complaint.rating = numericRating;
    complaint.feedback = (req.body.feedback || '').trim();
    complaint.feedbackAt = new Date();

    await complaint.save();
    await complaint.populate(POPULATE_COMPLAINT);

    return sendResponse(res, 200, true, 'Thank you for your resolution feedback', {
      complaint: withUpvoteCount(complaint),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/complaints
 * Official (own ward forced) or Admin (all wards) complaint listing with filters, sorting & pagination.
 */
const getComplaints = async (req, res, next) => {
  try {
    const { status, ward, category, sort } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = {};
    const scopeFilter = {};

    if (req.user.role === 'official') {
      filter.ward = req.user.ward;
      scopeFilter.ward = req.user.ward;
    } else if (ward && WARDS.includes(ward)) {
      filter.ward = ward;
    }

    if (status && STATUSES.includes(status)) {
      filter.status = status;
    }

    if (category && CATEGORIES.includes(category)) {
      filter.category = category;
    }

    const sortByUpvotes = sort === 'upvotes';

    let complaints = [];
    let total = 0;
    let summaryAgg = [];

    if (sortByUpvotes) {
      const [aggResult, summaryResult] = await Promise.all([
        Complaint.aggregate([
          { $match: filter },
          {
            $addFields: {
              upvoteCount: { $size: { $ifNull: ['$upvotes', []] } },
            },
          },
          { $sort: { upvoteCount: -1, createdAt: -1 } },
          {
            $facet: {
              items: [{ $skip: skip }, { $limit: limit }],
              totalCount: [{ $count: 'count' }],
            },
          },
        ]),
        Complaint.aggregate([
          { $match: scopeFilter },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
      ]);

      const rawItems = aggResult?.[0]?.items || [];
      total = aggResult?.[0]?.totalCount?.[0]?.count || 0;
      summaryAgg = summaryResult;
      complaints = await Complaint.populate(rawItems, [
        { path: 'createdBy', select: 'name email ward' },
        { path: 'assignedTo', select: 'name email ward department' },
      ]);
    } else {
      const [found, count, summaryResult] = await Promise.all([
        Complaint.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate('createdBy', 'name email ward')
          .populate('assignedTo', 'name email ward department')
          .lean(),
        Complaint.countDocuments(filter),
        Complaint.aggregate([
          { $match: scopeFilter },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
      ]);
      complaints = found.map(withUpvoteCount);
      total = count;
      summaryAgg = summaryResult;
    }

    const summary = STATUSES.reduce((acc, s) => {
      acc[s] = 0;
      return acc;
    }, {});
    for (const row of summaryAgg) {
      if (row._id in summary) {
        summary[row._id] = row.count;
      }
    }

    return sendResponse(res, 200, true, 'Complaints fetched successfully', {
      complaints: complaints.map(withUpvoteCount),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      summary,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/complaints/:id
 * Accessible to the complaint owner, an official in the complaint's ward / assigned official, or an admin.
 */
const getComplaintById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendResponse(res, 400, false, 'Invalid complaint ID');
    }

    const complaint = await Complaint.findById(id).populate(POPULATE_COMPLAINT).lean();

    if (!complaint) {
      return sendResponse(res, 404, false, 'Complaint not found');
    }

    const userId = req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const isOwner = complaint.createdBy && complaint.createdBy._id.toString() === userId;
    const isWardOrAssignedOfficial =
      req.user.role === 'official' &&
      (complaint.ward === req.user.ward ||
        (complaint.assignedTo && complaint.assignedTo._id.toString() === userId));

    if (!isAdmin && !isOwner && !isWardOrAssignedOfficial) {
      return sendResponse(
        res,
        403,
        false,
        'Forbidden: you do not have permission to view this complaint'
      );
    }

    return sendResponse(res, 200, true, 'Complaint fetched successfully', {
      complaint: withUpvoteCount(complaint),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/complaints/:id/status
 * Official (own ward only) or Admin updates complaint status and appends to history.
 */
const updateComplaintStatus = async (req, res, next) => {
  try {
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
      return sendResponse(res, 400, false, 'Invalid complaint ID');
    }

    const { status, remark } = req.body;
    const trimmedRemark = (remark || '').trim();

    if ((status === 'Resolved' || status === 'Rejected') && !trimmedRemark) {
      return sendResponse(
        res,
        400,
        false,
        `A remark is required when marking a complaint as ${status}`
      );
    }

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return sendResponse(res, 404, false, 'Complaint not found');
    }

    if (req.user.role === 'official' && complaint.ward !== req.user.ward) {
      return sendResponse(
        res,
        403,
        false,
        'Forbidden: officials can only update complaints in their assigned ward'
      );
    }

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[complaint.status] || [];
    if (!allowedNext.includes(status)) {
      return sendResponse(
        res,
        400,
        false,
        `Invalid status transition from ${complaint.status} to ${status}`
      );
    }

    const prevStatus = complaint.status;
    complaint.status = status;
    complaint.history.push({
      status,
      remark: trimmedRemark || `Status updated to ${status}`,
      updatedBy: req.user._id,
      at: new Date(),
    });

    await complaint.save();
    await complaint.populate(POPULATE_COMPLAINT);

    await logAudit({
      req,
      actor: req.user._id,
      actorEmail: req.user.email,
      action: 'COMPLAINT_STATUS_UPDATED',
      target: `Complaint:${complaint._id}`,
      metadata: { from: prevStatus, to: status },
    });

    if (complaint.createdBy?.email) {
      sendStatusUpdateEmail({
        to: complaint.createdBy.email,
        name: complaint.createdBy.name,
        complaintId: complaint._id,
        title: complaint.title,
        ward: complaint.ward,
        status,
        remark: trimmedRemark,
      }).catch((mailErr) => {
        if (process.env.NODE_ENV !== 'test') {
          console.error(`Status update email failed: ${mailErr.message}`);
        }
      });
    }

    return sendResponse(res, 200, true, 'Complaint status updated successfully', {
      complaint: withUpvoteCount(complaint),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/complaints/:id/assign
 * Admin-only endpoint to assign a complaint to an official and update priority.
 */
const assignComplaint = async (req, res, next) => {
  try {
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
      return sendResponse(res, 400, false, 'Invalid complaint ID');
    }

    const { officialId, priority } = req.body;
    if (!mongoose.Types.ObjectId.isValid(officialId)) {
      return sendResponse(res, 400, false, 'Invalid official ID');
    }

    const [complaint, official] = await Promise.all([
      Complaint.findById(id),
      User.findById(officialId),
    ]);

    if (!complaint) {
      return sendResponse(res, 404, false, 'Complaint not found');
    }

    if (complaint.status === 'Resolved' || complaint.status === 'Rejected') {
      return sendResponse(
        res,
        400,
        false,
        `Cannot reassign a complaint that is already ${complaint.status}`
      );
    }

    if (!official || official.role !== 'official' || official.isActive === false) {
      return sendResponse(res, 400, false, 'Target user must be an active ward official');
    }

    complaint.assignedTo = official._id;
    complaint.status = 'Assigned';
    if (priority) {
      complaint.priority = priority;
    }

    complaint.history.push({
      status: 'Assigned',
      remark: `Assigned to ${official.name}${official.ward ? ` (${official.ward})` : ''}`,
      updatedBy: req.user._id,
      at: new Date(),
    });

    await complaint.save();
    await complaint.populate(POPULATE_COMPLAINT);

    await logAudit({
      req,
      actor: req.user._id,
      actorEmail: req.user.email,
      action: 'COMPLAINT_ASSIGNED',
      target: `Complaint:${complaint._id}`,
      metadata: { officialId: official._id, priority: complaint.priority },
    });

    if (official.email) {
      sendAssignmentEmail({
        to: official.email,
        officialName: official.name,
        complaintId: complaint._id,
        title: complaint.title,
        ward: complaint.ward,
        priority: complaint.priority,
        address: complaint.address,
      }).catch((mailErr) => {
        if (process.env.NODE_ENV !== 'test') {
          console.error(`Assignment email failed: ${mailErr.message}`);
        }
      });
    }

    if (complaint.createdBy?.email) {
      sendStatusUpdateEmail({
        to: complaint.createdBy.email,
        name: complaint.createdBy.name,
        complaintId: complaint._id,
        title: complaint.title,
        ward: complaint.ward,
        status: 'Assigned',
        remark: `Assigned to ${official.name}${official.ward ? ` (${official.ward})` : ''}`,
      }).catch((mailErr) => {
        if (process.env.NODE_ENV !== 'test') {
          console.error(`Citizen assignment notification failed: ${mailErr.message}`);
        }
      });
    }

    return sendResponse(res, 200, true, 'Complaint assigned successfully', {
      complaint: withUpvoteCount(complaint),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createComplaint,
  getMyComplaints,
  getCommunityComplaints,
  toggleUpvote,
  submitFeedback,
  getComplaints,
  getComplaintById,
  updateComplaintStatus,
  assignComplaint,
};
