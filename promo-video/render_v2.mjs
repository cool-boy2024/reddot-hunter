#!/usr/bin/env node
/**
 * RedDot Hunter v2 — 1080p 60fps Cinema Renderer (Headless Chrome CDP -> FFmpeg H.264/AAC)
 * Supports:
 *   node render_v2.mjs --preview  -> Cover + 8 scene inspection keyframes
 *   node render_v2.mjs            -> Full 60fps MP4 (both BGM master & optional no-BGM cut)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKDIR = __dirname;
const ROOTDIR = path.resolve(WORKDIR, '..');
const CHROME_BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const OUTPUT_MP4 = path.join(WORKDIR, 'RedDot-Hunter-Bilibili-Flagship-1080p60.mp4');
const COVER_PNG = path.join(WORKDIR, 'cover-16x9.png');
const AUDIO_PATH = path.join(WORKDIR, 'audio', 'master_audio.m4a');
const CHROME_PROFILE = path.join(WORKDIR, '.chrome-v2-profile');

const FPS = 60;
const MODE_PREVIEW = process.argv.includes('--preview');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let fp = null;
      if (urlPath === '/' || urlPath === '/stage_v2.html') fp = path.join(WORKDIR, 'stage_v2.html');
      else if (urlPath === '/data/scenes.json') fp = path.join(WORKDIR, 'scenes.json');
      else if (urlPath.startsWith('/captures/')) fp = path.join(WORKDIR, urlPath);
      else if (urlPath.startsWith('/core/')) fp = path.join(ROOTDIR, urlPath);

      if (!fp || !fs.existsSync(fp)) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(fp).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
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
    '--window-size=1920,1080',
    '--force-device-scale-factor=1',
    '--hide-scrollbars',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let errBuf = '';
  proc.stderr.on('data', (c) => (errBuf += c.toString()));
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const iv = setInterval(async () => {
      if (proc.exitCode !== null) { clearInterval(iv); reject(new Error(errBuf)); return; }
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
      if (m.method === 'Runtime.exceptionThrown') console.error('[stage error]', JSON.stringify(m.params));
      else if (m.id && this.p.has(m.id)) {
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

async function main() {
  const tStart = Date.now();
  const scenesJson = JSON.parse(fs.readFileSync(path.join(WORKDIR, 'scenes.json'), 'utf8'));
  const totalSec = scenesJson.totalDurationSec;
  const totalFrames = Math.ceil(totalSec * FPS);

  console.log(`[render-v2] Mode=${MODE_PREVIEW ? 'PREVIEW' : 'FULL-1080P60'} | Duration=${totalSec.toFixed(2)}s | Frames=${totalFrames}`);
  const { server, port } = await startServer();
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
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/stage_v2.html` });

    let ready = false;
    for (let i = 0; i < 160; i++) {
      const r = await cdp.send('Runtime.evaluate', {
        expression: 'JSON.stringify({ ready: !!window.__READY__, err: window.__INIT_ERROR__ || null })',
        returnByValue: true
      });
      const st = JSON.parse(r.result.value);
      if (st.err) throw new Error(st.err);
      if (st.ready) { ready = true; break; }
      await new Promise((res2) => setTimeout(res2, 80));
    }
    if (!ready) throw new Error('Stage v2 timed out waiting for __READY__');

    // Render crisp 16:9 Cover
    const coverRes = await cdp.send('Runtime.evaluate', { expression: 'window.renderCoverPng()', returnByValue: true });
    fs.writeFileSync(COVER_PNG, Buffer.from(coverRes.result.value, 'base64'));
    console.log(`✅ Saved 16:9 Bilibili cover: ${COVER_PNG}`);

    if (MODE_PREVIEW) {
      const pdir = path.join(WORKDIR, 'preview_frames');
      fs.mkdirSync(pdir, { recursive: true });
      const scs = scenesJson.scenes;
      const samples = [
        ['01_hook_chaos.png', scs[0].startSec + scs[0].durationSec * 0.42],
        ['02_hook_smash.png', scs[0].startSec + scs[0].slamOffsetSec + 0.35],
        ['03_hunt_action.png', scs[1].startSec + scs[1].durationSec * 0.40],
        ['04_hunt_wipe.png', scs[1].startSec + scs[1].slamOffsetSec + 0.48],
        ['05_roster_flip.png', scs[2].startSec + scs[2].durationSec * 0.52],
        ['06_custom_gif_paper.png', scs[3].startSec + scs[3].durationSec * 0.56],
        ['07_cross_platform.png', scs[4].startSec + scs[4].durationSec * 0.52],
        ['08_finale_group.png', scs[5].startSec + scs[5].durationSec * 0.72]
      ];
      for (const [name, sec] of samples) {
        await cdp.send('Runtime.evaluate', { expression: `window.seekToTime(${sec.toFixed(4)})` });
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(pdir, name), Buffer.from(shot.data, 'base64'));
        console.log(`  ✓ preview_frames/${name} @ ${sec.toFixed(2)}s`);
      }
      return;
    }

    const ff = spawn('ffmpeg', [
      '-y', '-loglevel', 'warning',
      '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0',
      '-i', AUDIO_PATH,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
      '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-r', String(FPS),
      '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
      '-movflags', '+faststart', '-shortest',
      OUTPUT_MP4
    ], { stdio: ['pipe', 'inherit', 'inherit'] });

    const ffDone = new Promise((resolve, reject) => {
      ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}`))));
    });

    for (let f = 0; f < totalFrames; f++) {
      const sec = f / FPS;
      const fr = await cdp.send('Runtime.evaluate', { expression: `window.__captureFrameJpeg(${sec.toFixed(5)})`, returnByValue: true });
      const buf = Buffer.from(fr.result.value, 'base64');
      if (!ff.stdin.write(buf)) await new Promise((res2) => ff.stdin.once('drain', res2));
      if (f % 300 === 0 || f === totalFrames - 1) {
        console.log(`[render-v2] ${f + 1}/${totalFrames} (${(((f + 1) / totalFrames) * 100).toFixed(1)}%)`);
      }
    }

    ff.stdin.end();
    await ffDone;
    const mb = (fs.statSync(OUTPUT_MP4).size / (1024 * 1024)).toFixed(2);
    console.log(`✅ Rendered ${OUTPUT_MP4} (${mb} MB) in ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
  } finally {
    if (cdp) cdp.close();
    if (proc) proc.kill('SIGKILL');
    server.close();
    fs.rmSync(CHROME_PROFILE, { recursive: true, force: true });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
