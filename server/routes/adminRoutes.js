const express = require('express');
const { body } = require('express-validator');
const {
  createOfficial,
  getUsers,
  updateUserStatus,
  deleteOfficial,
  getAuditLogs,
  getAnalytics,
} = require('../controllers/adminController');
const { protect, allowRoles } = require('../middleware/authMiddleware');
const { WARDS } = require('../utils/constants');
const { isStrongPassword, PASSWORD_POLICY_MESSAGE } = require('../utils/passwordPolicy');

const router = express.Router();

const createOfficialValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .toLowerCase(),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .custom((val) => {
      if (!isStrongPassword(val)) {
        throw new Error(PASSWORD_POLICY_MESSAGE);
      }
      return true;
    }),
  body('ward')
    .trim()
    .notEmpty()
    .withMessage('Ward is required')
    .isIn(WARDS)
    .withMessage('Please select a valid Bangalore ward'),
  body('department')
    .trim()
    .notEmpty()
    .withMessage('Department is required')
    .isLength({ max: 100 })
    .withMessage('Department cannot exceed 100 characters'),
];

const updateUserStatusValidation = [
  body('isActive').isBoolean().withMessage('isActive must be true or false'),
];

router.use(protect, allowRoles('admin'));

router.post('/officials', createOfficialValidation, createOfficial);
router.delete('/officials/:id', deleteOfficial);
router.get('/users', getUsers);
router.patch('/users/:id/status', updateUserStatusValidation, updateUserStatus);
router.get('/audit-logs', getAuditLogs);
router.get('/analytics', getAnalytics);

module.exports = router;
