const express = require('express');
const { body, validationResult } = require('express-validator');
const { Customer, Subscription, Order, SupportTicket } = require('../models');
const { serializeDoc } = require('../lib/serializers');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/customer/profile
router.get('/profile', verifyToken('customer'), async (req, res) => {
  const customer = await Customer.findById(req.user.id).lean();
  if (!customer) return res.status(404).json({ error: 'NOT_FOUND' });
  res.json({ customer: serializeDoc(customer) });
});

// PUT /api/customer/profile
router.put('/profile', verifyToken('customer'),
  body('name').optional().notEmpty(),
  body('area').optional(),
  async (req, res) => {
    const fields = ['name', 'address_line1', 'address_line2', 'area', 'landmark', 'pincode', 'meal_preference', 'special_instructions'];
    const updates = {};
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates[f] = req.body[f];
      }
    }
    if (!Object.keys(updates).length) return res.status(400).json({ error: 'NO_FIELDS' });
    const customer = await Customer.findByIdAndUpdate(req.user.id, { $set: updates }, { new: true, lean: true });
    res.json({ success: true, customer: serializeDoc(customer) });
  }
);

// Admin: GET /api/admin/customers
router.get('/', verifyToken('admin'), async (req, res) => {
  const { search, area, plan_type, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }
  if (area) filter.area = area;

  const [customers, total] = await Promise.all([
    Customer.find(filter)
      .sort({ created_at: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .lean(),
    Customer.countDocuments(filter),
  ]);

  const customerIds = customers.map((customer) => customer._id);
  const subscriptions = await Subscription.find({ customer_id: { $in: customerIds } })
    .sort({ created_at: -1 })
    .lean();

  const latestSubByCustomer = new Map();
  for (const subscription of subscriptions) {
    const key = String(subscription.customer_id);
    if (!latestSubByCustomer.has(key)) {
      latestSubByCustomer.set(key, subscription);
    }
  }

  const payload = customers
    .map((customer) => {
      const latestSub = latestSubByCustomer.get(String(customer._id));
      return serializeDoc({
        ...customer,
        sub_status: latestSub?.status || null,
        plan_type: latestSub?.plan_type || null,
        sub_end_date: latestSub?.end_date || null,
      });
    })
    .filter((customer) => !plan_type || customer.plan_type === plan_type);

  res.json({ customers: payload, total });
});

// Admin: GET /api/admin/customers/:id
router.get('/:id', verifyToken('admin'), async (req, res) => {
  const customer = await Customer.findById(req.params.id).lean();
  if (!customer) return res.status(404).json({ error: 'NOT_FOUND' });
  const [subscriptions, orders, tickets] = await Promise.all([
    Subscription.find({ customer_id: req.params.id }).sort({ created_at: -1 }).lean(),
    Order.find({ customer_id: req.params.id }).sort({ delivery_date: -1 }).limit(30).lean(),
    SupportTicket.find({ customer_id: req.params.id }).sort({ created_at: -1 }).lean(),
  ]);
  res.json({
    customer: serializeDoc(customer),
    subscriptions: serializeDoc(subscriptions),
    orders: serializeDoc(orders),
    tickets: serializeDoc(tickets),
  });
});

module.exports = router;
