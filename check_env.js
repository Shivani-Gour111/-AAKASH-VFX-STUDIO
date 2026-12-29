const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
console.log('');
console.log('Folder:', process.cwd());
const envPath = path.join(process.cwd(), '.env');
if (!fs.existsSync(envPath)) {
  console.log('❌ .env file is folder me nahi mili. Is file ko apne project folder me rakho.');
  process.exit();
}
const raw = fs.readFileSync(envPath, 'utf8');
const lines = raw.split(/\r?\n/);
const adminLines = lines
  .map((l, i) => ({ l, n: i + 1 }))
  .filter(x => /^\s*ADMIN_PASSWORD\s*=/.test(x.l));

console.log('');
console.log('1) ADMIN_PASSWORD ki lines .env me:', adminLines.length);
if (adminLines.length === 0) {
  console.log('   ❌ Ek bhi nahi mili. Spelling check karo: ADMIN_PASSWORD');
}
if (adminLines.length > 1) {
  console.log('   ❌ Ek se zyada hai (line ' + adminLines.map(x => x.n).join(', ') + '). Sirf ek rakho, baaki mita do.');
}
adminLines.forEach(x => {
  const val = x.l.split('=').slice(1).join('=');
  console.log('   line ' + x.n + ' -> "#" hai?', val.includes('#') ? 'HAAN (galat, hata do)' : 'nahi',
    '| space hai?', /\s/.test(val.trim()) ? 'HAAN (galat, hata do)' : 'nahi');
});
const parsed = dotenv.parse(raw);
const len = parsed.ADMIN_PASSWORD ? parsed.ADMIN_PASSWORD.length : 0;
console.log('');
console.log('2) .env se padhe gaye password ki lambai:', len, len >= 8 ? '✅ theek hai' : '❌ 8 se chhota hai');

console.log('');
console.log('3) Windows me alag se ADMIN_PASSWORD set hai?',
  process.env.ADMIN_PASSWORD ? 'HAAN, lambai ' + process.env.ADMIN_PASSWORD.length + ' (PowerShell me: Remove-Item Env:ADMIN_PASSWORD)' : 'nahi ✅');

const srv = fs.existsSync(path.join(process.cwd(), 'server.js'))
  ? fs.readFileSync(path.join(process.cwd(), 'server.js'), 'utf8') : '';
console.log('');
console.log('4) server.js nayi wali hai?', srv.includes('override: true') ? 'haan ✅' : 'NAHI ❌ (nayi server.js lagao)');
console.log('');