const mongoose = require('mongoose');

const adminCourseSchema = new mongoose.Schema({
  title: String,
  desc: String,
  price: String,
  batch: String
}, { timestamps: true });

module.exports = mongoose.model('AdminCourse', adminCourseSchema);
