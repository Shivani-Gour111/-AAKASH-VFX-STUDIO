const mongoose = require('mongoose');

const timetableSchema = new mongoose.Schema({
  _id: { type: String, default: 'weekly' },
  tt: { type: Object, default: {} }
}, { minimize: false });

module.exports = mongoose.model('Timetable', timetableSchema);