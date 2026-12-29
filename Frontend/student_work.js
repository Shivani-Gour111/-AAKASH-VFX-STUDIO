const API = 'http://localhost:5500';
const MIN_SLOTS = 6;
const grid = document.getElementById('sw-grid');
let projects = [];

async function load() {
  try {
    const res = await fetch(`${API}/api/student-work`);
    projects = await res.json();
  } catch {
    projects = [];
  }                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      sT
  render();
}

function render() {
  grid.innerHTML = '';
  const max = Math.max(MIN_SLOTS, ...projects.map((p) => p.slot));
  for (let n = 1; n <= max; n++) {
    const p = projects.find((x) => x.slot === n);
    grid.appendChild(p ? filled(p) : empty(n));
  }
}
function empty(n) {
  const d = document.createElement('div');
  d.className = 'project-card';
  const s = document.createElement('span');
  s.className = 'slot-number';
  s.textContent = 'SLOT ' + String(n).padStart(2, '0');
  d.appendChild(s);
  return d;
}
function filled(p) {
  const d = document.createElement('div');
  d.className = 'project-card sw-filled';
  d.tabIndex = 0;
  d.setAttribute('role', 'button');
  if (p.image) {
    const img = document.createElement('img');
    img.src = API + p.image;
    img.alt = p.title;
    d.appendChild(img);
  } else {
    const ph = document.createElement('div');
    ph.className = 'sw-noimg';
    d.appendChild(ph);
  }
  const info = document.createElement('div');
  info.className = 'sw-info';
  const h = document.createElement('h4'); h.textContent = p.title;
  const by = document.createElement('div'); by.className = 'sw-by'; by.textContent = 'by ' + p.studentName;
  info.append(h, by);
  d.appendChild(info);
  d.addEventListener('click', () => openViewer(p));
  d.addEventListener('keydown', (e) => { if (e.key === 'Enter') openViewer(p); });
  return d;
}
const viewer = document.createElement('div');
viewer.className = 'sw-viewer sw-viewer-hidden';
viewer.innerHTML = `
  <div class="sw-viewer-box">
    <button class="sw-viewer-close" type="button" aria-label="Close">✕</button>
    <div class="sw-viewer-media" id="swv-media"></div>
    <div class="sw-viewer-body">
      <h3 id="swv-title"></h3>
      <div class="sw-viewer-by" id="swv-by"></div>
      <p id="swv-desc"></p>
      <div id="swv-actions"></div>
    </div>
  </div>`;
document.body.appendChild(viewer);

const $ = (id) => document.getElementById(id);
function youtubeId(url) {
  try {
    const u = new URL(url);
    let id = '';
    if (u.hostname.includes('youtu.be')) id = u.pathname.slice(1);
    else if (u.hostname.includes('youtube.com')) {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
      else {
        const m = u.pathname.match(/^\/(embed|shorts)\/([^/?]+)/);
        if (m) id = m[2];
      }
    }
    return /^[\w-]{11}$/.test(id) ? id : '';
  } catch {
    return '';
  }
}

function openViewer(p) {
  const media = $('swv-media');
  const actions = $('swv-actions');
  media.innerHTML = '';
  actions.innerHTML = '';

  const link = /^https?:\/\//i.test(p.link) ? p.link : '';
  const yt = link ? youtubeId(link) : '';

  if (yt) {
    // YouTube video: popup ke andar hi chalega
    const f = document.createElement('iframe');
    f.src = `https://www.youtube.com/embed/${yt}`;
    f.allow = 'accelerometer; autoplay; encrypted-media; picture-in-picture';
    f.allowFullscreen = true;
    media.appendChild(f);
  } else if (p.image) {
    const img = document.createElement('img');
    img.src = API + p.image;
    img.alt = p.title;
    media.appendChild(img);
  } else {
    const ph = document.createElement('div');
    ph.className = 'sw-noimg';
    media.appendChild(ph);
  }

  $('swv-title').textContent = p.title;
  $('swv-by').textContent = 'by ' + p.studentName;
  $('swv-desc').textContent = p.description || '';

  if (link && !yt) {
    const a = document.createElement('a');
    a.className = 'sw-watch';
    a.href = link;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'Open project ▶';
    actions.appendChild(a);
  }

  viewer.classList.remove('sw-viewer-hidden');
  document.body.style.overflow = 'hidden';
}

function closeViewer() {
  viewer.classList.add('sw-viewer-hidden');
  $('swv-media').innerHTML = '';   
  document.body.style.overflow = '';
}

viewer.querySelector('.sw-viewer-close').addEventListener('click', closeViewer);
viewer.addEventListener('click', (e) => { if (e.target === viewer) closeViewer(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeViewer(); });

load();