const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  actor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  actorEmail: {
    type: String,
    lowercase: true,
    trim: true,
    default: '',
  },
  action: {
    type: String,
    required: true,
    trim: true,
    index: true,
  },
  target: {
    type: String,
    trim: true,
    default: '',
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  ip: {
    type: String,
    trim: true,
    default: '',
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ actor: 1, timestamp: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
