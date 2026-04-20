const { Order, Subscription } = require('../models');
const { getISTDateString, getTomorrowISTDateString } = require('./timeService');

async function generateDailyOrders() {
  const tomorrow = getTomorrowISTDateString();

  const activeSubscriptions = await Subscription.find({
    status: 'active',
    end_date: { $gte: tomorrow },
  }).lean();

  let created = 0;

  for (const sub of activeSubscriptions) {
    // Check if paused for tomorrow
    if (sub.pause_start && sub.pause_end) {
      if (tomorrow >= sub.pause_start && tomorrow <= sub.pause_end) continue;
    }

    const mealsToCreate = sub.meal_type === 'both' ? ['lunch', 'dinner'] : [sub.meal_type];

    for (const mealType of mealsToCreate) {
      const exists = await Order.findOne({
        customer_id: sub.customer_id,
        meal_type: mealType,
        delivery_date: tomorrow,
      }).lean();
      if (!exists) {
        await Order.create({
          subscription_id: sub._id,
          customer_id: sub.customer_id,
          meal_type: mealType,
          delivery_date: tomorrow,
          status: 'pending',
        });
        created++;
      }
    }
  }

  console.log(`[Cron] Generated ${created} orders for ${tomorrow}`);
  return created;
}

async function checkSubscriptionExpiry() {
  const today = getISTDateString();

  const result = await Subscription.updateMany(
    { status: 'active', end_date: { $lt: today } },
    { $set: { status: 'expired' } }
  );

  console.log(`[Cron] Marked ${result.modifiedCount} subscriptions as expired`);
  return result.modifiedCount;
}

module.exports = { generateDailyOrders, checkSubscriptionExpiry };
