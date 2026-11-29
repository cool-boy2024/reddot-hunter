#!/usr/bin/env node
/**
 * RedDot Hunter — 1080p 60fps Deterministic Headless Chrome CDP -> FFmpeg Renderer
 * Supports:
 *   node render_video.mjs --preview   (renders crisp 16:9 Bilibili cover + 8 keyframe inspection PNGs in ~3s)
 *   node render_video.mjs             (renders full 60fps 1080p MP4 muxed with -16 LUFS mastered audio)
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

const OUTPUT_MP4 = path.join(WORKDIR, 'RedDot-Hunter-Bilibili-Promo-1080p60.mp4');
const COVER_PNG = path.join(WORKDIR, 'cover-16x9.png');
const AUDIO_PATH = path.join(WORKDIR, 'audio', 'master_audio.m4a');
const CHROME_PROFILE = path.join(WORKDIR, '.chrome-render-profile');

const FPS = 60;
const MODE_PREVIEW = process.argv.includes('--preview');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png'
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let filePath = null;
      if (urlPath === '/' || urlPath === '/stage.html') {
        filePath = path.join(WORKDIR, 'stage.html');
      } else if (urlPath === '/data/scenes.json') {
        filePath = path.join(WORKDIR, 'scenes.json');
      } else if (urlPath.startsWith('/core/')) {
        filePath = path.join(ROOTDIR, urlPath);
      }

      if (!filePath || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function getFreePort() {
  return new Promise((resolve) => {
    const srv = http.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
  });
}

function launchChrome(debugPort) {
  fs.rmSync(CHROME_PROFILE, { recursive: true, force: true });
  fs.mkdirSync(CHROME_PROFILE, { recursive: true });
  const proc = spawn(
    CHROME_BIN,
    [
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
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let stderrBuf = '';
  proc.stderr.on('data', (c) => (stderrBuf += c.toString()));

  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const timer = setInterval(async () => {
      if (proc.exitCode !== null) {
        clearInterval(timer);
        reject(new Error(`Chrome exited (${proc.exitCode}): ${stderrBuf}`));
        return;
      }
      if (stderrBuf.includes('DevTools listening on')) {
        try {
          const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
          const page = list.find((x) => x.type === 'page' && x.webSocketDebuggerUrl);
          if (page) {
            clearInterval(timer);
            resolve({ proc, wsUrl: page.webSocketDebuggerUrl });
          }
        } catch {}
      }
      if (Date.now() - t0 > 18000) {
        clearInterval(timer);
        proc.kill('SIGKILL');
        reject(new Error(`Timed out waiting for Chrome DevTools: ${stderrBuf}`));
      }
    }, 100);
  });
}

class CDPClient {
  constructor(ws) {
    this.ws = ws;
    this.id = 1;
    this.pending = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
      if (msg.method === 'Runtime.exceptionThrown') {
        console.error('[stage error]', JSON.stringify(msg.params));
      } else if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

async function connectCDP(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    ws.addEventListener('open', () => resolve(new CDPClient(ws)));
    ws.addEventListener('error', reject);
  });
}

async function main() {
  const tStart = Date.now();
  const scenesJson = JSON.parse(fs.readFileSync(path.join(WORKDIR, 'scenes.json'), 'utf8'));
  const totalSec = scenesJson.totalDurationSec;
  const totalFrames = Math.ceil(totalSec * FPS);

  console.log(`[render] Mode=${MODE_PREVIEW ? 'PREVIEW' : 'FULL-1080P60'} | Duration=${totalSec.toFixed(2)}s | Frames=${totalFrames}`);

  const { server, port: httpPort } = await startStaticServer();
  const debugPort = await getFreePort();
  let chromeProc = null;
  let cdp = null;

  try {
    const launched = await launchChrome(debugPort);
    chromeProc = launched.proc;
    cdp = await connectCDP(launched.wsUrl);

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/stage.html` });

    let ready = false;
    for (let i = 0; i < 150; i++) {
      const r = await cdp.send('Runtime.evaluate', {
        expression: 'JSON.stringify({ ready: !!window.__READY__, err: window.__INIT_ERROR__ || null })',
        returnByValue: true
      });
      const st = JSON.parse(r.result.value);
      if (st.err) throw new Error(st.err);
      if (st.ready) { ready = true; break; }
      await new Promise((res) => setTimeout(res, 80));
    }
    if (!ready) throw new Error('Stage did not become ready');

    // Render 16:9 Bilibili Cover PNG
    const coverRes = await cdp.send('Runtime.evaluate', { expression: 'window.renderCoverPng()', returnByValue: true });
    fs.writeFileSync(COVER_PNG, Buffer.from(coverRes.result.value, 'base64'));
    console.log(`✅ Saved Bilibili 16:9 cover: ${COVER_PNG}`);

    if (MODE_PREVIEW) {
      const pdir = path.join(WORKDIR, 'preview_frames');
      fs.mkdirSync(pdir, { recursive: true });
      const scs = scenesJson.scenes;
      const samples = [
        ['01_hook_before.png', scs[0].startSec + scs[0].durationSec * 0.35],
        ['02_hook_smash.png', scs[0].startSec + scs[0].durationSec * 0.72],
        ['03_hunt_action.png', scs[1].startSec + scs[1].durationSec * 0.35],
        ['04_hunt_scroll_up.png', scs[1].startSec + scs[1].durationSec * 0.56],
        ['05_roster_voice.png', scs[2].startSec + scs[2].durationSec * 0.45],
        ['06_custom_gif.png', scs[3].startSec + scs[3].durationSec * 0.55],
        ['07_cross_platform.png', scs[4].startSec + scs[4].durationSec * 0.55],
        ['08_finale_hold.png', scs[5].startSec + scs[5].durationSec * 0.75]
      ];
      for (const [name, sec] of samples) {
        await cdp.send('Runtime.evaluate', { expression: `window.seekToTime(${sec.toFixed(4)})` });
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(pdir, name), Buffer.from(shot.data, 'base64'));
        console.log(`  ✓ preview_frames/${name} @ ${sec.toFixed(2)}s`);
      }
      return;
    }

    // Full 60fps deterministic pipe straight to FFmpeg H.264 High Profile + AAC master!
    const ffArgs = [
      '-y',
      '-loglevel', 'warning',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', 'pipe:0',
      '-i', AUDIO_PATH,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '17',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-movflags', '+faststart',
      '-shortest',
      OUTPUT_MP4
    ];

    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffDone = new Promise((resolve, reject) => {
      ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with code ${code}`))));
    });

    for (let f = 0; f < totalFrames; f++) {
      const sec = f / FPS;
      const frameRes = await cdp.send('Runtime.evaluate', {
        expression: `window.__captureFrameJpeg(${sec.toFixed(5)})`,
        returnByValue: true
      });
      const buf = Buffer.from(frameRes.result.value, 'base64');
      if (!ff.stdin.write(buf)) {
        await new Promise((res) => ff.stdin.once('drain', res));
      }
      if (f % 300 === 0 || f === totalFrames - 1) {
        console.log(`[render] ${f + 1}/${totalFrames} (${(((f + 1) / totalFrames) * 100).toFixed(1)}%)`);
      }
    }

    ff.stdin.end();
    await ffDone;
    const mb = (fs.statSync(OUTPUT_MP4).size / (1024 * 1024)).toFixed(2);
    console.log(`✅ Rendered ${OUTPUT_MP4} (${mb} MB) in ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
  } finally {
    if (cdp) cdp.close();
    if (chromeProc) chromeProc.kill('SIGKILL');
    server.close();
    fs.rmSync(CHROME_PROFILE, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
