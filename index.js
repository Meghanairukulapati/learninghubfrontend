const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const formidable = require('formidable');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');

app.use(cors());
app.use(bodyParser.json());
app.use('/', express.static(path.join(__dirname, 'public')));

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(path.join(__dirname, 'uploads'))) fs.mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });

function readJSON(filename, defaultValue) {
  const p = path.join(DATA_DIR, filename);
  if (!fs.existsSync(p)) return defaultValue === undefined ? null : defaultValue;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
function writeJSON(filename, obj) {
  const p = path.join(DATA_DIR, filename);
  fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
}

// Ensure data files exist
if (!readJSON('courses.json')) writeJSON('courses.json', []);
if (!readJSON('users.json')) writeJSON('users.json', []);
if (!readJSON('progress.json')) writeJSON('progress.json', {});
if (!readJSON('otps.json')) writeJSON('otps.json', {});
if (!readJSON('uploads.json')) writeJSON('uploads.json', []);

function jsonErr(res, status, msg) { return res.status(status).json({ error: msg }); }

// Courses
app.get('/api/courses', (req, res) => {
  const courses = readJSON('courses.json', []);
  res.json(courses);
});

app.get('/api/courses/:id', (req, res) => {
  const courses = readJSON('courses.json', []);
  const course = courses.find(c => c.id === req.params.id);
  if (!course) return jsonErr(res, 404, 'Course not found');
  res.json(course);
});

app.get('/api/courses/:id/quiz', (req, res) => {
  const course = readJSON('courses.json', []).find(c => c.id === req.params.id);
  if (!course) return jsonErr(res, 404, 'Course not found');
  res.json(course.quiz || []);
});

// Progress
app.post('/api/progress/submit', (req, res) => {
  const { userId, courseId, score } = req.body;
  if (!userId || !courseId) return jsonErr(res, 400, 'userId and courseId required');
  const progress = readJSON('progress.json', {});
  if (!progress[userId]) progress[userId] = {};
  progress[userId][courseId] = { score, completed: score >= 70, date: new Date().toISOString() };
  writeJSON('progress.json', progress);
  res.json({ ok: true, progress: progress[userId][courseId] });
});

app.get('/api/progress/:userId', (req, res) => {
  const progress = readJSON('progress.json', {});
  res.json(progress[req.params.userId] || {});
});

// Uploads (formidable)
app.post('/api/instructor/upload', (req, res) => {
  const form = new formidable.IncomingForm({ uploadDir: path.join(__dirname, 'uploads'), keepExtensions: true });
  form.parse(req, (err, fields, files) => {
    if (err) return jsonErr(res, 500, 'upload parse error');
    const courseId = fields.courseId;
    if (!courseId) return jsonErr(res, 400, 'courseId required');
    const file = files.file || files.upload || null;
    if (!file) return jsonErr(res, 400, 'file required');
    const filepath = file.filepath || file.path;
    const filename = file.originalFilename || file.name || path.basename(filepath);
    const uploads = readJSON('uploads.json', []);
    const id = 'up' + Date.now();
    uploads.push({ id, courseId, filename, path: filepath, uploadedAt: new Date().toISOString() });
    writeJSON('uploads.json', uploads);
    // also add to course.materials
    const courses = readJSON('courses.json', []);
    const course = courses.find(c => c.id === courseId);
    if (course) {
      if (!course.materials) course.materials = [];
      course.materials.push({ filename, path: filepath, uploadedAt: new Date().toISOString() });
      writeJSON('courses.json', courses);
    }
    res.json({ ok: true, file: filename });
  });
});

app.get('/api/recommendations/:userId', (req, res) => {
  const courses = readJSON('courses.json', []);
  const recs = courses.sort((a,b) => (b.popularity||0) - (a.popularity||0)).slice(0,5);
  res.json(recs);
});

// Auth (bcrypt hashed passwords)
app.post('/api/auth/signup', (req, res) => {
  const { name, role, password, phone } = req.body;
  if (!name || !password) return jsonErr(res, 400, 'name and password required');
  const users = readJSON('users.json', []);
  if (users.find(u => u.name === name)) return jsonErr(res, 409, 'user already exists');
  const id = 'u' + Date.now();
  const hash = bcrypt.hashSync(password, 10);
  const user = { id, name, role: role || 'student', password: hash, phone: phone || null };
  users.push(user);
  writeJSON('users.json', users);
  const { password: _p, ...safe } = user;
  res.json({ ok: true, user: safe });
});

app.post('/api/auth/signin', (req, res) => {
  const { name, password } = req.body;
  if (!name || !password) return jsonErr(res, 400, 'name and password required');
  const users = readJSON('users.json', []);
  const user = users.find(u => u.name === name);
  if (!user) return jsonErr(res, 401, 'invalid credentials');
  if (!bcrypt.compareSync(password, user.password || '')) return jsonErr(res, 401, 'invalid credentials');
  const { password: _p, ...safe } = user;
  res.json({ ok: true, user: safe });
});

// OTP (demo)
app.post('/api/auth/send-otp', (req, res) => {
  const { phone } = req.body;
  if (!phone) return jsonErr(res, 400, 'phone required');
  const otps = readJSON('otps.json', {});
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = Date.now() + 5*60*1000;
  otps[phone] = { otp, expires };
  writeJSON('otps.json', otps);
  res.json({ ok: true, message: 'OTP sent (demo)', otp });
});

app.post('/api/auth/verify-otp', (req, res) => {
  const { phone, otp } = req.body;
  if (!phone || !otp) return jsonErr(res, 400, 'phone and otp required');
  const otps = readJSON('otps.json', {});
  const rec = otps[phone];
  if (!rec) return jsonErr(res, 400, 'no OTP requested for this phone');
  if (Date.now() > rec.expires) return jsonErr(res, 400, 'OTP expired');
  if (rec.otp !== otp) return jsonErr(res, 400, 'invalid OTP');
  delete otps[phone];
  writeJSON('otps.json', otps);
  res.json({ ok: true, message: 'verified' });
});

// Certificate
app.get('/api/certificate/:userId/:courseId', (req, res) => {
  const users = readJSON('users.json', []);
  const courses = readJSON('courses.json', []);
  const progress = readJSON('progress.json', {});
  const user = users.find(u => u.id === req.params.userId) || { name: 'Student' };
  const course = courses.find(c => c.id === req.params.courseId) || { title: 'Course' };
  const userProg = (progress[req.params.userId] || {})[req.params.courseId];
  if (!userProg || !userProg.completed) return res.status(400).send('Certificate unavailable: course not completed');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Certificate</title><style>body{font-family:Arial,Helvetica,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0} .card{border:8px solid #4CAF50;padding:40px;text-align:center;width:800px} h1{margin:0;color:#333} p{color:#555}</style></head><body><div class="card"><h1>Certificate of Completion</h1><p>This certifies that</p><h2>${user.name}</h2><p>has successfully completed</p><h3>${course.title}</h3><p>on ${new Date(userProg.date).toLocaleDateString()}</p></div></body></html>`;
  res.send(html);
});

// fallback
app.use('/api/*', (req, res) => res.status(404).json({ error: 'API route not found' }));

app.listen(PORT, () => {
  console.log(`Learning Hub JSON-backend running on http://localhost:${PORT}`);
});
