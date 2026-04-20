const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 3;
const MAX_SENDS_PER_WINDOW = 3;
const SEND_WINDOW_MS = 10 * 60 * 1000;

const { OtpStore } = require('../models');

function generateOtp() {
  if (process.env.NODE_ENV === 'development') return '123456';
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function canSendOtp(phone) {
  const now = Date.now();
  const record = await OtpStore.findOne({ phone }).lean();
  if (!record) return true;
  if (!record.send_window_start || now - new Date(record.send_window_start).getTime() > SEND_WINDOW_MS) return true;
  return (record.send_count || 0) < MAX_SENDS_PER_WINDOW;
}

async function sendOtp(phone) {
  if (!await canSendOtp(phone)) {
    return { success: false, error: 'TOO_MANY_REQUESTS', message: 'Bahut zyada OTP requests. 10 minute baad try karo.' };
  }

  const otp = generateOtp();
  const now = Date.now();
  const existing = await OtpStore.findOne({ phone }).lean();
  const shouldResetWindow = !existing?.send_window_start
    || (now - new Date(existing.send_window_start).getTime() > SEND_WINDOW_MS);

  await OtpStore.findOneAndUpdate(
    { phone },
    {
      phone,
      otp,
      expires_at: new Date(now + OTP_EXPIRY_MS),
      attempts: 0,
      send_count: shouldResetWindow ? 1 : ((existing?.send_count || 0) + 1),
      send_window_start: shouldResetWindow ? new Date(now) : new Date(existing.send_window_start),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  // In dev: log OTP
  if (process.env.NODE_ENV === 'development') {
    console.log(`[OTP] Phone: ${phone} → OTP: ${otp}`);
  }
  // In production: integrate SMS gateway here

  return { success: true, otp: process.env.NODE_ENV === 'development' ? otp : undefined };
}

async function verifyOtp(phone, inputOtp) {
  const record = await OtpStore.findOne({ phone });

  if (!record) {
    return { success: false, error: 'OTP_NOT_FOUND', message: 'OTP expired ya nahi mila. Phir se request karo.' };
  }

  if (Date.now() > record.expires_at.getTime()) {
    await OtpStore.deleteOne({ _id: record._id });
    return { success: false, error: 'OTP_EXPIRED', message: 'OTP expire ho gaya. Phir se request karo.' };
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    await OtpStore.deleteOne({ _id: record._id });
    return { success: false, error: 'TOO_MANY_ATTEMPTS', message: 'Zyada galat OTP. Phir se request karo.' };
  }

  if (record.otp !== String(inputOtp)) {
    await OtpStore.updateOne({ _id: record._id }, { $inc: { attempts: 1 } });
    record.attempts++;
    return { success: false, error: 'WRONG_OTP', message: `Galat OTP. ${MAX_ATTEMPTS - record.attempts} aur chance bache hain.` };
  }

  await OtpStore.deleteOne({ _id: record._id });
  return { success: true };
}

module.exports = { sendOtp, verifyOtp, canSendOtp };
