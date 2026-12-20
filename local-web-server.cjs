// Optional ZIP launcher server. The hosted app and Live Server do not use this.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {spawn} = require('node:child_process');
const readline = require('node:readline');

const ROOT = __dirname;
const ALLOWED = new Set(['index.html', 'README.html', 'README.md', 'LICENSE', 'style.css',
  'menu-controls.css', 'media-sync.css', 'workspace-panels.css', 'guide.css', 'lesson-import.css',
  'site.webmanifest', 'version.json', 'assets', 'js', 'docs']);
const TYPES = {'':'text/plain; charset=utf-8', '.txt':'text/plain; charset=utf-8', '.html':'text/html; charset=utf-8', '.md':'text/plain; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json', '.webmanifest':'application/manifest+json',
  '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.ico':'image/x-icon',
  '.woff':'font/woff', '.woff2':'font/woff2', '.otf':'font/otf', '.ttf':'font/ttf',
  '.xml':'application/xml', '.musicxml':'application/xml', '.pdf':'application/pdf', '.wasm':'application/wasm',
  '.zip':'application/zip', '.onnx':'application/octet-stream', '.mp3':'audio/mpeg', '.wav':'audio/wav', '.ogg':'audio/ogg'};

function within(root, target) {
  const relative = path.relative(root, target);
  return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`));
}

function createAppServer(root = ROOT) {
  const server = http.createServer(async (req, res) => {
    if (req.url === '/desktop/audiveris' || req.url === '/desktop/homr') {
      const {address,port} = server.address();
      return require('./desktop-audiveris.cjs').handleAudiveris(req,res,address,port);
    }
    const send = (status, body, type = 'text/plain; charset=utf-8') => {
      res.writeHead(status, {'Content-Type':type, 'X-Content-Type-Options':'nosniff', 'Cache-Control':'no-cache'});
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, 'Use GET or HEAD.');
    let pathname;
    try { pathname = decodeURIComponent((req.url || '/').split('?')[0]); }
    catch { return send(400, 'Invalid URL.'); }
    pathname = pathname.replace(/\\/g, '/');
    if (pathname.includes('\0')) return send(400, 'Invalid URL.');
    if (pathname === '/') pathname = '/index.html';
    const relative = pathname.replace(/^\/+/, '');
    if (!ALLOWED.has(relative.split('/')[0])) return send(404, 'Not found.');
    const target = path.resolve(root, relative);
    if (!within(root, target) || !ALLOWED.has(path.relative(root, target).split(path.sep)[0])) return send(404, 'Not found.');
    try {
      const [realRoot, realTarget] = await Promise.all([fs.realpath(root), fs.realpath(target)]);
      if (!within(realRoot, realTarget) || !ALLOWED.has(path.relative(realRoot, realTarget).split(path.sep)[0])) return send(404, 'Not found.');
      const data = await fs.readFile(realTarget);
      send(200, data, TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream');
    } catch { send(404, 'Not found.'); }
  });
  return server;
}

function minimizeLauncherTerminal() {
  const tty = process.env.GTS_LAUNCHER_TTY;
  if (process.platform !== 'darwin' || process.env.TERM_PROGRAM !== 'Apple_Terminal' || !tty?.startsWith('/dev/')) return;

  // Only minimize the launcher's own window, and leave shared tabbed windows alone.
  const script = `on run arguments
    tell application id "com.apple.Terminal"
      repeat with launcherWindow in windows
        if (count tabs of launcherWindow) is 1 then
          if (tty of tab 1 of launcherWindow) is (item 1 of arguments) then
            set miniaturized of launcherWindow to true
            return
          end if
        end if
      end repeat
    end tell
  end run`;
  spawn('/usr/bin/osascript', ['-e', script, tty], {stdio:'ignore'}).once('error', () => {});
}

function openBrowser(url, onOpened) {
  const command = process.platform === 'win32' ? 'powershell.exe' : 'open';
  const args = process.platform === 'win32'
    ? ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', `Start-Process '${url}'`] : [url];
  const child = spawn(command, args, {stdio:'ignore', windowsHide:true});
  const manual = () => console.log(`Open this address in your browser: ${url}`);
  child.once('error', manual);
  child.once('exit', code => {
    if (code === 0) onOpened?.();
    else manual();
  });
}

function copyAddress(url, start = spawn) {
  // Native clipboard tools; no shell interpolation and no browser permissions.
  return new Promise(resolve => {
    const command = process.platform === 'win32' ? 'clip.exe' : 'pbcopy';
    const child = start(command, [], {stdio:['pipe', 'ignore', 'ignore'], windowsHide:true});
    child.on('error', () => resolve(false));
    child.on('close', code => resolve(code === 0));
    child.stdin.on('error', () => resolve(false));
    child.stdin.end(url);
  });
}

if (require.main === module) {
  if (Number(process.versions.node.split('.')[0]) < 22) {
    console.error('Please install Node.js 22 or newer from https://nodejs.org/');
    process.exitCode = 1;
  } else {
    const port = Number(process.env.GTS_PORT || 8081);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      console.error('GTS_PORT must be a port number from 1 to 65535.');
      process.exitCode = 1;
    } else {
      const server = createAppServer();
      server.on('error', error => {
        console.error(error.code === 'EADDRINUSE'
          ? `Port ${port} is already in use. Close the other launcher or choose another GTS_PORT.`
          : `Could not start Guitar Trainer: ${error.message}`);
        process.exitCode = 1;
      });
      server.listen(port, '127.0.0.1', () => {
        // Keep listening private to this computer, but use the hostname for
        // embedded media: some YouTube videos reject a numeric-IP origin.
        const url = `http://localhost:${port}/`;
        const openOnStart = process.argv.includes('--open');
        console.log(`Guitar Trainer Studio: ${url}\nServer IP: 127.0.0.1 (this computer only), port ${port}.\nUse the localhost address above for YouTube compatibility.\nKeep this window open while practicing. Press Ctrl+C to stop.\nUse a Web MIDI browser such as Chrome for guitar input.`);
        if (process.stdin.isTTY) {
          if (openOnStart) console.log('Press Enter to reopen the app in your browser.');
          console.log('Press C then Enter to copy the local address for another browser.');
          const input = readline.createInterface({input:process.stdin, output:process.stdout});
          input.on('line', async line => {
            if (openOnStart && line === '') {
              openBrowser(url);
              return;
            }
            if (line.trim().toLowerCase() !== 'c') return;
            console.log(await copyAddress(url) ? `Copied: ${url}` : `Could not copy automatically. Select and copy this address: ${url}`);
          });
          server.on('close', () => input.close());
        }
        if (openOnStart) openBrowser(url, minimizeLauncherTerminal);
      });
    }
  }
}

module.exports = {createAppServer, copyAddress};
