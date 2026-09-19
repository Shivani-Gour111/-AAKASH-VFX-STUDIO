const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const User = require('./backend/models/User');

const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// MongoDB Connection
const PORT = process.env.PORT || 5500;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/aakash_vfx_studio';

mongoose.connect(MONGO_URI, { family: 4 })
  .then(() => console.log('✅ MongoDB Connected Successfully!'))
  .catch((err) => console.log('❌ DB Connection Error:', err));

// --- LOGIN / AUTO-SIGNUP ROUTE ---
app.post('/api/login', async (req, res) => {
    try {
        const { fullname, identifier, password } = req.body;

        // Check karo ki user database me pehle se hai ya nahi
        let user = await User.findOne({ identifier });

        if (!user) {
            // Agar naya user hai, toh naya account database me save kar do
            user = new User({ fullname, identifier, password });
            await user.save();
            return res.status(201).json({ 
                success: true, 
                message: 'Naya account ban gaya aur login ho gaya! 🎉', 
                fullname: user.fullname 
            });
        }

        // Agar user pehle se hai, toh password match karo
        if (user.password !== password) {
            return res.status(400).json({ success: false, message: 'Galat Password! Dobara koshish karein.' });
        }

        res.status(200).json({ success: true, message: 'Login Successful!', fullname: user.fullname });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
});


// Server Start
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server is running on port ${PORT}`);
});