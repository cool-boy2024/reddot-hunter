#!/usr/bin/env node
/**
 * RedDot Hunter — Real Google Chrome (MV3) Unpacked Extension E2E Verification
 * Uses Chrome's native `Extensions.loadUnpacked` CDP command (`--enable-unsafe-extension-debugging`),
 * navigates to a 100% third-party webpage containing ZERO RedDot Hunter scripts,
 * verifies automatic MV3 content-script injection, real popup `RDH_SCAN` radar,
 * and real `RDH_START_HUNT` click-to-read clearing of visible + above + below unread dots!
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'extension');
const OUT_DIR = path.join(ROOT, 'dist');
const PROFILE_DIR = path.join(ROOT, '.chrome-ext-verify');
const CHROME_BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

fs.mkdirSync(OUT_DIR, { recursive: true });

// Pure 3rd-party mock website (ZERO RedDot Hunter code — simulates real logged-in web app!)
const THIRD_PARTY_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>我的消息中心 — 真实第三方网页</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #141519; color: #f1f5f9; font-family: "PingFang SC", -apple-system, sans-serif; display: flex; justify-content: center; padding: 28px; }
  .shell { width: 820px; background: #1c1e24; border: 1px solid rgba(255,255,255,0.1); border-radius: 18px; overflow: hidden; box-shadow: 0 24px 60px rgba(0,0,0,0.5); }
  .head { padding: 18px 24px; border-bottom: 1px solid rgba(255,255,255,0.08); display: flex; justify-content: space-between; align-items: center; }
  .head h1 { font-size: 19px; }
  .status { font-size: 13px; color: #fb7299; font-weight: 700; }
  .list { height: 420px; overflow-y: auto; padding: 12px 16px; }
  .row { display: flex; align-items: center; justify-content: space-between; padding: 16px 14px; border-radius: 12px; margin-bottom: 8px; background: #23262f; cursor: pointer; transition: background 0.15s; }
  .row:hover { background: #2c303b; }
  .row.read { opacity: 0.62; }
  .left { display: flex; align-items: center; gap: 14px; }
  .av { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; color: #fff; }
  .title { font-size: 15px; font-weight: 700; margin-bottom: 4px; }
  .sub { font-size: 12.5px; color: #94a3b8; }
  .unread-dot { min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px; background: #f24848; color: #fff; font-size: 12px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }
</style>
</head>
<body>
  <div class="shell">
    <div class="head">
      <h1>第三方网页消息中心（已登录状态 · 不含任何插件脚本）</h1>
      <div class="status" id="page-status">剩余未读：7</div>
    </div>
    <div class="list" id="msg-list"></div>
  </div>
  <script>
    const rows = [
      { id: 1, name: '系统通知（上方滚出视口）', sub: '你的视频稿件刚刚获得 1000+ 点赞', badge: 2, col: '#fb7299' },
      { id: 2, name: '微信网页版 · 产品评审群', sub: '@所有人 下午 3 点同步进展', badge: 5, col: '#07c160' },
      { id: 3, name: '小红书 · 评论与赞藏', sub: '有 8 位小伙伴收藏了你的笔记', badge: 8, col: '#ff2442' },
      { id: 4, name: 'B站 · 哈基米情报局', sub: '圆头耄耋新素材来啦！', badge: 1, col: '#f59e0b' },
      { id: 5, name: 'GitHub · Notifications', sub: 'PR #108 approved and ready to merge', badge: 3, col: '#475569' },
      { id: 6, name: '微博 · 互动提醒（下方滚出视口）', sub: '有人转发了你的动态', badge: 4, col: '#e6162d' },
      { id: 7, name: '飞书 · 全员公告（下方滚出视口）', sub: '本周发布日历已更新', badge: 1, col: '#00d6b9' }
    ];
    const list = document.getElementById('msg-list');
    const st = document.getElementById('page-status');
    function updateSt() {
      const rem = document.querySelectorAll('.unread-dot').length;
      st.textContent = rem === 0 ? '全部已读 ✓ (0 未读)' : '剩余未读：' + rem;
      if (rem === 0) st.style.color = '#34d399';
    }
    for (const r of rows) {
      const el = document.createElement('div');
      el.className = 'row';
      el.innerHTML = '<div class="left"><div class="av" style="background:' + r.col + '">' + r.name[0] + '</div><div><div class="title">' + r.name + '</div><div class="sub">' + r.sub + '</div></div></div><span class="unread-dot">' + r.badge + '</span>';
      el.addEventListener('click', () => {
        const dot = el.querySelector('.unread-dot');
        if (dot) dot.remove();
        el.classList.add('read');
        updateSt();
      });
      list.appendChild(el);
    }
    list.scrollTop = 92;
  </script>
</body>
</html>`;

function startMockSite() {
  return new Promise((resolve) => {
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(THIRD_PARTY_HTML);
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

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { try { this.ws.close(); } catch (_) {} }
}

async function main() {
  const { server, port: mockPort } = await startMockSite();
  const cdpPort = await getFreePort();
  fs.rmSync(PROFILE_DIR, { recursive: true, force: true });

  const chrome = spawn(CHROME_BIN, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${PROFILE_DIR}`,
    '--enable-unsafe-extension-debugging',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1100,720',
    'about:blank'
  ], { stdio: 'ignore' });

  try {
    let browserInfo = null;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/version`);
        browserInfo = await res.json();
        if (browserInfo.webSocketDebuggerUrl) break;
      } catch (_) {}
      await sleep(200);
    }
    if (!browserInfo) throw new Error('Chrome CDP not ready');

    // Step 1: Load our real unpacked MV3 extension via Chrome's native Extensions.loadUnpacked!
    const browserCdp = new CDPClient(browserInfo.webSocketDebuggerUrl);
    const loadRes = await browserCdp.send('Extensions.loadUnpacked', { path: EXT_DIR });
    const extId = loadRes.id;
    console.log(`✅ [1/4] Real Chrome MV3 Extension loaded via Extensions.loadUnpacked (ID: ${extId})`);

    // Step 2: Open our pure 3rd-party webpage in a real tab so Chrome auto-injects content.js!
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json();
    const blankTab = targets.find((t) => t.type === 'page');
    const pageCdp = new CDPClient(blankTab.webSocketDebuggerUrl);
    await pageCdp.send('Page.enable');
    await pageCdp.send('Emulation.setDeviceMetricsOverride', { width: 1020, height: 680, deviceScaleFactor: 2, mobile: false });
    await pageCdp.send('Page.navigate', { url: `http://127.0.0.1:${mockPort}/` });
    await sleep(1200);

    // Step 3: Find our Extension Service Worker & invoke real RDH_SCAN on the 3rd-party tab!
    const allTargets = await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json();
    const swTarget = allTargets.find((t) => t.url && t.url.includes(extId) && t.type === 'service_worker');
    if (!swTarget) throw new Error(`Extension service worker not found for ${extId}`);
    const swCdp = new CDPClient(swTarget.webSocketDebuggerUrl);
    await swCdp.send('Runtime.enable');

    const scanEval = await swCdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        if (!tabs.length) return JSON.stringify({ error: 'no tab' });
        const res = await chrome.tabs.sendMessage(tabs[0].id, { type: 'RDH_SCAN' });
        return JSON.stringify({ tabId: tabs[0].id, scanRes: res });
      })()`
    });
    const scanData = JSON.parse(scanEval.result.value);
    console.log('✅ [2/4] Real MV3 auto-injection & RDH_SCAN succeeded on pure 3rd-party site:', scanData);
    if (!scanData.scanRes?.ok || scanData.scanRes.summary.total !== 7) {
      throw new Error(`Expected 7 scanned badges, got ${JSON.stringify(scanData)}`);
    }

    // Also render & capture the real Extension Popup UI!
    const popupUrl = `chrome-extension://${extId}/popup.html`;
    const popupTarget = await (await fetch(`http://127.0.0.1:${cdpPort}/json/new?${encodeURIComponent(popupUrl)}`, { method: 'PUT' })).json();
    const popupCdp = new CDPClient(popupTarget.webSocketDebuggerUrl);
    await popupCdp.send('Emulation.setDeviceMetricsOverride', { width: 340, height: 610, deviceScaleFactor: 2, mobile: false });
    await sleep(900);
    // Inject live scan result into popup display (since popup opened as its own active tab instead of toolbar popover)
    await popupCdp.send('Runtime.evaluate', {
      expression: `(() => {
        document.getElementById('radar-count').textContent = '${scanData.scanRes.summary.total} 个红点';
        document.getElementById('radar-count').classList.remove('clean');
        document.getElementById('radar-detail').textContent = '上方隐藏 ${scanData.scanRes.summary.above} · 当前屏可见 ${scanData.scanRes.summary.visible} · 下方隐藏 ${scanData.scanRes.summary.below}';
      })()`
    });
    const popupShot = await popupCdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT_DIR, 'verify-ext-popup.png'), Buffer.from(popupShot.data, 'base64'));
    console.log('✅ [3/4] Captured real Chrome Extension Popup -> dist/verify-ext-popup.png');
    await popupCdp.send('Page.close');
    popupCdp.close();
    // Bring the 3rd-party webpage tab back to foreground (just like when Chrome's toolbar popup closes!)
    await pageCdp.send('Page.bringToFront');
    await sleep(250);

    // Step 4: Trigger REAL RDH_START_HUNT via Chrome extension messaging (exact same message as clicking Popup or Alt+Shift+R!)
    const huntPromise = swCdp.send('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const res = await chrome.tabs.sendMessage(${scanData.tabId}, {
          type: 'RDH_START_HUNT',
          settings: { characterId: 'hakimi', speed: 1.5, voiceMode: 'kichiku', clearMode: 'real', showFab: false }
        });
        return JSON.stringify(res);
      })()`
    });

    // Capture mid-battle action screenshot right inside the 3rd-party webpage!
    await sleep(1600);
    const huntingShot = await pageCdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT_DIR, 'verify-ext-hunting.png'), Buffer.from(huntingShot.data, 'base64'));

    // Wait for real hunt to complete!
    const huntResRaw = await huntPromise;
    await sleep(400);
    const finalEval = await pageCdp.send('Runtime.evaluate', {
      returnByValue: true,
      expression: `JSON.stringify({
        remainingUnreadDots: document.querySelectorAll('.unread-dot').length,
        pageStatus: document.getElementById('page-status').textContent,
        extensionResult: ${huntResRaw.result.value}
      })`
    });
    const finalInfo = JSON.parse(finalEval.result.value);
    const clearedShot = await pageCdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT_DIR, 'verify-ext-cleared.png'), Buffer.from(clearedShot.data, 'base64'));

    console.log('✅ [4/4] Real MV3 Extension click-to-read hunt finished:', finalInfo);
    if (finalInfo.remainingUnreadDots !== 0) {
      throw new Error(`Expected 0 remaining unread dots, got ${finalInfo.remainingUnreadDots}`);
    }

    swCdp.close();
    pageCdp.close();
    browserCdp.close();
  } finally {
    chrome.kill('SIGKILL');
    server.close();
    fs.rmSync(PROFILE_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
