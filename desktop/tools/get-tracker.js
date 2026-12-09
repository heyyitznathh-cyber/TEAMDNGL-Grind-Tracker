// Gets the tracker (the website files on the gh-pages branch) into a site/ folder at the top of the repo,
// so you can edit it in VS Code and run the app on it. Run again any time to pull the latest.
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..'), site = path.join(root, 'site');
const run = (c, cwd = root) => execSync(c, { cwd, stdio: 'inherit' });
if (!fs.existsSync(path.join(site, 'index.html'))) {
  run('git fetch origin gh-pages');
  run(`git worktree add "${site}" gh-pages`);
} else {
  run('git pull --ff-only', site);
}
run(`node "${path.join(__dirname, 'copy-web.js')}" "${site}"`, path.join(root, 'desktop'));
console.log('\nTracker ready in site/. Edit site/index.html, then press F5 in VS Code to run the app.');
