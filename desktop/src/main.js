// #TEAMDNGL: Grind Tracker - desktop app.
// Carries its own copy of the tracker (the web/ folder, copied in when the app is built) and serves it
// from a private server on this PC only, so it works without the website and the LIVE Studio overlay
// link points at the app. Extras: keeps scanning when minimised, no permission prompts, its own window
// picker for LIVE Studio / PC capture, remembers its size, and updates itself from GitHub releases.
const { app, BrowserWindow, session, desktopCapturer, ipcMain, shell, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');

// fixed port: the tracker's saved settings belong to this address, so it must stay the same
const PORTS = [47613, 47614, 47615];
// the installed app uses its own copy (web/). When you run it from VS Code, it uses the tracker files in the
// site/ folder at the top of the repo instead, so your edits show up as soon as you press F5 / Reload.
const DEV_SITE = path.join(__dirname, '..', '..', 'site');
const WEB = (!app.isPackaged && fs.existsSync(path.join(DEV_SITE, 'index.html'))) ? DEV_SITE : path.join(__dirname, '..', 'web');
let SITE = '';
let SITE_HOST = '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

function startServer() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (p === '/' || p === '') p = '/index.html';
    const file = path.normalize(path.join(WEB, p));
    if (!file.startsWith(WEB)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  });
  return new Promise((resolve, reject) => {
    let i = 0;
    const tryNext = () => {
      if (i >= PORTS.length) return reject(new Error('no free port'));
      const port = PORTS[i++];
      server.once('error', tryNext);
      server.listen(port, '127.0.0.1', () => { server.removeAllListeners('error'); resolve(port); });
    };
    tryNext();
  });
}
const STATE_FILE = () => path.join(app.getPath('userData'), 'window.json');

let win = null;
let picker = null;

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

// keep the scan running at full speed when the window is hidden or minimised
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE(), 'utf8')); } catch (e) { return {}; }
}
function saveState() {
  if (!win) return;
  try {
    const st = { bounds: win.getNormalBounds(), max: win.isMaximized(), top: win.isAlwaysOnTop() };
    fs.writeFileSync(STATE_FILE(), JSON.stringify(st));
  } catch (e) { /* not important */ }
}

const isOwn = (u) => { try { return new URL(u).host === SITE_HOST; } catch (e) { return false; } };

function createWindow() {
  const st = loadState();
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 600,
    ...(st.bounds || {}),
    title: '#TEAMDNGL: Grind Tracker',
    backgroundColor: '#0b0d0c',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false
    }
  });
  if (st.max) win.maximize();
  if (st.top) win.setAlwaysOnTop(true);
  win.once('ready-to-show', () => win.show());
  ['resize', 'move', 'close'].forEach((e) => win.on(e, saveState));
  win.on('closed', () => { win = null; });

  // links to other sites (Discord, TikTok, GitHub...) open in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isOwn(url)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: '#0b0d0c' } };
    if (/^https?:|^mailto:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!isOwn(url) && !url.startsWith('file:')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); }
  });

  // no internet: show a friendly page with a retry button
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (isMain && code !== -3) win.loadFile(path.join(__dirname, 'offline.html'));
  });

  // app layout: no website welcome banner, just a slim top bar with the logo and links, straight into the tracker
  win.webContents.on('dom-ready', () => {
    if (!isOwn(win.webContents.getURL()) || /[?&](overlay|mini)\b/.test(win.webContents.getURL())) return;
    win.webContents.insertCSS(`
      .hero{min-height:0!important;background:#0b0d0c}
      .hero-bg,.hero-copy,.hero::after,#installBtn{display:none!important}
      .nav{padding:8px max(2vw,12px)!important;border-bottom:1px solid rgba(255,122,26,.18)}
      .nav .logo .mark{width:40px!important;height:40px!important}.nav .logo .word{height:36px!important}
      .nav .links a[href="#tracker"]{display:none}
    `);
  });
  win.loadURL(SITE);
  buildMenu();
}

function buildMenu() {
  const tpl = [
    { label: 'Tracker', submenu: [
      { label: 'Reload', accelerator: 'F5', click: () => win && win.loadURL(SITE) },
      { label: 'Always on top', type: 'checkbox', checked: !!(win && win.isAlwaysOnTop()), click: (m) => { win.setAlwaysOnTop(m.checked); saveState(); } },
      { type: 'separator' },
      { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' },
      { role: 'togglefullscreen' },
      { type: 'separator' },
      { role: 'quit' }
    ] },
    { label: 'Help', submenu: [
      { label: 'Check for updates', click: () => checkUpdates(true) },
      { label: 'Open website', click: () => shell.openExternal('https://teamdngltracker.com/') },
      { label: 'Developer tools', accelerator: 'Ctrl+Shift+I', click: () => win && win.webContents.toggleDevTools() },
      { label: `Version ${app.getVersion()}`, enabled: false }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

// camera / capture card and notifications are allowed without a prompt, but only for the tracker site
function setupPermissions() {
  const ok = new Set(['media', 'display-capture', 'notifications', 'clipboard-sanitized-write', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, details) => {
    const from = (details && details.requestingUrl) || wc.getURL();
    cb(ok.has(perm) && isOwn(from));
  });
  session.defaultSession.setPermissionCheckHandler((wc, perm, origin) => ok.has(perm) && isOwn(origin || ''));

  // "Start capture" for PC / LIVE Studio dual layout: our own window picker
  session.defaultSession.setDisplayMediaRequestHandler(async (req, cb) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['window', 'screen'], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: true });
      const list = sources
        .filter((s) => s.name && !/Grind Tracker/i.test(s.name))
        .map((s) => ({ id: s.id, name: s.name, screen: s.id.startsWith('screen:'), thumb: s.thumbnail.toDataURL(), icon: s.appIcon ? s.appIcon.toDataURL() : '' }));
      const id = await pickSource(list);
      const src = sources.find((s) => s.id === id);
      if (src) cb({ video: src }); else cb({});
    } catch (e) { cb({}); }
  });
}

function pickSource(list) {
  return new Promise((resolve) => {
    if (picker) { picker.close(); }
    picker = new BrowserWindow({
      parent: win, modal: true, width: 920, height: 640, resizable: true, minimizable: false, maximizable: false,
      title: 'Choose what to read', backgroundColor: '#0b0d0c', autoHideMenuBar: true, show: false,
      webPreferences: { preload: path.join(__dirname, 'picker-preload.js'), contextIsolation: true, sandbox: true }
    });
    let done = false;
    const finish = (id) => { if (done) return; done = true; ipcMain.removeHandler('picker:list'); ipcMain.removeAllListeners('picker:choose'); resolve(id); if (picker) picker.close(); };
    ipcMain.removeHandler('picker:list');
    ipcMain.handle('picker:list', () => list);
    ipcMain.once('picker:choose', (e, id) => finish(id));
    picker.on('closed', () => { picker = null; finish(null); });
    picker.once('ready-to-show', () => picker.show());
    picker.loadFile(path.join(__dirname, 'picker.html'));
  });
}

// updates from GitHub releases
let updater = null;
function checkUpdates(manual) {
  if (!app.isPackaged) { if (manual) dialog.showMessageBox(win, { message: 'Updates only work in the installed app.' }); return; }
  try {
    if (!updater) {
      updater = require('electron-updater').autoUpdater;
      updater.autoDownload = true;
      updater.on('update-downloaded', async (info) => {
        const r = await dialog.showMessageBox(win, {
          type: 'info', buttons: ['Restart now', 'Later'], defaultId: 0, cancelId: 1,
          title: 'Update ready', message: `Version ${info.version} is ready.`, detail: 'Restart the tracker to finish updating. Your grind is saved.'
        });
        if (r.response === 0) updater.quitAndInstall();
      });
      updater.on('update-not-available', () => { if (updater._manual) dialog.showMessageBox(win, { message: 'You have the latest version.' }); });
      updater.on('error', () => { if (updater._manual) dialog.showMessageBox(win, { type: 'warning', message: 'Could not check for updates right now.' }); });
    }
    updater._manual = !!manual;
    updater.checkForUpdates().catch(() => {});
  } catch (e) { /* updater missing: ignore */ }
}

ipcMain.on('app:retry', () => win && win.loadURL(SITE));

app.whenReady().then(async () => {
  app.setAppUserModelId('com.teamdngl.grindtracker');
  try { const port = await startServer(); SITE = `http://127.0.0.1:${port}/`; SITE_HOST = `127.0.0.1:${port}`; }
  catch (e) { dialog.showErrorBox('Grind Tracker', 'The tracker could not start because its ports are in use. Close other copies of the tracker and try again.'); app.quit(); return; }
  setupPermissions();
  createWindow();
  setTimeout(() => checkUpdates(false), 8000);
});
app.on('window-all-closed', () => app.quit());
