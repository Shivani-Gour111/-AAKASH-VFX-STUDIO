const mongoose = require('mongoose');

const studentProjectSchema = new mongoose.Schema(
  {
    slot: { type: Number, required: true, unique: true, min: 1 },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    studentName: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    link: { type: String, trim: true, default: '' },
    image: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('StudentProject', studentProjectSchema);