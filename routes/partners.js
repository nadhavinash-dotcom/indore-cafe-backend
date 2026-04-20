const express = require('express');
const { body, validationResult } = require('express-validator');
const { Customer, DeliveryPartner, Order } = require('../models');
const { serializeDoc } = require('../lib/serializers');
const { getISTDateString } = require('../services/timeService');
const { verifyToken } = require('../middleware/auth');
const { onOrderStatusChange } = require('../services/notificationService');

const router = express.Router();

// GET /api/partner/orders/today
router.get('/orders/today', verifyToken('partner'), async (req, res) => {
  const today = getISTDateString();
  const orders = await Order.find({
    partner_id: req.user.id,
    delivery_date: today,
    status: { $ne: 'cancelled' },
  })
    .populate('customer_id', 'name phone address_line1 address_line2 area landmark pincode meal_preference special_instructions')
    .sort({ 'customer_id.area': 1, 'customer_id.name': 1 })
    .lean();
  res.json({
    orders: orders.map((order) => serializeDoc({
      ...order,
      customer_name: order.customer_id?.name || null,
      phone: order.customer_id?.phone || null,
      address_line1: order.customer_id?.address_line1 || null,
      address_line2: order.customer_id?.address_line2 || null,
      area: order.customer_id?.area || null,
      landmark: order.customer_id?.landmark || null,
      pincode: order.customer_id?.pincode || null,
      meal_preference: order.customer_id?.meal_preference || null,
      special_instructions: order.customer_id?.special_instructions || null,
    })),
    date: today,
  });
});

// PUT /api/partner/orders/:id/status
router.put('/orders/:id/status', verifyToken('partner'), async (req, res) => {
  const { status } = req.body;
  const validTransitions = { confirmed: 'picked_up', picked_up: 'in_transit', in_transit: 'delivered' };

  const order = await Order.findOne({ _id: req.params.id, partner_id: req.user.id }).lean();
  if (!order) return res.status(404).json({ error: 'NOT_FOUND' });

  const nextStatus = validTransitions[order.status];
  if (!nextStatus || nextStatus !== status) {
    return res.status(400).json({ error: 'INVALID_TRANSITION', message: `Cannot move from ${order.status} to ${status}` });
  }

  const tsField = { picked_up: 'status_picked_up_at', in_transit: 'status_in_transit_at', delivered: 'status_delivered_at' }[status];
  await Order.updateOne({ _id: req.params.id }, { $set: { status, [tsField]: new Date() } });

  onOrderStatusChange(order, status).catch(() => {});

  res.json({ success: true, status });
});

// PUT /api/partner/duty
router.put('/duty', verifyToken('partner'), async (req, res) => {
  const { isOnDuty } = req.body;
  await DeliveryPartner.updateOne({ _id: req.user.id }, { $set: { is_on_duty: !!isOnDuty } });
  res.json({ success: true, isOnDuty: !!isOnDuty });
});

// GET /api/partner/profile
router.get('/profile', verifyToken('partner'), async (req, res) => {
  const partner = await DeliveryPartner.findById(req.user.id).lean();
  res.json({ partner: serializeDoc(partner) });
});

// Admin: GET /api/admin/partners
router.get('/', verifyToken('admin'), async (req, res) => {
  const today = getISTDateString();
  const partners = await DeliveryPartner.find({}).sort({ name: 1 }).lean();
  const partnerIds = partners.map((partner) => partner._id);
  const orders = await Order.find({ partner_id: { $in: partnerIds }, delivery_date: today }).lean();

  const metrics = new Map();
  for (const order of orders) {
    const key = String(order.partner_id);
    const entry = metrics.get(key) || { today_total: 0, today_delivered: 0 };
    if (order.status !== 'cancelled') entry.today_total += 1;
    if (order.status === 'delivered') entry.today_delivered += 1;
    metrics.set(key, entry);
  }

  res.json({
    partners: partners.map((partner) => serializeDoc({
      ...partner,
      today_total: metrics.get(String(partner._id))?.today_total || 0,
      today_delivered: metrics.get(String(partner._id))?.today_delivered || 0,
    })),
  });
});

// Admin: POST /api/admin/partners
router.post('/', verifyToken('admin'),
  body('name').notEmpty(),
  body('phone').isLength({ min: 10, max: 10 }).isNumeric(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: 'VALIDATION_ERROR' });

    const { name, phone, vehicleType, areas } = req.body;
    try {
      const partner = await DeliveryPartner.create({
        name,
        phone,
        vehicle_type: vehicleType || 'bike',
        area_coverage: areas || [],
      });
      res.json({ success: true, partner: serializeDoc(partner.toObject()) });
    } catch (e) {
      if (e.code === 11000) return res.status(400).json({ error: 'PHONE_EXISTS', message: 'Phone number already registered' });
      throw e;
    }
  }
);

// Admin: PUT /api/admin/partners/:id
router.put('/:id', verifyToken('admin'), async (req, res) => {
  const { status, isOnDuty, vehicleType, areas } = req.body;
  const updates = {};
  if (status !== undefined) updates.status = status;
  if (isOnDuty !== undefined) updates.is_on_duty = !!isOnDuty;
  if (vehicleType) updates.vehicle_type = vehicleType;
  if (areas) updates.area_coverage = areas;
  if (!Object.keys(updates).length) return res.status(400).json({ error: 'NO_FIELDS' });
  await DeliveryPartner.updateOne({ _id: req.params.id }, { $set: updates });
  res.json({ success: true });
});

module.exports = router;
