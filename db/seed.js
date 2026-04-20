process.env.TZ = 'Asia/Kolkata';
require('dotenv').config();

const bcrypt = require('bcryptjs');
const { connectDB } = require('../config/database');
const {
  AdminUser,
  Customer,
  DeliveryPartner,
  KitchenPrepList,
  NotificationLog,
  Order,
  OtpStore,
  Setting,
  Subscription,
  SupportTicket,
  TicketMessage,
} = require('../models');
const { getISTDateString, addDays } = require('../services/timeService');
const { generateKitchenListForDate } = require('../services/kitchenService');

const today = getISTDateString();

async function seed() {
  await connectDB();

  await NotificationLog.deleteMany({});
  await OtpStore.deleteMany({});
  await TicketMessage.deleteMany({});
  await SupportTicket.deleteMany({});
  await KitchenPrepList.deleteMany({});
  await Order.deleteMany({});
  await Subscription.deleteMany({});
  await Customer.deleteMany({});
  await DeliveryPartner.deleteMany({});
  await Setting.deleteMany({});
  await AdminUser.deleteMany({});

  await seedAdmin();
  const partners = await seedPartners();
  const customers = await seedCustomers();
  const subscriptions = await seedSubscriptions(customers);
  await seedOrders(subscriptions, partners);
  await seedSettings();
  await seedKitchenLists();
  await seedSupportTickets(customers);

  console.log('\nSeed complete!');
}

async function seedAdmin() {
  const hash = await bcrypt.hash('Admin@123', 10);
  await AdminUser.create({
    email: 'admin@cafeindoori.com',
    password_hash: hash,
    name: 'Cafe Admin',
  });
  console.log('Admin seeded');
}

async function seedPartners() {
  const partners = [
    { name: 'Rahul Verma', phone: '9800000001', vehicle_type: 'bike', area_coverage: ['Vijay Nagar', 'Scheme 54'], is_on_duty: true },
    { name: 'Suresh Kumar', phone: '9800000002', vehicle_type: 'bike', area_coverage: ['Palasia', 'AB Road'], is_on_duty: true },
    { name: 'Amit Singh', phone: '9800000003', vehicle_type: 'bike', area_coverage: ['Bengali Square', 'Nipania'], is_on_duty: false },
    { name: 'Deepak Patel', phone: '9800000004', vehicle_type: 'cycle', area_coverage: ['Rau', 'Other'], is_on_duty: true },
    { name: 'Vikram Sharma', phone: '9800000005', vehicle_type: 'bike', area_coverage: ['Vijay Nagar', 'Palasia'], is_on_duty: false },
  ];
  const docs = await DeliveryPartner.insertMany(partners);
  console.log('Partners seeded');
  return docs;
}

async function seedCustomers() {
  const areas = ['Vijay Nagar', 'Palasia', 'Scheme 54', 'AB Road', 'Bengali Square', 'Rau', 'Nipania', 'Other'];
  const prefs = ['veg', 'veg', 'veg', 'nonveg', 'nonveg', 'jain'];
  const names = [
    'Priya Sharma', 'Rahul Gupta', 'Anita Patel', 'Vikash Jain', 'Sunita Verma',
    'Manoj Tiwari', 'Kavita Soni', 'Amit Dubey', 'Ritu Agarwal', 'Sanjay Yadav',
    'Neha Malviya', 'Rohit Chouhan', 'Pooja Saxena', 'Deepak Bhatt', 'Meena Rawat',
    'Aakash Trivedi', 'Shweta Pandey', 'Vishal Nair', 'Anjali Mishra', 'Kiran Joshi',
    'Sachin Rathore', 'Divya Chauhan', 'Nikhil Parmar', 'Rekha Dixit', 'Tarun Lodhi',
    'Suman Kaur', 'Harish Srivastava', 'Pallavi Mehta', 'Gaurav Thakur', 'Lata Pathak',
  ];

  const docs = await Customer.insertMany(
    names.map((name, index) => ({
      name,
      phone: `98001${String(index + 1).padStart(5, '0')}`,
      address_line1: `${index + 1} Main Street`,
      area: areas[index % areas.length],
      pincode: '452001',
      meal_preference: prefs[index % prefs.length],
    }))
  );

  console.log('Customers seeded');
  return docs;
}

async function seedSubscriptions(customers) {
  const docs = [];
  const mealTypes = ['both', 'lunch', 'dinner'];

  for (let index = 0; index < 15; index++) {
    docs.push({
      customer_id: customers[index]._id,
      plan_type: 'monthly',
      meal_type: mealTypes[index % 3],
      start_date: addDays(today, -10),
      end_date: addDays(today, 20),
      status: 'active',
      amount_paid: 4800,
      payment_id: `pay_mock_${index + 1}`,
      razorpay_order_id: `order_mock_${index + 1}`,
    });
  }

  for (let index = 15; index < 20; index++) {
    docs.push({
      customer_id: customers[index]._id,
      plan_type: 'trial',
      meal_type: 'both',
      start_date: addDays(today, -2),
      end_date: addDays(today, 5),
      status: 'active',
      amount_paid: 1400,
      payment_id: `pay_mock_trial_${index - 14}`,
      razorpay_order_id: `order_mock_trial_${index - 14}`,
    });
  }

  for (let index = 20; index < 23; index++) {
    docs.push({
      customer_id: customers[index]._id,
      plan_type: 'monthly',
      meal_type: 'both',
      start_date: addDays(today, -15),
      end_date: addDays(today, 15),
      status: 'paused',
      amount_paid: 4800,
      payment_id: `pay_mock_paused_${index - 19}`,
      razorpay_order_id: `order_mock_paused_${index - 19}`,
      pause_start: addDays(today, -1),
      pause_end: addDays(today, 2),
    });
  }

  for (let index = 23; index < 25; index++) {
    docs.push({
      customer_id: customers[index]._id,
      plan_type: 'trial',
      meal_type: 'both',
      start_date: addDays(today, -10),
      end_date: addDays(today, -3),
      status: 'expired',
      amount_paid: 1400,
      payment_id: `pay_mock_expired_${index - 22}`,
      razorpay_order_id: `order_mock_expired_${index - 22}`,
    });
  }

  const inserted = await Subscription.insertMany(docs);
  console.log('Subscriptions seeded');
  return inserted;
}

async function seedOrders(subscriptions, partners) {
  const statuses = ['delivered', 'delivered', 'delivered', 'in_transit', 'confirmed', 'pending', 'cancelled'];
  const docs = [];
  let count = 0;
  const days = [0, -1, -2, -3, -4, -5, -6, -7, -8, -9, -10, -11, -12, -13];

  for (const day of days) {
    if (count >= 80) break;
    const dateStr = addDays(today, day);
    subscriptions.forEach((sub, index) => {
      if (count >= 80) return;
      const mealsToCreate = sub.meal_type === 'both' ? ['lunch', 'dinner'] : [sub.meal_type];
      mealsToCreate.forEach((mealType) => {
        if (count >= 80) return;
        const isToday = dateStr === today;
        docs.push({
          subscription_id: sub._id,
          customer_id: sub.customer_id,
          meal_type: mealType,
          delivery_date: dateStr,
          status: isToday ? ['pending', 'confirmed', 'picked_up', 'in_transit'][count % 4] : statuses[(count + index) % statuses.length],
          partner_id: partners.length ? partners[index % partners.length]._id : null,
        });
        count += 1;
      });
    });
  }

  await Order.insertMany(docs);
  console.log(`Orders seeded (${docs.length} orders)`);
}

async function seedSettings() {
  await Setting.insertMany([
    { key: 'lunch_cutoff', value: '09:00', description: 'Lunch order cutoff time (HH:MM IST)', updated_at: new Date() },
    { key: 'dinner_cutoff', value: '16:00', description: 'Dinner order cutoff time (HH:MM IST)', updated_at: new Date() },
    { key: 'monthly_both_price', value: '480000', description: 'Monthly both meals price in paise', updated_at: new Date() },
    { key: 'monthly_single_price', value: '288000', description: 'Monthly single meal price in paise', updated_at: new Date() },
    { key: 'trial_both_price', value: '140000', description: 'Trial both meals price in paise', updated_at: new Date() },
    { key: 'trial_single_price', value: '84000', description: 'Trial single meal price in paise', updated_at: new Date() },
    { key: 'closed_dates', value: '[]', description: 'JSON array of closed dates YYYY-MM-DD', updated_at: new Date() },
    { key: 'coupons', value: '[{\"code\":\"INDOORI10\",\"type\":\"percent\",\"value\":10},{\"code\":\"TRIAL50\",\"type\":\"flat\",\"value\":5000}]', description: 'Active coupons JSON', updated_at: new Date() },
  ]);
  console.log('Settings seeded');
}

async function seedKitchenLists() {
  await generateKitchenListForDate(today, 'lunch', true);
  await generateKitchenListForDate(today, 'dinner', true);
  console.log('Kitchen prep lists seeded');
}

async function seedSupportTickets(customers) {
  const categories = ['delivery_issue', 'meal_quality', 'payment', 'subscription', 'other'];
  const subjects = [
    'Tiffin late tha aaj',
    'Khana thanda tha',
    'Payment deduct hua par subscription nahi mila',
    'Subscription pause karna hai',
    'Delivery address change karna hai',
  ];

  for (let index = 0; index < 5; index++) {
    const ticket = await SupportTicket.create({
      customer_id: customers[index]._id,
      category: categories[index],
      subject: subjects[index],
      description: `${subjects[index]} - please help.`,
      status: 'open',
      priority: index === 2 ? 'high' : 'normal',
    });

    await TicketMessage.create({
      ticket_id: ticket._id,
      sender_type: 'customer',
      sender_name: 'Customer',
      content: subjects[index],
    });
  }

  console.log('Support tickets seeded');
}

seed().then(() => process.exit(0)).catch((error) => {
  console.error(error);
  process.exit(1);
});
