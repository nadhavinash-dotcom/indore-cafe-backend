const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true, unique: true, index: true },
  address_line1: { type: String, default: '' },
  address_line2: { type: String, default: '' },
  area: { type: String, default: 'Other', index: true },
  landmark: { type: String, default: '' },
  city: { type: String, default: 'Indore' },
  pincode: { type: String, default: '' },
  meal_preference: { type: String, default: 'veg' },
  special_instructions: { type: String, default: '' },
  push_token: { type: String, default: '' },
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false },
});

module.exports = mongoose.models.Customer || mongoose.model('Customer', customerSchema);
