const mongoose = require('mongoose');

const otpStoreSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true, index: true },
  otp: { type: String, required: true },
  expires_at: { type: Date, required: true, index: true },
  attempts: { type: Number, default: 0 },
  send_count: { type: Number, default: 1 },
  send_window_start: { type: Date, default: Date.now },
}, {
  timestamps: false,
});

module.exports = mongoose.models.OtpStore || mongoose.model('OtpStore', otpStoreSchema);
