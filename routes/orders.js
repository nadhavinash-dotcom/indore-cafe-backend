const express = require('express');
const { Order } = require('../models');
const { serializeDoc } = require('../lib/serializers');
const { getISTDateString } = require('../services/timeService');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/orders/today
router.get('/today', verifyToken('customer'), async (req, res) => {
  const today = getISTDateString();
  const orders = await Order.find({
    customer_id: req.user.id,
    delivery_date: today,
  })
    .populate('partner_id', 'name phone')
    .sort({ meal_type: 1 })
    .lean();

  res.json({
    orders: orders.map((order) => serializeDoc({
      ...order,
      partner_name: order.partner_id?.name || null,
      partner_phone: order.partner_id?.phone || null,
    })),
    date: today,
  });
});

// GET /api/orders/history
router.get('/history', verifyToken('customer'), async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const [orders, total] = await Promise.all([
    Order.find({ customer_id: req.user.id })
      .populate('partner_id', 'name')
      .sort({ delivery_date: -1, meal_type: 1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .lean(),
    Order.countDocuments({ customer_id: req.user.id }),
  ]);
  res.json({
    orders: orders.map((order) => serializeDoc({
      ...order,
      partner_name: order.partner_id?.name || null,
    })),
    total,
    page: Number(page),
  });
});

// GET /api/orders/:id
router.get('/:id', verifyToken('customer'), async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, customer_id: req.user.id })
    .populate('partner_id', 'name phone')
    .lean();
  if (!order) return res.status(404).json({ error: 'NOT_FOUND' });
  res.json({
    order: serializeDoc({
      ...order,
      partner_name: order.partner_id?.name || null,
      partner_phone: order.partner_id?.phone || null,
    }),
  });
});

// Admin: GET /api/admin/orders
router.get('/', verifyToken('admin'), async (req, res) => {
  const { date, status, partnerId, area, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (date) filter.delivery_date = date;
  if (status) filter.status = status;
  if (partnerId) filter.partner_id = partnerId;

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('customer_id', 'name phone area address_line1 meal_preference')
      .populate('partner_id', 'name')
      .sort({ delivery_date: -1, created_at: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .lean(),
    Order.countDocuments(filter),
  ]);

  const payload = orders
    .filter((order) => !area || order.customer_id?.area === area)
    .map((order) => serializeDoc({
      ...order,
      customer_name: order.customer_id?.name || null,
      phone: order.customer_id?.phone || null,
      area: order.customer_id?.area || null,
      address_line1: order.customer_id?.address_line1 || null,
      meal_preference: order.customer_id?.meal_preference || null,
      partner_name: order.partner_id?.name || null,
    }));

  res.json({ orders: payload, total });
});

// Admin: PUT /api/admin/orders/:id/status
router.put('/:id/status', verifyToken('admin'), async (req, res) => {
  const { status, partnerId } = req.body;
  const validStatuses = ['pending', 'confirmed', 'picked_up', 'in_transit', 'delivered', 'cancelled'];
  if (!validStatuses.includes(status)) return res.status(400).json({ error: 'INVALID_STATUS' });

  const timestampField = {
    confirmed: 'status_confirmed_at',
    picked_up: 'status_picked_up_at',
    in_transit: 'status_in_transit_at',
    delivered: 'status_delivered_at',
  }[status];

  const updates = { status };
  if (timestampField) updates[timestampField] = new Date();
  if (partnerId) updates.partner_id = partnerId;

  await Order.updateOne({ _id: req.params.id }, { $set: updates });
  res.json({ success: true });
});

// Admin: PUT /api/admin/orders/:id/reassign
router.put('/:id/reassign', verifyToken('admin'), async (req, res) => {
  const { partnerId } = req.body;
  await Order.updateOne({ _id: req.params.id }, { $set: { partner_id: partnerId } });
  res.json({ success: true });
});

module.exports = router;
