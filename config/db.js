const mongoose = require('mongoose');

async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI environment variable is not defined.');
  }

  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000
  });
  return conn;
}

module.exports = { connectDB };
