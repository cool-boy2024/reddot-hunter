#!/usr/bin/env node
/**
 * RedDot Hunter — Real 2x High-Res Product Screenshot Capturer (video-shotcraft Q1 & Q2)
 * Launches local demo server + headless Chrome @ deviceScaleFactor: 2 to capture crisp real UI textures:
 *  - cap_multiapp.png  (All-Apps message drawer with unread badges)
 *  - cap_wechat.png    (WeChat / DingTalk drawer with unread badges)
 *  - cap_clean.png     (Same All-Apps drawer cleared to 0 unread for before-after wipe!)
 *  - cap_upload.png    (Custom PNG/GIF upload & kichiku voice pack panel)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CAP_DIR = path.join(__dirname, 'captures');
const CHROME_BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CHROME_PROFILE = path.join(__dirname, '.chrome-cap-profile');

fs.mkdirSync(CAP_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png'
};

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const rel = (req.url || '/').split('?')[0];
      const fp = path.resolve(ROOT, '.' + (rel === '/' ? '/demo/index.html' : rel));
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

function getFreePort() {
  return new Promise((resolve) => {
    const s = http.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}

function launchChrome(debugPort) {
  fs.rmSync(CHROME_PROFILE, { recursive: true, force: true });
  fs.mkdirSync(CHROME_PROFILE, { recursive: true });
  const proc = spawn(CHROME_BIN, [
    '--headless=new',
    '--use-mock-keychain',
    '--password-store=basic',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${CHROME_PROFILE}`,
    '--window-size=1440,900',
    '--force-device-scale-factor=2',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let errBuf = '';
  proc.stderr.on('data', (c) => (errBuf += c.toString()));
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const iv = setInterval(async () => {
      if (errBuf.includes('DevTools listening on')) {
        try {
          const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
          const page = list.find((x) => x.type === 'page' && x.webSocketDebuggerUrl);
          if (page) { clearInterval(iv); resolve({ proc, wsUrl: page.webSocketDebuggerUrl }); }
        } catch {}
      }
      if (Date.now() - t0 > 18000) { clearInterval(iv); proc.kill('SIGKILL'); reject(new Error(errBuf)); }
    }, 100);
  });
}

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 1; this.p = new Map();
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data.toString());
      if (m.id && this.p.has(m.id)) {
        const { resolve, reject } = this.p.get(m.id);
        this.p.delete(m.id);
        if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => { this.p.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  close() { this.ws.close(); }
}

async function captureClip(cdp, selector, outName) {
  const r = await cdp.send('Runtime.evaluate', {
    expression: `(() => { const el = document.querySelector('${selector}'); const b = el.getBoundingClientRect(); return JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height }); })()`,
    returnByValue: true
  });
  const clip = JSON.parse(r.result.value);
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 2 } });
  const fp = path.join(CAP_DIR, outName);
  fs.writeFileSync(fp, Buffer.from(shot.data, 'base64'));
  console.log(`  ✓ captures/${outName} (${Math.round(clip.width * 2)}x${Math.round(clip.height * 2)})`);
}

async function main() {
  const { srv, port } = await startServer();
  const debugPort = await getFreePort();
  let proc = null, cdp = null;
  try {
    const res = await launchChrome(debugPort);
    proc = res.proc;
    cdp = await new Promise((resolve, reject) => {
      const ws = new WebSocket(res.wsUrl);
      ws.addEventListener('open', () => resolve(new CDP(ws)));
      ws.addEventListener('error', reject);
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/demo/index.html` });
    await new Promise((r) => setTimeout(r, 900));

    // Ensure consistent header title before capturing multiapp
    await cdp.send('Runtime.evaluate', { expression: "document.getElementById('drawer-title').textContent = '全平台消息';" });
    await new Promise((r) => setTimeout(r, 120));

    // 1. Capture full app & All-Apps drawer (2x Retina!)
    await captureClip(cdp, '.app-shell', 'cap_full_multiapp.png');
    await captureClip(cdp, '#message-drawer', 'cap_drawer_multiapp.png');

    // 2. Capture Upload Drawer open!
    await cdp.send('Runtime.evaluate', { expression: "document.getElementById('btn-open-upload').click();" });
    await new Promise((r) => setTimeout(r, 200));
    await captureClip(cdp, '#upload-panel', 'cap_upload_panel.png');
    await cdp.send('Runtime.evaluate', { expression: "document.getElementById('btn-close-upload').click();" });

    // 3. Switch to Bilibili & capture drawer
    await cdp.send('Runtime.evaluate', { expression: "document.querySelector('[data-scene=\"bilibili\"]').click();" });
    await new Promise((r) => setTimeout(r, 250));
    await captureClip(cdp, '#message-drawer', 'cap_drawer_bilibili.png');

    // 4. Switch to WeChat & capture drawer (both unread and clean 0-unread for Finale!)
    await cdp.send('Runtime.evaluate', { expression: "document.querySelector('[data-scene=\"wechat\"]').click();" });
    await new Promise((r) => setTimeout(r, 250));
    await captureClip(cdp, '#message-drawer', 'cap_drawer_wechat.png');
    await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        document.querySelectorAll('.chat-row').forEach(r => r.click());
        document.querySelectorAll('.red-badge, [data-rdh-badge]').forEach(b => b.remove());
        const pill = document.getElementById('scroll-radar-pill');
        if (pill) pill.textContent = '已全部清零 ✓';
      })()`
    });
    await new Promise((r) => setTimeout(r, 180));
    await captureClip(cdp, '#message-drawer', 'cap_drawer_wechat_clean.png');

    // 5. Switch back to MultiApp & wipe EVERY badge cleanly to capture literal 0-unread state!
    await cdp.send('Runtime.evaluate', { expression: "document.querySelector('[data-scene=\"multiapp\"]').click();" });
    await new Promise((r) => setTimeout(r, 250));
    await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        document.getElementById('drawer-title').textContent = '全平台消息';
        document.querySelectorAll('.chat-row').forEach(r => r.click());
        document.querySelectorAll('.red-badge, [data-rdh-badge]').forEach(b => b.remove());
        const num = document.getElementById('hud-unread-num');
        if (num) { num.textContent = '0'; num.classList.add('zero'); }
        const pill = document.getElementById('scroll-radar-pill');
        if (pill) pill.textContent = '已全部清零 ✓';
      })()`
    });
    await new Promise((r) => setTimeout(r, 180));
    await captureClip(cdp, '#message-drawer', 'cap_drawer_clean.png');

    console.log('✅ Captured all 2x Retina real product UI textures!');
  } finally {
    if (cdp) cdp.close();
    if (proc) proc.kill('SIGKILL');
    srv.close();
    fs.rmSync(CHROME_PROFILE, { recursive: true, force: true });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
