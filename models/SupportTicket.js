const mongoose = require('mongoose');

const supportTicketSchema = new mongoose.Schema({
  customer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
  category: { type: String, default: 'other' },
  subject: { type: String, required: true },
  description: { type: String, default: '' },
  status: { type: String, default: 'open', index: true },
  priority: { type: String, default: 'normal' },
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
});

module.exports = mongoose.models.SupportTicket || mongoose.model('SupportTicket', supportTicketSchema);
