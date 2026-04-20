const mongoose = require('mongoose');

const notificationLogSchema = new mongoose.Schema({
  recipient_type: { type: String, required: true, index: true },
  recipient_id: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
  status: { type: String, default: 'sent' },
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false },
});

notificationLogSchema.index({ recipient_type: 1, recipient_id: 1 });

module.exports = mongoose.models.NotificationLog || mongoose.model('NotificationLog', notificationLogSchema);
