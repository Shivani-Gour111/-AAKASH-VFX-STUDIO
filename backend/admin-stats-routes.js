const express = require('express');
const router = express.Router();

const User = require('./models/User');                 // <-- BADLO: tumhare student model ki file
const adminAuth = require('./middleware/adminAuth');   // <-- BADLO: jo middleware /api/admin/verify me lagta hai
const studentAuth = require('./middleware/auth');      // <-- BADLO: student login check wala middleware

const ONLINE_WINDOW_MS = 5 * 60 * 1000; // 5 minute me activity = "Online"

// ---------- Overview cards ----------
router.get('/api/admin/stats', adminAuth, async (req, res) => {
  try {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const onlineSince = new Date(Date.now() - ONLINE_WINDOW_MS);

    // Agar admin bhi isi collection me hai to har query me { role: 'student' } jod do
    const [totalStudents, loggedInToday, onlineNow, newThisMonth] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ lastLogin: { $gte: startOfDay } }),
      User.countDocuments({ lastSeen: { $gte: onlineSince } }),
      User.countDocuments({ createdAt: { $gte: startOfMonth } })
    ]);

    res.json({ success: true, totalStudents, loggedInToday, onlineNow, newThisMonth });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Stats load nahi hui' });
  }
});

// ---------- Students table ----------
router.get('/api/admin/students', adminAuth, async (req, res) => {
  try {
    const onlineSince = new Date(Date.now() - ONLINE_WINDOW_MS);
    // Sirf ye fields jaate hain, password kabhi nahi
    const users = await User.find({}, 'name email createdAt lastLogin lastSeen')
      .sort({ createdAt: -1 })
      .lean();

    const students = users.map(u => ({
      ...u,
      online: !!u.lastSeen && u.lastSeen >= onlineSince
    }));
    res.json({ success: true, students });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Students load nahi hue' });
  }
});

// ---------- Student ka "main abhi active hu" ping ----------
router.post('/api/student/heartbeat', studentAuth, async (req, res) => {
  try {
    await User.updateOne({ _id: req.user.id }, { lastSeen: new Date() }); // <-- BADLO agar req.user.id ka naam alag hai
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false });
  }
});

module.exports = router;

/* =====================================================================
   BAAKI 2 CHEEZEIN (is file me nahi, apni files me karni hain)

   1) User model me ye do fields jodo, aur timestamps on rakho
      (createdAt "Joined" date ke liye chahiye):

        lastLogin: { type: Date },
        lastSeen:  { type: Date },
        ...
        }, { timestamps: true });

   2) Student login route me, password sahi match hone ke baad:

        user.lastLogin = new Date();
        user.lastSeen  = new Date();
        await user.save();
   ===================================================================== */
