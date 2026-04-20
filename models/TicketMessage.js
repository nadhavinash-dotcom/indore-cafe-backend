const mongoose = require('mongoose');

const ticketMessageSchema = new mongoose.Schema({
  ticket_id: { type: mongoose.Schema.Types.ObjectId, ref: 'SupportTicket', required: true, index: true },
  sender_type: { type: String, required: true },
  sender_name: { type: String, default: '' },
  content: { type: String, required: true },
  is_internal: { type: Boolean, default: false },
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false },
});

ticketMessageSchema.index({ ticket_id: 1, created_at: 1 });

module.exports = mongoose.models.TicketMessage || mongoose.model('TicketMessage', ticketMessageSchema);
