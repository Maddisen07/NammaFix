const mongoose = require('mongoose');
const { CATEGORIES, STATUSES, PRIORITIES, WARDS } = require('../utils/constants');

const historyEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: STATUSES,
      required: true,
    },
    remark: {
      type: String,
      trim: true,
      default: '',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const complaintSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: CATEGORIES,
        message: 'Invalid complaint category',
      },
    },
    ward: {
      type: String,
      required: [true, 'Please select your ward'],
      enum: {
        values: WARDS,
        message: 'Invalid Bangalore ward',
      },
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
    },
    location: {
      lat: { type: Number },
      lng: { type: Number },
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: STATUSES,
      default: 'Pending',
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'Medium',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    upvotes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    feedback: {
      type: String,
      trim: true,
      maxlength: [500, 'Feedback comment cannot exceed 500 characters'],
      default: '',
    },
    feedbackAt: {
      type: Date,
      default: null,
    },
    history: [historyEntrySchema],
  },
  {
    timestamps: true,
  }
);

complaintSchema.index({ createdAt: -1 });
complaintSchema.index({ status: 1, createdAt: -1 });
complaintSchema.index({ ward: 1, createdAt: -1 });
complaintSchema.index({ category: 1 });
complaintSchema.index({ assignedTo: 1, createdAt: -1 });
complaintSchema.index({ createdBy: 1, createdAt: -1 });

module.exports = mongoose.model('Complaint', complaintSchema);
