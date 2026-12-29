require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./backend/models/User');

async function run() {
  try {
    await mongoose.connect(process.env.MONGO_URI, { family: 4 });
    console.log('✅ MongoDB Connected');

    const result = await User.deleteMany({ role: 'admin' });
    console.log(`🗑️  ${result.deletedCount} admin account(s) delete ho gaya/gaye`);

    await mongoose.disconnect();
    console.log('✅ Done. Ab "node server.js" dobara chalao — naya admin ban jayega.');
    process.exit(0);
  } catch (err) {
    console.log('❌ Error:', err.message);
    process.exit(1);
  }
}

run();