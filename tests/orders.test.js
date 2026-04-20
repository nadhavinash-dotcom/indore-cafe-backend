require('./helpers/testApp');

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const { app } = require('../server');
const { connectDB } = require('../config/database');
const { Customer, DeliveryPartner, Subscription, Order, Setting } = require('../models');

test.before(async () => {
  await connectDB();
});

test.after(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
});

test('customer today orders returns partner fields without changing payload shape', async () => {
  await mongoose.connection.db.dropDatabase();

  const customer = await Customer.create({ name: 'Asha', phone: '9000000001' });
  const partner = await DeliveryPartner.create({ name: 'Ravi', phone: '9800000002' });
  const token = jwt.sign({ id: String(customer._id), role: 'customer', name: customer.name }, process.env.JWT_SECRET);

  await Order.create({
    customer_id: customer._id,
    partner_id: partner._id,
    meal_type: 'lunch',
    delivery_date: '2026-04-20',
    status: 'confirmed',
  });

  const response = await request(app)
    .get('/api/orders/today')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body.orders));
  assert.equal(response.body.orders[0].partner_name, 'Ravi');
});

test('payment verify creates an active subscription in mongodb', async () => {
  await mongoose.connection.db.dropDatabase();

  const customer = await Customer.create({ name: 'Asha', phone: '9000000001' });
  const token = jwt.sign({ id: String(customer._id), role: 'customer', name: customer.name }, process.env.JWT_SECRET);

  await Setting.create({ key: 'coupons', value: '[]', description: 'Coupon definitions' });

  const response = await request(app)
    .post('/api/payment/verify')
    .set('Authorization', `Bearer ${token}`)
    .send({
      razorpay_payment_id: 'pay_mock_1',
      razorpay_order_id: 'order_mock_1',
      razorpay_signature: '',
      planType: 'monthly',
      mealType: 'both',
      amount: 480000,
    });

  assert.equal(response.status, 200);
  assert.equal(response.body.subscription.status, 'active');

  const sub = await Subscription.findOne({ customer_id: customer._id }).lean();
  assert.ok(sub);
});
