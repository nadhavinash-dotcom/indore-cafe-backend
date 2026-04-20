const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  customer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  plan_type: { type: String, required: true },
  meal_type: { type: String, required: true },
  start_date: { type: String, required: true },
  end_date: { type: String, required: true },
  status: { type: String, default: 'active', index: true },
  amount_paid: { type: Number, default: 0 },
  payment_id: { type: String, default: '' },
  razorpay_order_id: { type: String, default: '' },
  pause_start: { type: String, default: '' },
  pause_end: { type: String, default: '' },
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false },
});

subscriptionSchema.index({ customer_id: 1, status: 1 });
subscriptionSchema.index({ status: 1, end_date: 1 });

module.exports = mongoose.models.Subscription || mongoose.model('Subscription', subscriptionSchema);
