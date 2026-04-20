const express = require('express');
const { body, validationResult } = require('express-validator');
const { Subscription } = require('../models');
const { serializeDoc } = require('../lib/serializers');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/customer/subscription
router.get('/', verifyToken('customer'), async (req, res) => {
  const sub = await Subscription.findOne({
    customer_id: req.user.id,
    status: { $in: ['active', 'paused'] },
  }).sort({ created_at: -1 }).lean();
  res.json({ subscription: sub ? serializeDoc(sub) : null });
});

// POST /api/customer/subscription/pause
router.post('/pause', verifyToken('customer'),
  body('startDate').matches(/^\d{4}-\d{2}-\d{2}$/),
  body('endDate').matches(/^\d{4}-\d{2}-\d{2}$/),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: 'VALIDATION_ERROR' });

    const sub = await Subscription.findOne({ customer_id: req.user.id, status: 'active' }).lean();
    if (!sub) return res.status(400).json({ error: 'NO_ACTIVE_SUB', message: 'Koi active subscription nahi hai.' });

    const { startDate, endDate } = req.body;
    await Subscription.updateOne(
      { _id: sub._id },
      { $set: { status: 'paused', pause_start: startDate, pause_end: endDate } }
    );
    res.json({ success: true, message: `Subscription ${startDate} se ${endDate} tak pause ho jayegi.` });
  }
);

// POST /api/customer/subscription/cancel
router.post('/cancel', verifyToken('customer'), async (req, res) => {
  const sub = await Subscription.findOne({
    customer_id: req.user.id,
    status: { $in: ['active', 'paused'] },
  }).lean();
  if (!sub) return res.status(400).json({ error: 'NO_SUB' });
  await Subscription.updateOne({ _id: sub._id }, { $set: { status: 'cancelled' } });
  res.json({ success: true, message: 'Subscription cancel ho gayi.' });
});

// Admin: GET all subscriptions
router.get('/all', verifyToken('admin'), async (req, res) => {
  const { status, plan_type, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (plan_type) filter.plan_type = plan_type;
  const [subs, total] = await Promise.all([
    Subscription.find(filter)
      .populate('customer_id', 'name phone area')
      .sort({ created_at: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .lean(),
    Subscription.countDocuments(filter),
  ]);

  res.json({
    subscriptions: subs.map((sub) => serializeDoc({
      ...sub,
      customer_name: sub.customer_id?.name || null,
      phone: sub.customer_id?.phone || null,
      area: sub.customer_id?.area || null,
    })),
    total,
  });
});

module.exports = router;
