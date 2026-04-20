require('./helpers/testApp');

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const { app } = require('../server');
const { connectDB } = require('../config/database');
const { AdminUser, Customer, DeliveryPartner, NotificationLog, Order, Setting, Subscription, SupportTicket } = require('../models');

test.before(async () => {
  await connectDB();
});

test.after(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
});

test('admin dashboard returns the expected top-level stats keys', async () => {
  await mongoose.connection.db.dropDatabase();

  const admin = await AdminUser.create({ email: 'admin@test.com', password_hash: 'hash', name: 'Admin' });
  const customer = await Customer.create({ name: 'Asha', phone: '9000000001' });
  await DeliveryPartner.create({ name: 'Ravi', phone: '9800000002', is_on_duty: true });
  await Subscription.create({ customer_id: customer._id, plan_type: 'monthly', meal_type: 'both', start_date: '2026-04-01', end_date: '2026-04-30', status: 'active', amount_paid: 4800 });
  await Order.create({ customer_id: customer._id, meal_type: 'lunch', delivery_date: '2026-04-20', status: 'delivered' });
  await SupportTicket.create({ customer_id: customer._id, subject: 'Help', status: 'open' });

  const token = jwt.sign({ id: String(admin._id), role: 'admin', name: admin.name }, process.env.JWT_SECRET);
  const response = await request(app)
    .get('/api/admin/dashboard/stats')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.ok('activeSubscribers' in response.body);
  assert.ok('todayOrders' in response.body);
});

test('admin notifications returns mongo-backed logs', async () => {
  await mongoose.connection.db.dropDatabase();

  const admin = await AdminUser.create({ email: 'admin@test.com', password_hash: 'hash', name: 'Admin' });
  const customer = await Customer.create({ name: 'Asha', phone: '9000000001' });
  await NotificationLog.create({
    recipient_type: 'customer',
    recipient_id: customer._id,
    title: 'Test',
    body: 'Body',
    data: {},
    status: 'sent',
  });

  const token = jwt.sign({ id: String(admin._id), role: 'admin', name: admin.name }, process.env.JWT_SECRET);
  const response = await request(app)
    .get('/api/admin/notifications')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.logs.length, 1);
});
