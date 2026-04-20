require('./helpers/testApp');

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const mongoose = require('mongoose');

test.after(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
});

test('database module exposes an async connectDB function', async () => {
  const database = require('../config/database');

  assert.equal(typeof database.connectDB, 'function');
  await assert.doesNotReject(async () => {
    await database.connectDB();
  });
});

test('connectDB connects mongoose exactly once', async () => {
  const { connectDB } = require('../config/database');

  await connectDB();
  assert.equal(mongoose.connection.readyState, 1);

  await connectDB();
  assert.equal(mongoose.connection.readyState, 1);
});

test('package scripts no longer reference sqlite migration commands', () => {
  const pkg = JSON.parse(fs.readFileSync(`${process.cwd()}/package.json`, 'utf8'));

  assert.ok(!pkg.scripts.migrate);
  assert.equal(pkg.scripts.seed, 'node db/seed.js');
});
