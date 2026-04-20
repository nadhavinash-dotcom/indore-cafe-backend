const mongoose = require('mongoose');

const kitchenPrepListSchema = new mongoose.Schema({
  prep_date: { type: String, required: true },
  meal_type: { type: String, required: true },
  total_count: { type: Number, default: 0 },
  veg_count: { type: Number, default: 0 },
  nonveg_count: { type: Number, default: 0 },
  jain_count: { type: Number, default: 0 },
  special_count: { type: Number, default: 0 },
  meal_data: { type: mongoose.Schema.Types.Mixed, default: {} },
  generated_at: { type: Date, default: Date.now },
  is_manual_refresh: { type: Boolean, default: false },
}, {
  timestamps: false,
});

kitchenPrepListSchema.index({ prep_date: 1, meal_type: 1 }, { unique: true });

module.exports = mongoose.models.KitchenPrepList || mongoose.model('KitchenPrepList', kitchenPrepListSchema);
