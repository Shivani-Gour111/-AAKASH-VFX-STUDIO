const dns = require('dns');
require('dotenv').config();
dns.setServers(['8.8.8.8', '1.1.1.1']);
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const cloudinary = require('cloudinary').v2;
const app = express();
app.use(express.json());
const User = require('./backend/models/User');
const AdminCourse = require('./backend/models/AdminCourse');
const Timetable = require('./backend/models/Timetable');
app.use(express.json());
app.use(cors());
app.use('/uploads', express.static(require('path').join(__dirname, 'backend', 'uploads')));
app.use('/api/student-work', require('./backend/student-work-routes'));

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});
const Payment = mongoose.model('Payment', new mongoose.Schema({
  identifier: String,      
  courseId: String,
  courseTitle: String,
  amount: Number,         
  orderId: String,
  paymentId: String,
  status: { type: String, default: 'created' }, 
  createdAt: { type: Date, default: Date.now }
}));
const deviceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, index: true },
  deviceId: String,                                   
  label: String,                                      
  status: { type: String, default: 'pending' },       
  createdAt: { type: Date, default: Date.now },
  lastUsed: { type: Date, default: Date.now }
});
deviceSchema.index({ userId: 1, deviceId: 1 }, { unique: true });
const Device = mongoose.model('Device', deviceSchema);

const isValidDeviceId = s => typeof s === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(s);

function deviceLabel(ua) {
  ua = ua || '';
  const os = /Windows/i.test(ua) ? 'Windows' : /Android/i.test(ua) ? 'Android' :
             /iPhone|iPad|iOS/i.test(ua) ? 'iPhone/iPad' : /Mac OS X|Macintosh/i.test(ua) ? 'Mac' :
             /Linux/i.test(ua) ? 'Linux' : 'Unknown';
  const br = /Edg\//i.test(ua) ? 'Edge' : /OPR\//i.test(ua) ? 'Opera' : /Chrome\//i.test(ua) ? 'Chrome' :
             /Firefox\//i.test(ua) ? 'Firefox' : /Safari\//i.test(ua) ? 'Safari' : 'Browser';
  return br + ' on ' + os;
}

function deviceMessage(status) {
  if (status === 'pending') return 'Ye naya device hai. Admin ki approval ke baad hi course khulega. Approve hone par page refresh karein.';
  if (status === 'rejected') return 'Is device ko admin ne allow nahi kiya.';
  if (status === 'revoked') return 'Is device ki permission hata di gayi hai. Dobara login karein.';
  return '';
}
async function registerDevice(user, deviceId, ua) {
  let dev = await Device.findOne({ userId: user._id, deviceId });
  if (dev) {
    dev.lastUsed = new Date();
    dev.label = deviceLabel(ua);
    if (dev.status === 'revoked') dev.status = 'pending';
    await dev.save();
    return dev;
  }

  const approvedCount = await Device.countDocuments({ userId: user._id, status: 'approved' });
  const status = approvedCount === 0 ? 'approved' : 'pending';

  if (status === 'pending') {

    const pend = await Device.find({ userId: user._id, status: 'pending' }).sort({ createdAt: 1 });
    if (pend.length >= 5) await Device.deleteOne({ _id: pend[0]._id });
  }

  return Device.create({ userId: user._id, deviceId, label: deviceLabel(ua), status });
}
const CourseContent = mongoose.model('CourseContent', new mongoose.Schema({
  courseId: { type: String, unique: true },
  topics: [{
    title: String,
    videos: [{
      title: String,
      description: String,
      url: String,
      publicId: String,
      videoId: String
    }]
  }]
}));

const LiveClassBoxes = mongoose.model('LiveClassBoxes', new mongoose.Schema({
  _id: String,            
  boxes: [{ title: String, text: String }]
}));

const PORT = process.env.PORT || 5500;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/aakash_vfx_studio';

mongoose.connect(MONGO_URI, { family: 4 })
  .then(() => {
    console.log('✅ MongoDB Connected Successfully!');
    createAdmin();
  })
  .catch((err) => console.log('❌ DB Connection Error:', err));
async function createAdmin() {
  try {
    const hashed = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
    const exists = await User.findOne({ role: 'admin' });

    if (exists) {
      // agar .env ka password badla hai to database me bhi badal do
      const same = await bcrypt.compare(process.env.ADMIN_PASSWORD, exists.password);
      if (!same) {
        await User.updateOne({ _id: exists._id }, { password: hashed });
        console.log('✅ Admin ka password update ho gaya');
      }
      return;
    }

    await User.create({
      fullname: process.env.ADMIN_NAME,
      phone: process.env.ADMIN_PHONE,
      identifier: process.env.ADMIN_PHONE,
      email: process.env.ADMIN_EMAIL,
      city: process.env.ADMIN_CITY,
      password: hashed,
      role: 'admin'
    });
    console.log('✅ Admin account ban gaya');
  } catch (err) {
    console.log('❌ Admin create error:', err.message);
  }
}
app.post('/api/login', async (req, res) => {
    try {
        const { fullname, identifier, city, phone, password } = req.body;
        const admin = await User.findOne({ role: 'admin' });

        const identifierMatches = admin && (identifier === admin.identifier || identifier === admin.email);

        if (admin && identifierMatches) {
            const isPasswordMatch = await bcrypt.compare(password, admin.password);

            const allMatch =
                isPasswordMatch &&
                fullname === admin.fullname &&
                phone === admin.phone &&
                city === admin.city;

            if (!allMatch) {
                
                return res.status(200).json({
                    success: true,
                    message: 'Login Successful!',
                    role: 'user',
                    fullname: fullname
                });
            }

            const token = jwt.sign(
                { id: admin._id, role: 'admin' },
                process.env.JWT_SECRET,
                { expiresIn: '1d' }
            );

            return res.status(200).json({
                success: true,
                message: 'Admin Login Successful!',
                role: 'admin',
                token,
                fullname: admin.fullname
            });
        }

       
        const pv = {
            name: process.env.PREVIEW_NAME,
            phone: process.env.PREVIEW_PHONE,
            email: process.env.PREVIEW_EMAIL,
            city: process.env.PREVIEW_CITY,
            pass: process.env.PREVIEW_PASSWORD
        };
        if (pv.pass && pv.phone &&
            (identifier === pv.phone || identifier === pv.email) &&
            fullname === pv.name && phone === pv.phone && city === pv.city &&
            password === pv.pass) {
            const ptoken = jwt.sign({ role: 'preview' }, process.env.JWT_SECRET, { expiresIn: '1d' });
            return res.status(200).json({
                success: true,
                message: 'Preview Login Successful!',
                role: 'preview',
                token: ptoken,
                fullname: pv.name
            });
        }

        const deviceId = req.body.deviceId;
        if (!isValidDeviceId(deviceId)) {
            return res.status(400).json({ success: false, message: 'Device pehchaan nahi hui. Page refresh karke dobara login karein.' });
        }
        let user = await User.findOne({ identifier });
        let created = false;

        if (!user) {
        
            user = new User({
                fullname, identifier, city, phone, password, role: 'user',
                lastLogin: new Date(), lastSeen: new Date()
            });
            await user.save();
            created = true;
        } else {
            if (user.password !== password) {
                return res.status(400).json({ success: false, message: 'Galat Password! Dobara koshish karein.' });
            }
     
            await User.updateOne({ _id: user._id }, { lastLogin: new Date(), lastSeen: new Date() });
        }

        const dev = await registerDevice(user, deviceId, req.headers['user-agent']);

      
        const token = jwt.sign(
            { role: 'user', uid: String(user._id), did: deviceId },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        let message = created ? 'Naya account ban gaya aur login ho gaya! 🎉' : 'Login Successful!';
        if (dev.status !== 'approved') {
            message = 'Login ho gaya. ' + deviceMessage(dev.status);
        }

        res.status(created ? 201 : 200).json({
            success: true,
            message,
            role: 'user',
            fullname: user.fullname,
            token,
            deviceStatus: dev.status
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
});


function verifyAdmin(req, res, next) {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, message: 'Token nahi hai' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Sirf admin ke liye' });
        }
        req.admin = decoded;
        next();
    } catch (err) {
        res.status(401).json({ success: false, message: 'Token galat ya expire ho gaya' });
    }
}
async function verifyStudent(req, res, next) {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
        return res.status(401).json({ success: false, code: 'LOGIN_REQUIRED', message: 'Pehle login karein.' });
    }
    try {
        const d = jwt.verify(token, process.env.JWT_SECRET);
        if (d.role !== 'user' || !d.uid || !d.did) throw new Error('bad token');
        const [user, device] = await Promise.all([
            User.findById(d.uid),
            Device.findOne({ userId: d.uid, deviceId: d.did })
        ]);
        if (!user || !device) {
            return res.status(401).json({ success: false, code: 'LOGIN_REQUIRED', message: 'Session khatam ho gaya. Dobara login karein.' });
        }
        req.student = user;
        req.device = device;
        next();
    } catch (err) {
        res.status(401).json({ success: false, code: 'LOGIN_REQUIRED', message: 'Session khatam ho gaya. Dobara login karein.' });
    }
}


app.get('/api/device-status', verifyStudent, (req, res) => {
    const status = req.device.status;
    res.json({ success: true, status, label: req.device.label, message: deviceMessage(status) });
});


app.get('/api/admin/verify', verifyAdmin, (req, res) => {
    res.json({ success: true });
});
app.get('/api/admin/users', verifyAdmin, async (req, res) => {
    const users = await User.find({ role: 'user' }).select('-password');
    res.json({ success: true, users });
});


app.put('/api/update-number', async (req, res) => {
    try {
        const { identifier, newNumber } = req.body;

        if (!newNumber || !newNumber.trim()) {
            return res.status(400).json({ success: false, message: 'Naya number khaali nahi ho sakta.' });
        }
        const existing = await User.findOne({ identifier: newNumber.trim() });
        if (existing) {
            return res.status(400).json({ success: false, message: 'Ye number pehle se kisi account se linked hai.' });
        }
        const user = await User.findOneAndUpdate(
            { identifier: identifier, role: 'user' },
            { identifier: newNumber.trim() },
            { returnDocument: 'after' }
        );

        if (!user) {
            return res.status(404).json({ success: false, message: 'User nahi mila.' });
        }

        res.status(200).json({
            success: true,
            message: 'Number successfully update ho gaya!',
            identifier: user.identifier
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
});

app.delete('/api/delete-account', async (req, res) => {
    try {
        const { identifier } = req.body;

        const deletedUser = await User.findOneAndDelete({ identifier: identifier, role: 'user' });

        if (!deletedUser) {
            return res.status(404).json({ success: false, message: 'User nahi mila.' });
        }

        await Device.deleteMany({ userId: deletedUser._id });
        res.status(200).json({ success: true, message: 'Account successfully delete ho gaya.' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
});

app.get('/api/admin-courses', async (req, res) => {
    const courses = await AdminCourse.find().sort({ createdAt: 1 });
    res.json({ success: true, courses });
});

app.put('/api/admin/admin-courses', verifyAdmin, async (req, res) => {
    try {
        const { courses } = req.body;
        const keep = [];
        const ids = [];
        for (const c of (courses || [])) {
            const data = { title: c.title, desc: c.desc, price: c.price, batch: c.batch };
            let doc;
            if (c._id) {
                doc = await AdminCourse.findByIdAndUpdate(c._id, data, { returnDocument: 'after' });
            }
            if (!doc) doc = await AdminCourse.create(data);
            keep.push(doc._id);
            ids.push(String(doc._id));
        }
        await AdminCourse.deleteMany({ _id: { $nin: keep } });
        res.json({ success: true, ids });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.get('/api/timetable', async (req, res) => {
    try {
        const doc = await Timetable.findById('weekly');
        res.json({ tt: doc ? doc.tt : {} });
    } catch (e) {
        res.status(500).json({ error: 'Timetable load failed' });
    }
});
app.put('/api/admin/timetable', verifyAdmin, async (req, res) => {
    try {
        await Timetable.findByIdAndUpdate(
            'weekly',
            { $set: { tt: req.body.tt || {} } },
            { upsert: true }
        );
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Timetable save failed' });
    }
});
app.get('/api/liveclass-boxes', async (req, res) => {
    try {
        const doc = await LiveClassBoxes.findById('main');
        res.json({ success: true, boxes: doc ? doc.boxes : [] });
    } catch (e) {
        res.status(500).json({ success: false, boxes: [] });
    }
});
app.post('/api/liveclass-boxes', verifyAdmin, async (req, res) => {
    try {
        const { boxes } = req.body;
        if (!Array.isArray(boxes) || boxes.length !== 3) {
            return res.status(400).json({ success: false, message: 'Exactly 3 boxes chahiye.' });
        }
        const clean = boxes.map(b => ({
            title: String(b.title || '').trim().slice(0, 40),
            text: String(b.text || '').trim().slice(0, 160)
        }));
        await LiveClassBoxes.findByIdAndUpdate('main', { $set: { boxes: clean } }, { upsert: true });
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ success: false, message: e.message });
    }
});
app.post('/api/create-order', verifyStudent, async (req, res) => {
    try {
        const { courseId } = req.body;
        const identifier = req.student.identifier; 

        const course = await AdminCourse.findById(courseId);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Course nahi mila.' });
        }
        const amount = Number(String(course.price).replace(/[^\d.]/g, ''));
        if (!amount) {
            return res.status(400).json({ success: false, message: 'Course ka price sahi nahi hai.' });
        }

        const order = await razorpay.orders.create({
            amount: Math.round(amount * 100), 
            currency: 'INR',
            receipt: 'rcpt_' + Date.now()
        });

        await Payment.create({
            identifier,
            courseId: course._id,
            courseTitle: course.title,
            amount,
            orderId: order.id
        });

        res.json({
            success: true,
            order,
            key: process.env.RAZORPAY_KEY_ID,
            courseTitle: course.title
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Order nahi bana', error: error.message });
    }
});


app.post('/api/verify-payment', async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

        const expected = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(razorpay_order_id + '|' + razorpay_payment_id)
            .digest('hex');

        if (expected !== razorpay_signature) {
            return res.status(400).json({ success: false, message: 'Payment verify nahi hui.' });
        }

        await Payment.findOneAndUpdate(
            { orderId: razorpay_order_id },
            { status: 'paid', paymentId: razorpay_payment_id }
        );

        res.json({ success: true, message: 'Payment successful! Course unlock ho gaya.' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
});
app.get('/api/my-courses', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (token) {
            try {
                const d = jwt.verify(token, process.env.JWT_SECRET);
                if (d.role === 'preview' || d.role === 'admin') {
                    const all = await AdminCourse.find().select('_id');
                    return res.json({ success: true, courseIds: all.map(c => String(c._id)) });
                }
                if (d.role === 'user' && d.uid) {
                    const user = await User.findById(d.uid);
                    if (user) {
                        const paid = await Payment.find({ identifier: user.identifier, status: 'paid' });
                        const courseIds = [...new Set(paid.map(p => String(p.courseId)))];
                        return res.json({ success: true, courseIds });
                    }
                }
            } catch (e) { }
        }
      
        res.json({ success: true, courseIds: [] });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
});


app.get('/api/admin/payments', verifyAdmin, async (req, res) => {
    const payments = await Payment.find().sort({ createdAt: -1 });
    res.json({ success: true, payments });
});
function bunnyEmbedUrl(videoId) {
    const libraryId = process.env.BUNNY_LIBRARY_ID;
    let url = `https://iframe.mediadelivery.net/embed/${libraryId}/${videoId}`;
    const key = process.env.BUNNY_TOKEN_KEY;
    if (key) {
        const expires = Math.floor(Date.now() / 1000) + 6 * 60 * 60; // 6 ghante valid
        const token = crypto.createHash('sha256').update(key + videoId + expires).digest('hex');
        url += `?token=${token}&expires=${expires}`;
    }
    return url;
}
function addEmbedUrls(topics) {
    return (topics || []).map(t => ({
        ...t,
        videos: (t.videos || []).map(v => v.videoId ? { ...v, embedUrl: bunnyEmbedUrl(v.videoId) } : v)
    }));
}


app.post('/api/admin/video/create-upload', verifyAdmin, async (req, res) => {
    try {
        const { title } = req.body;
        const libraryId = process.env.BUNNY_LIBRARY_ID;
        const apiKey = process.env.BUNNY_API_KEY;

        const response = await fetch(
            `https://video.bunnycdn.com/library/${libraryId}/videos`,
            {
                method: 'POST',
                headers: { AccessKey: apiKey, 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: title || 'Untitled' })
            }
        );

        if (!response.ok) {
            return res.status(500).json({ success: false, error: 'Bunny video create nahi hua' });
        }

        const video = await response.json();
        const videoId = video.guid;

        const expire = Math.floor(Date.now() / 1000) + 3600; 
        const signature = crypto
            .createHash('sha256')
            .update(libraryId + apiKey + expire + videoId)
            .digest('hex');

        res.json({ success: true, videoId, libraryId, signature, expire });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});
app.get('/api/cloudinary-signature', verifyAdmin, (req, res) => {
    const timestamp = Math.round(Date.now() / 1000);
    const folder = 'vfx-courses';
    const signature = cloudinary.utils.api_sign_request(
        { timestamp, folder },
        process.env.CLOUDINARY_API_SECRET
    );
    res.json({
        success: true,
        timestamp,
        folder,
        signature,
        apiKey: process.env.CLOUDINARY_API_KEY,
        cloudName: process.env.CLOUDINARY_CLOUD_NAME
    });
});
app.post('/api/admin/courses/:id/video', verifyAdmin, async (req, res) => {
    try {
        const { topicTitle, title, description, url, publicId, videoId } = req.body;
        if (!topicTitle || !title || (!url && !videoId)) {
            return res.status(400).json({ success: false, message: 'Topic, title aur video zaroori hai.' });
        }

        let doc = await CourseContent.findOne({ courseId: req.params.id });
        if (!doc) doc = new CourseContent({ courseId: req.params.id, topics: [] });

        let topic = doc.topics.find(t => t.title === topicTitle);
        if (!topic) {
            doc.topics.push({ title: topicTitle, videos: [] });
            topic = doc.topics[doc.topics.length - 1];
        }
        topic.videos.push({ title, description, url, publicId, videoId });
        await doc.save();

        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.get('/api/admin/course-content/:id', verifyAdmin, async (req, res) => {
    const doc = await CourseContent.findOne({ courseId: req.params.id });
    res.json({ success: true, topics: doc ? addEmbedUrls(doc.toObject().topics) : [] });
});
app.delete('/api/admin/courses/:id/video/:videoId', verifyAdmin, async (req, res) => {
    try {
        const { id, videoId } = req.params;
        const doc = await CourseContent.findOne({ courseId: id });
        if (!doc) return res.status(404).json({ success: false, message: 'Course content nahi mila.' });
        let publicId = null;
        let bunnyId = null;
        for (const t of doc.topics) {
            const v = t.videos.find(x => String(x._id) === videoId);
            if (v) { publicId = v.publicId; bunnyId = v.videoId; break; }
        }
        await CourseContent.updateOne(
            { courseId: id },
            { $pull: { 'topics.$[].videos': { _id: new mongoose.Types.ObjectId(videoId) } } }
        );
    
        await CourseContent.updateOne(
            { courseId: id },
            { $pull: { topics: { videos: { $size: 0 } } } }
        );

   
        if (publicId) {
            try { await cloudinary.uploader.destroy(publicId, { resource_type: 'video' }); }
            catch (e) { console.log('Cloudinary delete error:', e.message); }
        }
        if (bunnyId) {
            try {
                await fetch(
                    `https://video.bunnycdn.com/library/${process.env.BUNNY_LIBRARY_ID}/videos/${bunnyId}`,
                    { method: 'DELETE', headers: { AccessKey: process.env.BUNNY_API_KEY } }
                );
            } catch (e) { console.log('Bunny delete error:', e.message); }
        }

        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});
app.get('/api/course-content/:id', async (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) return next();
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.role !== 'admin' && decoded.role !== 'preview') return next();

        const course = await AdminCourse.findById(req.params.id);
        const doc = await CourseContent.findOne({ courseId: req.params.id });
        return res.json({
            success: true,
            course: course ? { title: course.title, desc: course.desc } : null,
            topics: doc ? addEmbedUrls(doc.toObject().topics) : [],
            watermark: decoded.role === 'preview' ? 'PREVIEW' : ''
        });
    } catch (e) {
        return next();
    }
});
app.get('/api/course-content/:id', verifyStudent, async (req, res) => {
    try {
        if (req.device.status !== 'approved') {
            return res.status(403).json({
                success: false,
                code: 'DEVICE_' + String(req.device.status).toUpperCase(),
                message: deviceMessage(req.device.status)
            });
        }

        const bought = await Payment.findOne({
            identifier: req.student.identifier, courseId: req.params.id, status: 'paid'
        });
        if (!bought) {
            return res.status(403).json({ success: false, code: 'NOT_PURCHASED', message: 'Pehle ye course kharidein.' });
        }

        const course = await AdminCourse.findById(req.params.id);
        const doc = await CourseContent.findOne({ courseId: req.params.id });
        res.json({
            success: true,
            course: course ? { title: course.title, desc: course.desc } : null,
            topics: doc ? addEmbedUrls(doc.toObject().topics) : [],
            watermark: req.student.fullname + ' \u2022 ' + (req.student.phone || req.student.identifier)
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.get('/api/admin/devices', verifyAdmin, async (req, res) => {
    try {
        const devices = await Device.find().sort({ createdAt: -1 }).lean();
        const ids = [...new Set(devices.map(d => String(d.userId)))];
        const users = await User.find({ _id: { $in: ids } }).select('fullname identifier phone city').lean();
        const map = {};
        users.forEach(u => { map[String(u._id)] = u; });

        res.json({
            success: true,
            devices: devices.map(d => {
                const u = map[String(d.userId)];
                return {
                    _id: d._id,
                    status: d.status,
                    label: d.label,
                    createdAt: d.createdAt,
                    lastUsed: d.lastUsed,
                    student: u ? { name: u.fullname, identifier: u.identifier, phone: u.phone, city: u.city } : null
                };
            })
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});


app.post('/api/admin/devices/:id/approve', verifyAdmin, async (req, res) => {
    try {
        const dev = await Device.findById(req.params.id);
        if (!dev) return res.status(404).json({ success: false, message: 'Device nahi mila.' });

        if (req.body.mode !== 'add') {
            await Device.updateMany(
                { userId: dev.userId, _id: { $ne: dev._id }, status: 'approved' },
                { status: 'revoked' }
            );
        }
        dev.status = 'approved';
        await dev.save();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.post('/api/admin/devices/:id/reject', verifyAdmin, async (req, res) => {
    try {
        await Device.updateOne({ _id: req.params.id }, { status: 'rejected' });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});
app.delete('/api/admin/devices/:id', verifyAdmin, async (req, res) => {
    try {
        await Device.deleteOne({ _id: req.params.id });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

const ONLINE_WINDOW_MS = 5 * 60 * 1000; 
// Overview ke cards
app.get('/api/admin/stats', verifyAdmin, async (req, res) => {
    try {
        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const onlineSince = new Date(Date.now() - ONLINE_WINDOW_MS);
        const onlyUsers = { role: 'user' }; 

        const [totalStudents, loggedInToday, onlineNow, newThisMonth] = await Promise.all([
            User.countDocuments(onlyUsers),
            User.countDocuments({ ...onlyUsers, lastLogin: { $gte: startOfDay } }),
            User.countDocuments({ ...onlyUsers, lastSeen: { $gte: onlineSince } }),
            User.countDocuments({ ...onlyUsers, createdAt: { $gte: startOfMonth } })
        ]);

        res.json({ success: true, totalStudents, loggedInToday, onlineNow, newThisMonth });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});
app.get('/api/admin/students', verifyAdmin, async (req, res) => {
    try {
        const onlineSince = new Date(Date.now() - ONLINE_WINDOW_MS);
        const users = await User.find({ role: 'user' })
            .select('fullname identifier email phone city createdAt lastLogin lastSeen') 
            .sort({ createdAt: -1 })
            .lean();

        const students = users.map(u => ({
            name: u.fullname,
            email: u.email || u.identifier,          
            createdAt: u.createdAt,
            lastLogin: u.lastLogin,
            online: !!u.lastSeen && u.lastSeen >= onlineSince
        }));

        res.json({ success: true, students });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});
app.post('/api/heartbeat', verifyStudent, async (req, res) => {
    try {
        await User.updateOne({ _id: req.student._id }, { lastSeen: new Date() });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server is running on port ${PORT}`);
});