const express = require('express');
const { Customer, DeliveryPartner, NotificationLog } = require('../models');
const { serializeDoc } = require('../lib/serializers');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// PUT /api/customer/push-token
router.put('/customer/push-token', verifyToken('customer'), async (req, res) => {
  const { pushToken } = req.body;
  if (!pushToken) return res.status(400).json({ error: 'Push token required' });
  await Customer.updateOne({ _id: req.user.id }, { $set: { push_token: pushToken } });
  res.json({ success: true });
});

// PUT /api/partner/push-token
router.put('/partner/push-token', verifyToken('partner'), async (req, res) => {
  const { pushToken } = req.body;
  if (!pushToken) return res.status(400).json({ error: 'Push token required' });
  await DeliveryPartner.updateOne({ _id: req.user.id }, { $set: { push_token: pushToken } });
  res.json({ success: true });
});

// GET /api/admin/notifications (notification log)
router.get('/admin/notifications', verifyToken('admin'), async (req, res) => {
  const logs = await NotificationLog.find({}).sort({ created_at: -1 }).limit(100).lean();
  res.json({ logs: serializeDoc(logs) });
});

module.exports = router;
