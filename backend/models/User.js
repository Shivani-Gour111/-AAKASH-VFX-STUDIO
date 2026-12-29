const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    fullname: { type: String, required: true },
    identifier: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    phone: { type: String },
    email: { type: String },
    city: { type: String },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    lastLogin: { type: Date }, 
    lastSeen:  { type: Date },   
    sessionId: { type: String }  
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
module.exports = User;
