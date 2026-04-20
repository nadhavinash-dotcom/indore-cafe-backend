const express = require('express');
const { DeliveryPartner, Order, Setting, Subscription, SupportTicket } = require('../models');
const { serializeDoc } = require('../lib/serializers');
const { getISTDateString } = require('../services/timeService');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/admin/dashboard/stats
router.get('/dashboard/stats', verifyToken('admin'), async (req, res) => {
  const today = getISTDateString();
  const monthPrefix = today.slice(0, 7);
  const [activeSubscribers, trialSubscribers, todayOrders, todayDelivered, openTickets, partnersOnDuty, todayRevenueDocs, monthRevenueDocs] = await Promise.all([
    Subscription.countDocuments({ status: 'active', plan_type: 'monthly' }),
    Subscription.countDocuments({ status: 'active', plan_type: 'trial' }),
    Order.countDocuments({ delivery_date: today, status: { $ne: 'cancelled' } }),
    Order.countDocuments({ delivery_date: today, status: 'delivered' }),
    SupportTicket.countDocuments({ status: 'open' }),
    DeliveryPartner.countDocuments({ is_on_duty: true }),
    Subscription.find({ created_at: { $gte: new Date(`${today}T00:00:00.000Z`), $lt: new Date(`${today}T23:59:59.999Z`) } }, 'amount_paid').lean(),
    Subscription.find({
      created_at: {
        $gte: new Date(`${monthPrefix}-01T00:00:00.000Z`),
        $lt: new Date(`${monthPrefix}-31T23:59:59.999Z`),
      },
    }, 'amount_paid').lean(),
  ]);

  const revenueToday = todayRevenueDocs.reduce((sum, item) => sum + (item.amount_paid || 0), 0);
  const revenueMonth = monthRevenueDocs.reduce((sum, item) => sum + (item.amount_paid || 0), 0);

  res.json({
    activeSubscribers, trialSubscribers, todayOrders, todayDelivered,
    revenueToday, revenueMonth, openTickets, partnersOnDuty,
  });
});

// GET /api/admin/revenue/summary
router.get('/revenue/summary', verifyToken('admin'), async (req, res) => {
  const { period = 'week' } = req.query;
  const subscriptions = await Subscription.find({})
    .populate('customer_id', 'name phone')
    .sort({ created_at: -1 })
    .lean();

  const grouped = new Map();
  for (const subscription of subscriptions) {
    const createdAt = new Date(subscription.created_at);
    let key;
    if (period === 'day') key = createdAt.toISOString().slice(0, 10);
    else if (period === 'week') {
      const firstDay = new Date(Date.UTC(createdAt.getUTCFullYear(), 0, 1));
      const week = Math.ceil((((createdAt - firstDay) / 86400000) + firstDay.getUTCDay() + 1) / 7);
      key = `${createdAt.getUTCFullYear()}-${String(week).padStart(2, '0')}`;
    } else key = createdAt.toISOString().slice(0, 7);

    const entry = grouped.get(key) || { revenue: 0, count: 0 };
    entry.revenue += subscription.amount_paid || 0;
    entry.count += 1;
    grouped.set(key, entry);
  }

  const data = [...grouped.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => (period === 'day'
      ? { date: key, ...value }
      : period === 'week'
        ? { week: key, ...value }
        : { month: key, ...value }));

  const transactions = subscriptions.slice(0, 100).map((subscription) => serializeDoc({
    ...subscription,
    customer_name: subscription.customer_id?.name || null,
    phone: subscription.customer_id?.phone || null,
  }));

  res.json({ data, transactions });
});

// GET /api/admin/settings
router.get('/settings', verifyToken('admin'), async (req, res) => {
  const settings = await Setting.find({}).lean();
  const obj = {};
  settings.forEach(s => { obj[s.key] = s.value; });
  res.json({ settings: obj });
});

// PUT /api/admin/settings
router.put('/settings', verifyToken('admin'), async (req, res) => {
  for (const [key, value] of Object.entries(req.body)) {
    await Setting.updateOne(
      { key },
      { $set: { value: String(value), updated_at: new Date() } },
      { upsert: true }
    );
  }
  res.json({ success: true });
});

module.exports = router;
