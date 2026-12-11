const express = require('express');
const { body } = require('express-validator');
const {
  createComplaint,
  getMyComplaints,
  getCommunityComplaints,
  toggleUpvote,
  submitFeedback,
  getComplaints,
  getComplaintById,
  updateComplaintStatus,
  assignComplaint,
} = require('../controllers/complaintController');
const { protect, allowRoles } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const { validateUploadedImageBytes } = require('../middleware/uploadMiddleware');
const { CATEGORIES, WARDS, PRIORITIES, STATUSES } = require('../utils/constants');

const router = express.Router();

const createComplaintValidation = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Title is required')
    .isLength({ max: 150 })
    .withMessage('Title cannot exceed 150 characters'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Description is required')
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),
  body('category')
    .trim()
    .notEmpty()
    .withMessage('Category is required')
    .isIn(CATEGORIES)
    .withMessage('Please select a valid category'),
  body('ward')
    .trim()
    .notEmpty()
    .withMessage('Please select your ward')
    .isIn(WARDS)
    .withMessage('Please select a valid Bangalore ward'),
  body('address')
    .trim()
    .notEmpty()
    .withMessage('Address is required')
    .isLength({ max: 300 })
    .withMessage('Address cannot exceed 300 characters'),
  body('priority')
    .optional({ values: 'falsy' })
    .isIn(PRIORITIES)
    .withMessage('Invalid priority value'),
  body('imageUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Image URL must be a valid http or https URL'),
];

const updateStatusValidation = [
  body('status')
    .trim()
    .notEmpty()
    .withMessage('Status is required')
    .isIn(STATUSES)
    .withMessage('Invalid complaint status'),
  body('remark')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Remark cannot exceed 500 characters'),
];

const assignValidation = [
  body('officialId').trim().notEmpty().withMessage('Official ID is required'),
  body('priority')
    .optional({ values: 'falsy' })
    .isIn(PRIORITIES)
    .withMessage('Invalid priority value'),
];

const feedbackValidation = [
  body('rating')
    .notEmpty()
    .withMessage('Rating is required')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be a whole number from 1 to 5'),
  body('feedback')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Feedback comment cannot exceed 500 characters'),
];

router.post(
  '/',
  protect,
  allowRoles('citizen'),
  upload.single('image'),
  validateUploadedImageBytes,
  createComplaintValidation,
  createComplaint
);

router.get('/', protect, allowRoles('official', 'admin'), getComplaints);
router.get('/mine', protect, allowRoles('citizen'), getMyComplaints);
router.get('/community', protect, allowRoles('citizen'), getCommunityComplaints);
router.get('/:id', protect, getComplaintById);

router.post('/:id/upvote', protect, allowRoles('citizen'), toggleUpvote);

router.patch(
  '/:id/feedback',
  protect,
  allowRoles('citizen'),
  feedbackValidation,
  submitFeedback
);

router.patch(
  '/:id/status',
  protect,
  allowRoles('official', 'admin'),
  updateStatusValidation,
  updateComplaintStatus
);

router.patch(
  '/:id/assign',
  protect,
  allowRoles('admin'),
  assignValidation,
  assignComplaint
);

module.exports = router;
