// Admin page: "Devices" section (naye device ki approval)
(function () {
  const API = 'http://localhost:5500';
  const token = () => localStorage.getItem('adminToken');
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = d => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

  // ---------- Sidebar item ----------
  const nav = document.createElement('div');
  nav.className = 'nav-item';
  nav.id = 'nav-devices';
  nav.dataset.view = 'devices';
  nav.innerHTML = '<span class="dotbar"></span>Devices <span id="dev-badge" style="display:none;margin-left:6px;padding:1px 7px;border-radius:10px;background:#ef4444;color:#fff;font-size:11px;font-weight:700;"></span>';
  const anchor = $('nav-coursecontent') || document.querySelector('.nav-item[data-view="courses"]');
  anchor.insertAdjacentElement('afterend', nav);

  // ---------- Section ----------
  const view = document.createElement('section');
  view.className = 'view';
  view.id = 'view-devices';
  view.innerHTML = `
    <div class="card">
      <h2>Naye device ki requests</h2>
      <p style="font-size:13px;opacity:.75;margin:0 0 12px;">Student naye device se login kare to yahan request aati hai. Approve karne par hi us device par course khulega.</p>
      <div class="tt-wrap" id="dev-pending">Loading...</div>
    </div>
    <div class="card">
      <h2>Allowed devices</h2>
      <div class="tt-wrap" id="dev-approved"></div>
    </div>
    <div class="card">
      <h2>Rejected / hataye hue</h2>
      <div class="tt-wrap" id="dev-other"></div>
    </div>`;
  document.querySelector('main').appendChild(view);

  const btn = (act, id, text, color) =>
    '<button data-act="' + act + '" data-id="' + id + '" style="margin:2px 4px 2px 0;padding:6px 10px;cursor:pointer;border-radius:6px;border:1px solid ' + color + ';background:transparent;color:' + color + ';font-size:12px;">' + text + '</button>';

  function who(s) {
    if (!s) return '<em>(account delete ho gaya)</em>';
    return '<strong>' + esc(s.name) + '</strong><br><small style="opacity:.75">' + esc(s.identifier) + ' · ' + esc(s.phone) + ' · ' + esc(s.city) + '</small>';
  }

  function table(rows, head, rowFn, emptyText) {
    if (!rows.length) return emptyText;
    return '<table><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(rowFn).join('') + '</tbody></table>';
  }

  let lastDevices = [];

  function render() {
    const pending = lastDevices.filter(d => d.status === 'pending');
    const approved = lastDevices.filter(d => d.status === 'approved');
    const other = lastDevices.filter(d => d.status === 'rejected' || d.status === 'revoked');

    $('dev-pending').innerHTML = table(pending, ['Student', 'Device', 'Request time', 'Action'], d =>
      '<tr><td>' + who(d.student) + '</td><td>' + esc(d.label) + '</td><td>' + fmt(d.createdAt) + '</td><td>' +
      btn('approve-replace', d._id, 'Approve (purana device hata do)', '#22c55e') +
      btn('approve-add', d._id, 'Approve (extra device)', '#38bdf8') +
      btn('reject', d._id, 'Reject', '#ef4444') + '</td></tr>',
      'Abhi koi request nahi hai.');

    $('dev-approved').innerHTML = table(approved, ['Student', 'Device', 'Last used', 'Action'], d =>
      '<tr><td>' + who(d.student) + '</td><td>' + esc(d.label) + '</td><td>' + fmt(d.lastUsed) + '</td><td>' +
      btn('remove', d._id, 'Remove', '#ef4444') + '</td></tr>',
      'Abhi koi device nahi hai.');

    $('dev-other').innerHTML = table(other, ['Student', 'Device', 'Status', 'Action'], d =>
      '<tr><td>' + who(d.student) + '</td><td>' + esc(d.label) + '</td><td>' + esc(d.status) + '</td><td>' +
      btn('remove', d._id, 'Delete record', '#ef4444') + '</td></tr>',
      'Kuch nahi.');
  }

  async function load() {
    if (!token()) return;
    try {
      const res = await fetch(API + '/api/admin/devices', { headers: { Authorization: 'Bearer ' + token() } });
      if (!res.ok) throw new Error('status ' + res.status);
      const data = await res.json();
      lastDevices = data.devices || [];
      const n = lastDevices.filter(d => d.status === 'pending').length;
      const badge = $('dev-badge');
      badge.textContent = n;
      badge.style.display = n ? 'inline-block' : 'none';
      render();
    } catch (e) {
      $('dev-pending').textContent = 'Load nahi hua (' + e.message + '). Dobara admin login karo.';
    }
  }

  async function act(action, id) {
    const h = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() };
    if (action === 'approve-replace') {
      if (!confirm('Is student ka purana device band ho jayega, sirf ye naya device chalega. Approve karein?')) return;
      return fetch(API + '/api/admin/devices/' + id + '/approve', { method: 'POST', headers: h, body: JSON.stringify({ mode: 'replace' }) });
    }
    if (action === 'approve-add') {
      return fetch(API + '/api/admin/devices/' + id + '/approve', { method: 'POST', headers: h, body: JSON.stringify({ mode: 'add' }) });
    }
    if (action === 'reject') {
      return fetch(API + '/api/admin/devices/' + id + '/reject', { method: 'POST', headers: h });
    }
    if (action === 'remove') {
      if (!confirm('Ye device hata dein? Student ko dobara login karna padega.')) return;
      return fetch(API + '/api/admin/devices/' + id, { method: 'DELETE', headers: h });
    }
  }

  view.addEventListener('click', async e => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    b.disabled = true;
    try {
      const r = await act(b.dataset.act, b.dataset.id);
      if (r && !r.ok) alert('Error ' + r.status + '. Dobara admin login karo.');
    } catch (err) {
      alert('Server se connect nahi hua.');
    }
    load();
  });

  nav.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    nav.classList.add('active');
    document.querySelectorAll('main .view').forEach(v => v.classList.remove('active'));
    view.classList.add('active');
    $('page-title').textContent = 'Devices';
    $('page-sub').textContent = 'Naye device ki approval yahan se karo';
    load();
  });

  load();
  setInterval(load, 20000);
})();
