const router = require('express').Router();
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const StudentProject = require('./models/StudentProject');
const User = require('./models/User');
async function adminOnly(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Login required' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const id = decoded.id || decoded._id || decoded.userId;
    const user = await User.findById(id);
    if (!user || (user.role !== 'admin' && user.isAdmin !== true)) {
      return res.status(403).json({ message: 'Sirf admin ye kar sakta hai' });
    }
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}
const uploadDir = path.join(__dirname, 'uploads', 'student-work');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) =>
      cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + path.extname(file.originalname).toLowerCase())
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype) ? cb(null, true) : cb(new Error('Sirf image allowed hai'))
});

const removeFile = (img) => {
  if (img) fs.unlink(path.join(__dirname, img.replace('/uploads/', 'uploads/')), () => {});
};

router.get('/', async (req, res) => {
  res.json(await StudentProject.find().sort({ slot: 1 }));
});

router.get('/check-admin', adminOnly, (req, res) => res.json({ ok: true }));

// ADMIN: add
router.post('/', adminOnly, upload.single('image'), async (req, res) => {
  try {
    const { slot, title, studentName, description, link } = req.body;
    const p = await StudentProject.create({
      slot, title, studentName, description, link,
      image: req.file ? '/uploads/student-work/' + req.file.filename : ''
    });
    res.status(201).json(p);
  } catch (e) {
    if (req.file) removeFile('/uploads/student-work/' + req.file.filename);
    res.status(e.code === 11000 ? 409 : 400).json({
      message: e.code === 11000 ? 'Ye slot pehle se bhara hai' : e.message
    });
  }
});

// ADMIN: update
router.put('/:id', adminOnly, upload.single('image'), async (req, res) => {
  try {
    const p = await StudentProject.findById(req.params.id);
    if (!p) return res.status(404).json({ message: 'Project nahi mila' });
    ['title', 'studentName', 'description', 'link'].forEach((k) => {
      if (req.body[k] !== undefined) p[k] = req.body[k];
    });
    if (req.file) {
      removeFile(p.image);
      p.image = '/uploads/student-work/' + req.file.filename;
    }
    await p.save();
    res.json(p);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});
router.delete('/:id', adminOnly, async (req, res) => {
  const p = await StudentProject.findByIdAndDelete(req.params.id);
  if (!p) return res.status(404).json({ message: 'Project nahi mila' });
  removeFile(p.image);
  res.json({ message: 'Deleted' });
});

module.exports = router;