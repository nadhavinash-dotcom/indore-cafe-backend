require('./helpers/testApp');

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

const { app } = require('../server');
const { connectDB } = require('../config/database');
const { AdminUser, Customer, DeliveryPartner, OtpStore } = require('../models');

test.before(async () => {
  await connectDB();
});

test.after(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
});

test('verify-otp creates a customer when the phone is new', async () => {
  await OtpStore.deleteMany({});
  await Customer.deleteMany({});

  await OtpStore.create({
    phone: '9999999999',
    otp: '123456',
    expires_at: new Date(Date.now() + 60 * 1000),
    attempts: 0,
    send_count: 1,
    send_window_start: new Date(),
  });

  const response = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone: '9999999999', otp: '123456' });

  assert.equal(response.status, 200);
  assert.equal(response.body.role, 'customer');

  const customer = await Customer.findOne({ phone: '9999999999' }).lean();
  assert.ok(customer);
});

test('verify-otp returns partner role for active delivery partner', async () => {
  await OtpStore.deleteMany({});
  await DeliveryPartner.deleteMany({});

  await DeliveryPartner.create({
    name: 'Ravi',
    phone: '9800000001',
    status: 'active',
    is_on_duty: true,
  });

  await OtpStore.create({
    phone: '9800000001',
    otp: '123456',
    expires_at: new Date(Date.now() + 60 * 1000),
    attempts: 0,
    send_count: 1,
    send_window_start: new Date(),
  });

  const response = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone: '9800000001', otp: '123456' });

  assert.equal(response.status, 200);
  assert.equal(response.body.role, 'partner');
  assert.equal(response.body.user.isOnDuty, true);
});

test('admin login succeeds against mongoose-backed admin users', async () => {
  await AdminUser.deleteMany({});

  const bcrypt = require('bcryptjs');
  const password_hash = await bcrypt.hash('Admin@123', 10);
  await AdminUser.create({
    email: 'admin@cafeindoori.com',
    password_hash,
    name: 'Admin',
  });

  const response = await request(app)
    .post('/api/auth/admin/login')
    .send({ email: 'admin@cafeindoori.com', password: 'Admin@123' });

  assert.equal(response.status, 200);
  assert.equal(response.body.user.email, 'admin@cafeindoori.com');
});
