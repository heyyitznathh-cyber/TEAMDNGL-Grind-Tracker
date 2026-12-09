// Copies the tracker from a checkout of the website (gh-pages) into web/ for the app to carry.
// Usage: node tools/copy-web.js <path to website files>
const fs = require('fs'), path = require('path');
const src = path.resolve(process.argv[2] || '../site'), out = path.resolve(__dirname, '..', 'web');
// not needed in the app: site setup files, scripts, domain file, and the service worker (it would keep old copies after an app update)
const SKIP = new Set(['.git', '.github', 'setup', 'CNAME', 'README.md', 'sw.js']);
fs.rmSync(out, { recursive: true, force: true });
(function copy(a, b) {
  fs.mkdirSync(b, { recursive: true });
  for (const n of fs.readdirSync(a)) {
    if (SKIP.has(n) || n.endsWith('.py')) continue;
    const s = path.join(a, n), d = path.join(b, n);
    if (fs.statSync(s).isDirectory()) copy(s, d); else fs.copyFileSync(s, d);
  }
})(src, out);
if (!fs.existsSync(path.join(out, 'index.html'))) { console.error('index.html missing from ' + src); process.exit(1); }
console.log('copied tracker from ' + src + ' to ' + out);
