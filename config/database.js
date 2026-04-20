const mongoose = require('mongoose');

let connectPromise;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectPromise) {
    return connectPromise;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required');
  }

  connectPromise = mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  }).then((instance) => {
    console.log(`MongoDB connected: ${instance.connection.name}`);
    return instance.connection;
  }).finally(() => {
    connectPromise = null;
  });

  return connectPromise;
}

module.exports = { connectDB };
