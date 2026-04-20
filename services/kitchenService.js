const { KitchenPrepList, Order } = require('../models');
const { getISTDateString, getISTTimeString } = require('./timeService');

async function generateKitchenListForDate(dateStr, mealType, isManual = false) {
  const orders = await Order.find({
    delivery_date: dateStr,
    meal_type: mealType,
    status: { $ne: 'cancelled' },
  })
    .populate('customer_id', 'name phone address_line1 address_line2 area landmark pincode meal_preference special_instructions')
    .populate('partner_id', 'name')
    .sort({ 'customer_id.area': 1, 'customer_id.name': 1 })
    .lean();

  const summary = { veg: 0, nonveg: 0, jain: 0, special: 0, total: orders.length };
  const byArea = {};
  const orderList = [];

  orders.forEach((order, idx) => {
    const pref = order.customer_id?.meal_preference || 'veg';
    if (pref === 'veg') summary.veg++;
    else if (pref === 'nonveg') summary.nonveg++;
    else if (pref === 'jain') summary.jain++;
    else summary.special++;

    const area = order.customer_id?.area || 'Other';
    if (!byArea[area]) byArea[area] = { veg: 0, nonveg: 0, jain: 0, special: 0, total: 0 };
    byArea[area][pref === 'nonveg' ? 'nonveg' : pref === 'jain' ? 'jain' : pref === 'special' ? 'special' : 'veg']++;
    byArea[area].total++;

    orderList.push({
      sr: idx + 1,
      orderId: String(order._id),
      customerName: order.customer_id?.name || '',
      phone: order.customer_id?.phone || '',
      address: [order.customer_id?.address_line1, order.customer_id?.address_line2, order.customer_id?.landmark].filter(Boolean).join(', '),
      area,
      pincode: order.customer_id?.pincode || '',
      mealPreference: pref,
      notes: order.special_note || order.customer_id?.special_instructions || '',
      partnerName: order.partner_id?.name || '',
      partnerId: order.partner_id,
      status: order.status,
    });
  });

  await KitchenPrepList.findOneAndUpdate(
    { prep_date: dateStr, meal_type: mealType },
    {
      prep_date: dateStr,
      meal_type: mealType,
      total_count: summary.total,
      veg_count: summary.veg,
      nonveg_count: summary.nonveg,
      jain_count: summary.jain,
      special_count: summary.special,
      meal_data: { summary, byArea, orders: orderList },
      generated_at: new Date(),
      is_manual_refresh: isManual,
    },
    { upsert: true, new: true }
  );

  console.log(`[Kitchen] Generated ${mealType} list for ${dateStr}: ${summary.total} tiffins`);
  return { summary, byArea, orders: orderList, generatedAt: getISTTimeString() };
}

async function getKitchenList(dateStr, mealType) {
  const row = await KitchenPrepList.findOne({ prep_date: dateStr, meal_type: mealType }).lean();

  if (!row) return null;

  return row;
}

async function getTodayKitchenSummary() {
  const today = getISTDateString();
  const [lunch, dinner] = await Promise.all([
    getKitchenList(today, 'lunch'),
    getKitchenList(today, 'dinner'),
  ]);
  return { lunch, dinner, date: today };
}

module.exports = { generateKitchenListForDate, getKitchenList, getTodayKitchenSummary };
