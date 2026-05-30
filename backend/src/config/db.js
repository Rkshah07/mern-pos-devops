const mongoose = require('mongoose');

// Disable query buffering when database is disconnected
// so that operations fail immediately and activate the mock fallbacks.
mongoose.set('bufferCommands', false);

const connectDB = async () => {
  const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/pos';
  console.log(`Connecting to MongoDB at: ${mongoURI}`);
  try {
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 2000, // Timeout after 2 seconds instead of 30 seconds
    });
    console.log('MongoDB Connected Successfully');
  } catch (err) {
    console.error('MongoDB Connection Failed:', err.message);
    console.log('Running backend in offline/fallback mode (Mock data enabled)');
  }
};

module.exports = connectDB;

