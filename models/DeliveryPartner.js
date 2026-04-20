const mongoose = require('mongoose');

const deliveryPartnerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true, unique: true, index: true },
  vehicle_type: { type: String, default: 'bike' },
  area_coverage: { type: [String], default: [] },
  status: { type: String, default: 'active', index: true },
  is_on_duty: { type: Boolean, default: false },
  push_token: { type: String, default: '' },
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false },
});

module.exports = mongoose.models.DeliveryPartner || mongoose.model('DeliveryPartner', deliveryPartnerSchema);
