// Admin page: "Course Videos" section (topics + video upload via Bunny Stream)
(function () {
  const API = 'http://localhost:5500';
  const token = () => localStorage.getItem('adminToken');
  const $ = id => document.getElementById(id);
  // to uska duplicate menu aur section hata do (sirf yahi wala chalega)
  document.querySelectorAll('.nav-item[data-view="videos"], #view-videos').forEach(e => e.remove());

  // ---------- Sidebar item ----------
  const nav = document.createElement('div');
  nav.className = 'nav-item';
  nav.dataset.view = 'coursecontent';
  nav.id = 'nav-coursecontent';
  nav.innerHTML = '<span class="dotbar"></span>Course Videos';
  const coursesNav = document.querySelector('.nav-item[data-view="courses"]');
  coursesNav.insertAdjacentElement('afterend', nav);

  // ---------- Section ----------
  const view = document.createElement('section');
  view.className = 'view';
  view.id = 'view-coursecontent';
  view.innerHTML = `
    <div class="card">
      <h2>Add video to a course</h2>
      <div class="form-row">
        <label for="cc-course">Course</label>
        <select class="field" id="cc-course"></select>
      </div>
      <div class="form-row">
        <label for="cc-topic">Topic name (naya likho ya purana chuno)</label>
        <input class="field" id="cc-topic" list="cc-topics" placeholder="e.g. Topic 1 - Basics">
        <datalist id="cc-topics"></datalist>
      </div>
      <div class="form-row">
        <label for="cc-title">Video title</label>
        <input class="field" id="cc-title" placeholder="e.g. Interface introduction">
      </div>
      <div class="form-row">
        <label for="cc-desc">Is video ke baare mein text</label>
        <textarea class="field" rows="3" id="cc-desc" placeholder="Is video mein kya sikhaya gaya hai..."></textarea>
      </div>
      <div class="form-row">
        <label for="cc-file">Video file</label>
        <input class="field" type="file" id="cc-file" accept="video/*">
      </div>
      <button class="add-btn" id="cc-upload">Upload video</button>
      <p id="cc-status" style="margin-top:12px;font-size:14px;"></p>
    </div>

    <div class="card">
      <h2>Is course ke topics &amp; videos</h2>
      <div id="cc-list"></div>
    </div>
  `;
  document.querySelector('main').appendChild(view);

  // ---------- Helpers ----------
  function setStatus(msg, isErr) {
    const el = $('cc-status');
    el.textContent = msg;
    el.style.color = isErr ? '#e74c3c' : '';
  }

  async function loadCourses() {
    const sel = $('cc-course');
    const keep = sel.value;
    try {
      const res = await fetch(API + '/api/admin-courses');
      const data = await res.json();
      sel.innerHTML = '';
      (data.courses || []).forEach(c => {
        const o = document.createElement('option');
        o.value = c._id;
        o.textContent = c.title || '(no title)';
        sel.appendChild(o);
      });
      if (keep) sel.value = keep;
      if (!sel.options.length) {
        const o = document.createElement('option');
        o.textContent = 'Pehle Courses tab mein course banao aur save karo';
        o.value = '';
        sel.appendChild(o);
      }
    } catch (e) {
      setStatus('Courses load nahi hue. Server chalu hai?', true);
    }
    loadContent();
  }

  async function loadContent() {
    const courseId = $('cc-course').value;
    const list = $('cc-list');
    const dl = $('cc-topics');
    list.textContent = '';
    dl.innerHTML = '';
    if (!courseId) return;

    try {
      const res = await fetch(API + '/api/admin/course-content/' + courseId, {
        headers: { Authorization: 'Bearer ' + token() }
      });
      const data = await res.json();
      const topics = data.topics || [];

      if (!topics.length) {
        list.textContent = 'Abhi koi topic ya video nahi hai.';
        return;
      }

      topics.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.title;
        dl.appendChild(opt);

        const h = document.createElement('h3');
        h.textContent = t.title + ' (' + (t.videos || []).length + ' videos)';
        h.style.cssText = 'margin:16px 0 8px;';
        list.appendChild(h);

        (t.videos || []).forEach((v, i) => {
          const row = document.createElement('div');
          row.style.cssText = 'padding:8px 0;border-top:1px solid rgba(128,128,128,.25);';

          const name = document.createElement('div');
          name.style.fontWeight = '600';
          name.textContent = (i + 1) + '. ' + v.title;

          const txt = document.createElement('div');
          txt.style.cssText = 'font-size:13px;opacity:.75;';
          txt.textContent = v.description || '';
          let player;
          if (v.embedUrl) {
            player = document.createElement('iframe');
            player.src = v.embedUrl;
            player.loading = 'lazy';
            player.allow = 'accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen';
            player.allowFullscreen = true;
            player.style.cssText = 'width:100%;max-width:420px;aspect-ratio:16/9;border:0;margin-top:8px;border-radius:8px;display:block;';
          } else {
            player = document.createElement('video');
            player.src = v.url;
            player.controls = true;
            player.preload = 'metadata';
            player.style.cssText = 'width:100%;max-width:420px;margin-top:8px;border-radius:8px;display:block;';
          }

          // ---- Delete button ----
          const del = document.createElement('button');
          del.textContent = 'Delete video';
          del.style.cssText = 'margin-top:8px;padding:6px 12px;cursor:pointer;border:1px solid #e74c3c;background:transparent;color:#e74c3c;border-radius:6px;';
          del.addEventListener('click', async () => {
            if (!confirm('"' + v.title + '" video delete karni hai? Ye wapas nahi aayegi.')) return;
            del.disabled = true;
            del.textContent = 'Deleting...';
            try {
              const r = await fetch(API + '/api/admin/courses/' + $('cc-course').value + '/video/' + v._id, {
                method: 'DELETE',
                headers: { Authorization: 'Bearer ' + token() }
              }).then(r => r.json());
              if (!r.success) throw new Error(r.message || 'Delete nahi hua');
              setStatus('Video delete ho gayi ✓');
              loadContent();
            } catch (e) {
              alert('Error: ' + e.message);
              del.disabled = false;
              del.textContent = 'Delete video';
            }
          });

          row.append(name, txt, player, del);
          list.appendChild(row);
        });
      });
    } catch (e) {
      list.textContent = 'Content load nahi hua.';
    }
  }
  function loadTus() {
    return new Promise((resolve, reject) => {
      if (window.tus) return resolve();
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tus-js-client@4.1.0/dist/tus.min.js';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Upload library load nahi hui (internet check karo)'));
      document.head.appendChild(s);
    });
  }
  async function uploadToBunny(file, title) {
    await loadTus();

    const res = await fetch(API + '/api/admin/video/create-upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() },
      body: JSON.stringify({ title })
    });
    const s = await res.json();
    if (!res.ok || !s.success) {
      throw new Error(s.error || s.message || 'Upload permission nahi mili (admin login dobara karo)');
    }

    await new Promise((resolve, reject) => {
      const u = new tus.Upload(file, {
        endpoint: 'https://video.bunnycdn.com/tusupload',
        retryDelays: [0, 3000, 5000, 10000],
        headers: {
          AuthorizationSignature: s.signature,
          AuthorizationExpire: s.expire,
          VideoId: s.videoId,
          LibraryId: s.libraryId
        },
        metadata: { filetype: file.type, title },
        onError: e => reject(new Error('Upload fail: ' + e)),
        onProgress: (sent, total) => setStatus('Upload ho raha hai... ' + Math.round((sent / total) * 100) + '%'),
        onSuccess: () => resolve()
      });
      u.start();
    });

    return s.videoId;
  }

  nav.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    nav.classList.add('active');
    document.querySelectorAll('main .view').forEach(v => v.classList.remove('active'));
    view.classList.add('active');
    $('page-title').textContent = 'Course Videos';
    $('page-sub').textContent = 'Topics banao aur videos upload karo';
    loadCourses();
  });

  $('cc-course').addEventListener('change', loadContent);

  $('cc-upload').addEventListener('click', async () => {
    const courseId = $('cc-course').value;
    const topicTitle = $('cc-topic').value.trim();
    const title = $('cc-title').value.trim();
    const description = $('cc-desc').value.trim();
    const file = $('cc-file').files[0];

    if (!courseId) return setStatus('Pehle course chuno.', true);
    if (!topicTitle) return setStatus('Topic ka naam likho.', true);
    if (!title) return setStatus('Video ka title likho.', true);
    if (!file) return setStatus('Video file chuno.', true);

    const btn = $('cc-upload');
    btn.disabled = true;
    try {
      setStatus('Upload shuru ho raha hai...');
      const videoId = await uploadToBunny(file, title);

      setStatus('Save ho raha hai...');
      const res = await fetch(API + '/api/admin/courses/' + courseId + '/video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token()
        },
        body: JSON.stringify({ topicTitle, title, description, videoId })
      }).then(r => r.json());

      if (!res.success) throw new Error(res.message || 'Save nahi hua');

      setStatus('Video upload ho gayi ✓ (Bunny par processing mein 2-5 min lag sakte hain)');
      $('cc-title').value = '';
      $('cc-desc').value = '';
      $('cc-file').value = '';
      loadContent();
    } catch (err) {
      setStatus('Error: ' + err.message, true);
    } finally {
      btn.disabled = false;
    }
  });
})();