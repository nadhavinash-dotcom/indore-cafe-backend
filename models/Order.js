const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  subscription_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription', default: null },
  customer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  meal_type: { type: String, required: true },
  delivery_date: { type: String, required: true, index: true },
  status: { type: String, default: 'pending', index: true },
  partner_id: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliveryPartner', default: null, index: true },
  special_note: { type: String, default: '' },
  status_confirmed_at: { type: Date, default: null },
  status_picked_up_at: { type: Date, default: null },
  status_in_transit_at: { type: Date, default: null },
  status_delivered_at: { type: Date, default: null },
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false },
});

orderSchema.index({ customer_id: 1, meal_type: 1, delivery_date: 1 }, { unique: true });

module.exports = mongoose.models.Order || mongoose.model('Order', orderSchema);
