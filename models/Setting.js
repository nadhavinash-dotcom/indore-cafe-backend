const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true },
  value: { type: String, required: true },
  description: { type: String, default: '' },
  updated_at: { type: Date, default: Date.now },
}, {
  timestamps: false,
});

module.exports = mongoose.models.Setting || mongoose.model('Setting', settingSchema);
