const API = 'http://localhost:5500';
 
// login token khud dhundh lega (chahe jis naam se save ho)
function findToken(){
  for (const st of [localStorage, sessionStorage]) {
    for (let i = 0; i < st.length; i++) {
      const v = st.getItem(st.key(i));
      if (v && v.startsWith('eyJ')) return v;
    }
  }
  return null;
}
const token = findToken();
 
// ---- nav switching ----
const titles = {
  overview:['Overview','Course website ka summary'],
  courses:['Courses / classes','Yahan se course/class ka naam, description, price aur level edit karo'],
  timetable:['Timetable','Weekly schedule yahan se manage karo'],
  liveclass:['Live Class','Live Class page ke 3 boxes edit karo'],
  payments:['Payments','Saare payments ka record'],
  students:['Students','Enrolled students ki list'],
  settings:['Settings','Website ki basic settings']
};
document.querySelectorAll('.nav-item[data-view]').forEach(item=>{
  item.addEventListener('click', ()=>{
    document.querySelectorAll('.nav-item').forEach(i=>i.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
    item.classList.add('active');
    const key = item.dataset.view;
    document.getElementById('view-'+key).classList.add('active');
    document.getElementById('page-title').textContent = titles[key][0];
    document.getElementById('page-sub').textContent = titles[key][1];
  });
});
 
function flashSaved(){
  const pill = document.getElementById('save-pill');
  pill.classList.add('show');
  clearTimeout(flashSaved._t);
  flashSaved._t = setTimeout(()=>pill.classList.remove('show'), 1200);
}
 
// ---- courses / classes editor ----
let courses = [
  {title:'Unreal Engine Mastery', desc:'From basic navigation to real-time cinematics, materials, and lighting — build production-ready Unreal Engine scenes.', price:'4999', batch:'Beginner to Advanced'},
  {title:'3ds Max Fundamentals', desc:'Modeling, texturing, and rendering fundamentals for product visualization and architectural work.', price:'3999', batch:'Beginner Friendly'},
  {title:'Blender for VFX Artists', desc:'Sculpting, shading, and compositing workflows for VFX-focused Blender production.', price:'3499', batch:'Intermediate'},
  {title:'Maya Animation Pipeline', desc:'Rigging, character animation, and pipeline fundamentals for studio-style animation work.', price:'5499', batch:'Intermediate to Advanced'},
  {title:'VFX Compositing Essentials', desc:'Layer-based compositing, tracking, and integration techniques used in real production pipelines.', price:'3999', batch:'Advanced'},
  {title:'AI for Content Creators', desc:'Generative AI tools for video, image, and content production — practical workflows, not just theory.', price:'2999', batch:'All Levels'}
];
const oldSamples = ['Unreal Engine Basics','3ds Max Crash Course','VFX Compositing'];
const list = document.getElementById('course-list');
 
// server se courses lao
async function loadCourses(){
  try {
    const res = await fetch(API + '/api/admin-courses');
    const data = await res.json();
    let fromDb = (data.courses || []).filter(c => !oldSamples.includes(c.title));
    fromDb.sort((a,b)=> a._id < b._id ? -1 : 1);
    if (fromDb.length) {
      courses = fromDb;
    } else {
      saveCourses(); // database khaali tha: 6 asli courses save honge
    }
  } catch (e) { console.log('Load error', e); }
  renderCourses();
  syncStats();
}
 
// server pe courses save karo (typing rukne ke 0.6 sec baad)
let saveTimer;
function saveCourses(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async ()=>{
    if (!token) {
      alert('Admin login token nahi mila. Pehle Login page se admin login karo, phir admin page kholo.');
      return;
    }
    try {
      const res = await fetch(API + '/api/admin/admin-courses', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ courses })
      });
      if (!res.ok) alert('Save nahi hua (error ' + res.status + '). Dobara admin login karo.');
      else {
        const d = await res.json();
        (d.ids || []).forEach((id, i) => { if (courses[i]) courses[i]._id = id; });
      }
    } catch (e) {
      alert('Server se connect nahi hua. node server.js chalu hai?');
    }
  }, 600);
}
 
function renderCourses(){
  list.innerHTML = '';
  courses.forEach((c, idx)=>{
    const row = document.createElement('div');
    row.className = 'course-row';
    row.innerHTML = `
      <input class="field" data-k="title" placeholder="Course/class title" value="${escAttr(c.title)}">
      <textarea class="field" rows="1" data-k="desc" placeholder="Short description">${escHtml(c.desc)}</textarea>
      <input class="field num" data-k="price" placeholder="0" value="${escAttr(c.price)}">
      <input class="field" data-k="batch" placeholder="Level (e.g. Beginner Friendly)" value="${escAttr(c.batch)}">
      <button class="del-btn" title="Remove">✕</button>
    `;
    row.querySelectorAll('[data-k]').forEach(el=>{
      el.addEventListener('input', ()=>{ courses[idx][el.dataset.k] = el.value; flashSaved(); saveCourses(); syncStats(); });
    });
    row.querySelector('.del-btn').addEventListener('click', ()=>{
      courses.splice(idx,1); renderCourses(); flashSaved(); saveCourses(); syncStats();
    });
    list.appendChild(row);
  });
}
document.getElementById('add-course').addEventListener('click', ()=>{
  courses.push({title:'', desc:'', price:'', batch:''});
  renderCourses(); flashSaved(); saveCourses(); syncStats();
});
function syncStats(){ document.getElementById('stat-courses').textContent = courses.length; }
function escHtml(s){ return (s||'').replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }
function escAttr(s){ return (s||'').replace(/"/g,'&quot;'); }
loadCourses();
 
// ---- timetable (server se connected) ----
const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const slots = ['9–11 AM','11 AM–1 PM','2–4 PM','4–6 PM','6–8 PM'];
let ttData = {};
 
// server se timetable lao
async function loadTimetable(){
  try {
    const res = await fetch(API + '/api/timetable');
    const data = await res.json();
    ttData = data.tt || {};
  } catch (e) { console.log('Timetable load error', e); }
  buildTimetable();
}
 
// server pe timetable save karo (typing rukne ke 0.6 sec baad)
let ttTimer;
function saveTimetable(){
  clearTimeout(ttTimer);
  ttTimer = setTimeout(async ()=>{
    if (!token) {
      alert('Admin login token nahi mila. Pehle Login page se admin login karo, phir admin page kholo.');
      return;
    }
    try {
      const res = await fetch(API + '/api/admin/timetable', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ tt: ttData })
      });
      if (!res.ok) alert('Timetable save nahi hua (error ' + res.status + '). Dobara admin login karo.');
    } catch (e) {
      alert('Server se connect nahi hua. node server.js chalu hai?');
    }
  }, 600);
}
 
function buildTimetable(){
  const table = document.getElementById('timetable');
  let html = '<thead><tr><th class="time-col">Time</th>' + days.map(d=>`<th>${d}</th>`).join('') + '</tr></thead><tbody>';
  slots.forEach(s=>{
    html += `<tr><td class="time-col">${s}</td>`;
    days.forEach(d=>{
      const key = d+'-'+s;
      const val = ttData[key] || '';
      html += `<td><textarea class="slot" data-key="${key}" placeholder="—">${escHtml(val)}</textarea></td>`;
    });
    html += '</tr>';
  });
  html += '</tbody>';
  table.innerHTML = html;
  table.querySelectorAll('.slot').forEach(el=>{
    el.addEventListener('input', ()=>{ ttData[el.dataset.key] = el.value; flashSaved(); saveTimetable(); });
  });
}
loadTimetable();
 
// ================= COURSE VIDEOS (Bunny Stream + database) =================
titles.videos = ['Course Videos', 'Topics banao aur videos upload karo'];
(function () {
  const css = document.createElement('style');
  css.textContent = `
  #view-videos .vb{background:#0d1220;border:1px solid #1c2438;border-radius:10px;padding:22px;margin-bottom:18px;max-width:820px}
  #view-videos .vb h3{margin:0 0 12px;font-size:16px}
  #view-videos label{display:block;font-size:12px;color:#9aa3b8;margin:14px 0 6px}
  #view-videos .field{width:100%}
  #view-videos .vbtn{background:#6c4df0;color:#fff;border:0;border-radius:10px;padding:13px 22px;font-weight:700;cursor:pointer;margin-top:18px}
  #view-videos .vbtn:disabled{opacity:.5}
  #view-videos .vt{color:#4ade80;font-weight:700;margin:16px 0 6px;font-size:13px;text-transform:uppercase}
  #view-videos .vi{padding:9px 0;border-bottom:1px solid #1c2438}
  #view-videos .vi small{display:block;color:#9aa3b8}
  #v-msg{margin-left:12px}`;
  document.head.appendChild(css);
 
  // menu me "Course Videos" jodo
  let nav = document.querySelector('.nav-item[data-view="videos"]');
  if (!nav) {
    const base = document.querySelector('.nav-item[data-view="courses"]');
    nav = base.cloneNode(true);
    nav.dataset.view = 'videos';
    nav.classList.remove('active');
    const tn = [...nav.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim());
    if (tn) tn.textContent = ' Course Videos';
    else { const sp = [...nav.querySelectorAll('span')].pop(); if (sp) sp.textContent = 'Course Videos'; }
    base.after(nav);
  }
  let view = document.getElementById('view-videos');
  if (!view) {
    view = document.createElement('div');
    view.className = 'view';
    view.id = 'view-videos';
    document.querySelector('.view').parentNode.appendChild(view);
  }
  view.innerHTML = `
    <div class="vb"><h3>Add video to a course</h3>
      <label>Course</label><select id="v-course" class="field"></select>
      <label>Topic name (naya likho ya purana chuno)</label><input id="v-topic" class="field" list="v-topics" placeholder="e.g. Topic 1 - Basics"><datalist id="v-topics"></datalist>
      <label>Video title</label><input id="v-title" class="field" placeholder="e.g. Interface introduction">
      <label>Is video ke baare mein text</label><textarea id="v-desc" class="field" rows="3" placeholder="Is video mein kya sikhaya gaya hai..."></textarea>
      <label>Video file</label><input id="v-file" class="field" type="file" accept="video/*">
      <button class="vbtn" id="v-up">Upload video</button><span id="v-msg"></span>
    </div>
    <div class="vb"><h3>Is course ke topics &amp; videos</h3><div id="v-list">Course chuno.</div></div>`;
 
  const $v = id => document.getElementById(id);
  const hdr = () => ({ 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token });
  const say = (t, ok) => { $v('v-msg').style.color = ok ? '#4ade80' : '#ef4444'; $v('v-msg').textContent = t; };
 
  // Bunny upload ke liye tus library (apne aap load hoti hai, admin.html badalne ki zaroorat nahi)
  function loadTus() {
    return new Promise((ok, no) => {
      if (window.tus) return ok();
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tus-js-client@4.1.0/dist/tus.min.js';
      s.onload = () => ok();
      s.onerror = () => no(new Error('Upload library load nahi hui (internet check karo)'));
      document.head.appendChild(s);
    });
  }
 
  nav.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    nav.classList.add('active'); view.classList.add('active');
    document.getElementById('page-title').textContent = titles.videos[0];
    document.getElementById('page-sub').textContent = titles.videos[1];
    loadVideoCourses();
  });
 
  async function loadVideoCourses() {
    try {
      const r = await fetch(API + '/api/admin-courses');
      const d = await r.json();
      const list = (d.courses || []).filter(c => !oldSamples.includes(c.title));
      $v('v-course').innerHTML = list.map(c => `<option value="${c._id}">${escHtml(c.title)}</option>`).join('');
    } catch (e) { say('Server se connect nahi hua', false); }
    loadTopics();
  }
 
  async function loadTopics() {
    const id = $v('v-course').value;
    if (!id) { $v('v-list').textContent = 'Pehle Courses me course banao.'; return; }
    try {
      const r = await fetch(API + '/api/admin/course-content/' + id, { headers: hdr() });
      const d = await r.json();
      const topics = d.topics || [];
      $v('v-topics').innerHTML = topics.map(t => `<option value="${escAttr(t.title)}">`).join('');
      $v('v-list').innerHTML = topics.length ? topics.map(t =>
        `<div class="vt">${escHtml(t.title)}</div>` +
        t.videos.map(v => `<div class="vi">${escHtml(v.title)}<small>${escHtml(v.description)}</small></div>`).join('')
      ).join('') : 'Abhi koi topic ya video nahi hai.';
    } catch (e) { $v('v-list').textContent = 'Load nahi hua. Dobara admin login karo.'; }
  }
  $v('v-course').addEventListener('change', loadTopics);
 
  $v('v-up').addEventListener('click', async () => {
    const cid = $v('v-course').value, topic = $v('v-topic').value.trim(),
          title = $v('v-title').value.trim(), desc = $v('v-desc').value.trim(),
          file = $v('v-file').files[0];
    if (!token) return say('Admin login token nahi mila. Dobara admin login karo.', false);
    if (!cid || !topic || !title || !file) return say('Course, topic, title aur video chahiye', false);
    $v('v-up').disabled = true;
    try {
      say('Upload shuru...', true);
      await loadTus();
 
      // 1. Backend se Bunny upload ki permission lo (API Key browser ko nahi milti)
      const pr = await fetch(API + '/api/admin/video/create-upload', {
        method: 'POST', headers: hdr(), body: JSON.stringify({ title })
      });
      const sg = await pr.json();
      if (!pr.ok || !sg.success) throw new Error(sg.error || sg.message || 'Upload permission nahi mili (admin login dobara karo)');
 
      // 2. Video seedha Bunny par bhejo
      await new Promise((ok, no) => {
        const u = new tus.Upload(file, {
          endpoint: 'https://video.bunnycdn.com/tusupload',
          retryDelays: [0, 3000, 5000, 10000],
          headers: {
            AuthorizationSignature: sg.signature,
            AuthorizationExpire: sg.expire,
            VideoId: sg.videoId,
            LibraryId: sg.libraryId
          },
          metadata: { filetype: file.type, title },
          onError: e => no(new Error('Upload fail: ' + e)),
          onProgress: (sent, total) => say('Upload ho raha hai... ' + Math.round(sent / total * 100) + '%', true),
          onSuccess: () => ok()
        });
        u.start();
      });
 
      // 3. Video ID database me topic ke saath save karo
      const r = await fetch(API + '/api/admin/courses/' + cid + '/video', {
        method: 'POST', headers: hdr(),
        body: JSON.stringify({ topicTitle: topic, title, description: desc, videoId: sg.videoId })
      });
      const d = await r.json();
      if (!d.success) throw new Error(d.message || 'Save nahi hua');
      say('Video upload ho gaya ✓ (Bunny par processing mein 2-5 min lag sakte hain)', true);
      ['v-title', 'v-desc', 'v-file'].forEach(i => $v(i).value = '');
      loadTopics();
    } catch (e) { say('Error: ' + e.message, false); }
    $v('v-up').disabled = false;
  });
})();
 
// ================= LIVE STUDENTS STATS (total / aaj login / online) =================
(function () {
  const $s = id => document.getElementById(id);
  const authHdr = () => ({ Authorization: 'Bearer ' + token });
 
  const esc = s =>
    String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
 
  const fmtDate = d =>
    d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
 
  function timeAgo(d) {
    if (!d) return 'Never';
    const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
    if (s < 60) return 'Just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' hr ago';
    return fmtDate(d);
  }
 
  // Overview ke cards
  async function loadStats() {
    try {
      const res = await fetch(API + '/api/admin/stats', { headers: authHdr() });
      if (!res.ok) throw new Error('status ' + res.status);
      const d = await res.json();
      $s('stat-students').textContent = d.totalStudents;
      $s('stat-today').textContent = d.loggedInToday;
      $s('stat-online').textContent = d.onlineNow;
      $s('stat-new').textContent = d.newThisMonth;
    } catch (e) {
      console.log('Stats load error:', e.message);
    }
  }
 
  // Students table
  async function loadStudents() {
    const body = $s('students-body');
    try {
      const res = await fetch(API + '/api/admin/students', { headers: authHdr() });
      if (!res.ok) throw new Error('status ' + res.status);
      const d = await res.json();
      const rows = d.students || [];
 
      $s('students-count').textContent = '(' + rows.length + ')';
      body.innerHTML = rows.length
        ? rows.map(s => `<tr>
            <td>${esc(s.name)}</td>
            <td>${esc(s.email)}</td>
            <td>${fmtDate(s.createdAt)}</td>
            <td>${timeAgo(s.lastLogin)}</td>
            <td><span class="status ${s.online ? 'on' : ''}">${s.online ? 'Online' : 'Offline'}</span></td>
          </tr>`).join('')
        : '<tr><td colspan="5">Abhi koi student nahi hai.</td></tr>';
    } catch (e) {
      body.innerHTML = '<tr><td colspan="5">Load nahi hua (' + esc(e.message) + '). Server chalu hai? Dobara admin login karo.</td></tr>';
    }
  }
 
  function refresh() {
    if (!token) return;
    loadStats();
    loadStudents();
  }
 
  refresh();
  setInterval(refresh, 30000); // har 30 second me live update
  document.querySelectorAll('.nav-item[data-view="overview"], .nav-item[data-view="students"]').forEach(el =>
    el.addEventListener('click', refresh)
  );
})();
 