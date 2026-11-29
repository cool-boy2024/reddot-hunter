/**
 * RedDot Hunter — Cross-Platform Electron Desktop Overlay Main Process
 * Features:
 *  - Multi-round autonomous bi-directional scroll hunting until 0 unread red dots remain
 *  - Native PNG/GIF custom character upload & custom kichiku audio import (persisted in userData)
 *  - Built-in kichiku voice packs + procedural SFX
 *  - Global hotkey (Cmd/Ctrl+Shift+K) + instant ESC kill-switch
 */
const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, globalShortcut, desktopCapturer, ipcMain, screen, Menu, Tray, nativeImage, dialog } = require('electron');
const { detectRedDotsFromBitmap, signatureDistance } = require('./vision');
const { clickAt, scrollAt } = require('./os-input');

let overlayWin = null;
let tray = null;
let dryRun = false;
let isHunting = false;
let huntCancelled = false;
let pendingBatchResolve = null;

let config = {
  currentCharacter: 'hakimi',
  voiceMode: 'kichiku',
  customCharacters: [],
  customVoices: {}
};

function configPath() {
  return path.join(app.getPath('userData'), 'reddot-hunter-config.json');
}

function loadConfig() {
  try {
    if (fs.existsSync(configPath())) {
      const parsed = JSON.parse(fs.readFileSync(configPath(), 'utf8'));
      config = { ...config, ...parsed };
    }
  } catch (_) {}
}

function saveConfig() {
  try {
    fs.writeFileSync(configPath(), JSON.stringify(config), 'utf8');
  } catch (_) {}
}

function syncConfigToOverlay() {
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.send('rdh:sync-config', config);
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function dotBucket(d) {
  return `${Math.round(d.x / 16)}_${Math.round(d.y / 16)}`;
}

function createOverlayWindow() {
  const { width, height } = screen.getPrimaryDisplay().bounds;
  overlayWin = new BrowserWindow({
    x: 0,
    y: 0,
    width,
    height,
    transparent: true,
    frame: false,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  overlayWin.setIgnoreMouseEvents(true, { forward: true });
  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWin.loadFile(path.join(__dirname, 'overlay.html'));
  overlayWin.webContents.once('did-finish-load', () => syncConfigToOverlay());
}

async function scanPrimaryScreen(anchorX = null) {
  const display = screen.getPrimaryDisplay();
  const { width, height } = display.bounds;
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width, height }
  });
  if (!sources.length) return { dots: [], stripSignature: null };

  const img = sources[0].thumbnail;
  const size = img.getSize();
  const bitmap = img.toBitmap();
  return detectRedDotsFromBitmap(bitmap, size.width, size.height, {
    scaleX: width / Math.max(1, size.width),
    scaleY: height / Math.max(1, size.height),
    isBGRA: true,
    anchorX,
    includeSignature: true
  });
}

function runOverlayBatch(payload) {
  return new Promise((resolve) => {
    pendingBatchResolve = resolve;
    overlayWin.webContents.send('rdh:hunt-batch', payload);
  });
}

function finishOverlayHunt(totalCleared) {
  return new Promise((resolve) => {
    pendingBatchResolve = resolve;
    overlayWin.webContents.send('rdh:finish-hunt', { totalCleared });
  });
}

async function triggerDryRun() {
  if (isHunting || !overlayWin) return;
  dryRun = true;
  isHunting = true;
  huntCancelled = false;
  const { width } = screen.getPrimaryDisplay().bounds;
  const dots = Array.from({ length: 6 }, (_, i) => ({
    x: width * 0.28,
    y: 200 + i * 72,
    clickX: width * 0.22,
    clickY: 200 + i * 72
  }));
  await runOverlayBatch({
    dots,
    characterId: config.currentCharacter,
    startCombo: 0,
    phaseLabel: '无接触动画演示',
    speech: '',
    finish: true
  });
  isHunting = false;
}

/**
 * Multi-Round Autonomous Bi-Directional Scroll Hunt Until Zero!
 */
async function triggerMultiRoundHunt() {
  if (isHunting || !overlayWin) return;
  dryRun = false;
  isHunting = true;
  huntCancelled = false;

  const { width, height } = screen.getPrimaryDisplay().bounds;
  let totalCleared = 0;
  let anchorX = width * 0.22;
  let anchorY = height * 0.48;
  const attemptedAtCurrentView = new Set();

  // Wave 0: Current visible screen
  const firstScan = await scanPrimaryScreen(null);
  if (huntCancelled) { isHunting = false; return; }

  if (firstScan.dots.length > 0) {
    const xs = firstScan.dots.map((d) => d.clickX).sort((a, b) => a - b);
    const ys = firstScan.dots.map((d) => d.clickY).sort((a, b) => a - b);
    anchorX = xs[Math.floor(xs.length / 2)];
    anchorY = Math.max(160, Math.min(height - 160, ys[Math.floor(ys.length / 2)]));

    totalCleared = await runOverlayBatch({
      dots: firstScan.dots,
      characterId: config.currentCharacter,
      startCombo: totalCleared,
      phaseLabel: '当前屏清点',
      speech: '',
      finish: false
    });
    firstScan.dots.forEach((d) => attemptedAtCurrentView.add(dotBucket(d)));
    await sleep(380);
  }

  let lastSig = firstScan.stripSignature;

  // Phase 1: Scroll UP until top reached / 0 new dots
  let emptyUp = 0;
  for (let upRound = 1; upRound <= 8; upRound++) {
    if (huntCancelled) break;
    overlayWin.webContents.send('rdh:announce', {
      title: `向上滚轮追击未读 · 第 ${upRound} 轮`,
      subtext: `已清 ${totalCleared} 个`,
      speech: upRound === 1 ? '上面还有未读？冲！' : ''
    });
    scrollAt(anchorX, anchorY, 360);
    await sleep(420);
    if (huntCancelled) break;

    const scan = await scanPrimaryScreen(anchorX);
    const moved = signatureDistance(lastSig, scan.stripSignature) > 0.018;
    if (moved) attemptedAtCurrentView.clear();
    lastSig = scan.stripSignature;

    const freshDots = scan.dots.filter((d) => !attemptedAtCurrentView.has(dotBucket(d)));
    if (freshDots.length > 0) {
      emptyUp = 0;
      totalCleared = await runOverlayBatch({
        dots: freshDots,
        characterId: config.currentCharacter,
        startCombo: totalCleared,
        phaseLabel: `向上追击第 ${upRound} 轮`,
        speech: '',
        finish: false
      });
      freshDots.forEach((d) => attemptedAtCurrentView.add(dotBucket(d)));
      await sleep(340);
    } else {
      emptyUp++;
      if (!moved || emptyUp >= 2) break;
    }
  }

  // Phase 2: Scroll DOWN until bottom reached & 0 new dots remain
  let emptyDown = 0;
  for (let downRound = 1; downRound <= 18; downRound++) {
    if (huntCancelled) break;
    overlayWin.webContents.send('rdh:announce', {
      title: `向下滚轮扫荡 · 第 ${downRound} 轮`,
      subtext: `已清 ${totalCleared} 个`,
      speech: downRound === 1 ? '往下继续扫荡红点！' : ''
    });
    scrollAt(anchorX, anchorY, -380);
    await sleep(420);
    if (huntCancelled) break;

    const scan = await scanPrimaryScreen(anchorX);
    const moved = signatureDistance(lastSig, scan.stripSignature) > 0.018;
    if (moved) attemptedAtCurrentView.clear();
    lastSig = scan.stripSignature;

    const freshDots = scan.dots.filter((d) => !attemptedAtCurrentView.has(dotBucket(d)));
    if (freshDots.length > 0) {
      emptyDown = 0;
      totalCleared = await runOverlayBatch({
        dots: freshDots,
        characterId: config.currentCharacter,
        startCombo: totalCleared,
        phaseLabel: `向下扫荡第 ${downRound} 轮`,
        speech: '',
        finish: false
      });
      freshDots.forEach((d) => attemptedAtCurrentView.add(dotBucket(d)));
      await sleep(340);
    } else {
      emptyDown++;
      if (!moved && emptyDown >= 2) break;
    }
  }

  if (!huntCancelled) {
    await finishOverlayHunt(totalCleared);
  }
  isHunting = false;
}

function abortActiveHunt() {
  huntCancelled = true;
  isHunting = false;
  if (pendingBatchResolve) {
    const fn = pendingBatchResolve;
    pendingBatchResolve = null;
    fn(0);
  }
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.send('rdh:abort');
  }
}

async function promptUploadCharacter() {
  const res = await dialog.showOpenDialog({
    title: '选择自定义角色图片或动图 GIF',
    properties: ['openFile'],
    filters: [{ name: 'Images & GIF', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }]
  });
  if (res.canceled || !res.filePaths.length) return;
  const filePath = res.filePaths[0];
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const mime = ext === 'gif' ? 'image/gif' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
  const dataUrl = `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
  const name = path.basename(filePath, path.extname(filePath)).slice(0, 10) || '自定义角色';
  const spec = {
    id: `custom_${Date.now()}`,
    name,
    badge: '自定义',
    dataUrl,
    attackStyle: 'hiss',
    callout: '红点受死!'
  };
  config.customCharacters.push(spec);
  config.currentCharacter = spec.id;
  saveConfig();
  syncConfigToOverlay();
  refreshTrayMenu();
}

async function promptUploadVoice() {
  const res = await dialog.showOpenDialog({
    title: '为当前角色导入自定义鬼畜配音 (.mp3 / .wav / .m4a)',
    properties: ['openFile'],
    filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'm4a', 'ogg'] }]
  });
  if (res.canceled || !res.filePaths.length) return;
  const filePath = res.filePaths[0];
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const mime = ext === 'wav' ? 'audio/wav' : ext === 'ogg' ? 'audio/ogg' : ext === 'm4a' ? 'audio/mp4' : 'audio/mpeg';
  const dataUrl = `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
  config.customVoices[config.currentCharacter] = config.customVoices[config.currentCharacter] || {};
  config.customVoices[config.currentCharacter].attack = dataUrl;
  config.voiceMode = 'kichiku';
  saveConfig();
  syncConfigToOverlay();
  refreshTrayMenu();
  overlayWin && overlayWin.webContents.send('rdh:preview-voice', { charId: config.currentCharacter, slot: 'attack' });
}

function refreshTrayMenu() {
  if (!tray) return;
  const builtins = [
    { id: 'hakimi', label: '🐱 哈基米 · 圆头耄耋' },
    { id: 'usagi', label: '🐰 乌萨奇 · 兔哥' },
    { id: 'doro', label: '🎀 Doro · 粉色暴走兽' },
    { id: 'capybara', label: '🍊 卡皮巴拉 · 佛系水豚' },
    { id: 'nailoong', label: '🦖 奶龙 · 抽象显眼包' }
  ];

  const customItems = config.customCharacters.map((c) => ({
    label: `🖼️ ${c.name}（自定义）`,
    type: 'radio',
    checked: config.currentCharacter === c.id,
    click: () => {
      config.currentCharacter = c.id;
      saveConfig();
      syncConfigToOverlay();
      refreshTrayMenu();
    }
  }));

  const menu = Menu.buildFromTemplate([
    { label: '一键多轮上下滚轮追击直到清零 (Cmd/Ctrl+Shift+K)', click: () => triggerMultiRoundHunt() },
    { label: '无接触动画演示模式', click: () => triggerDryRun() },
    { type: 'separator' },
    ...builtins.map((c) => ({
      label: c.label,
      type: 'radio',
      checked: config.currentCharacter === c.id,
      click: () => {
        config.currentCharacter = c.id;
        saveConfig();
        syncConfigToOverlay();
        refreshTrayMenu();
      }
    })),
    ...customItems,
    { label: '➕ 上传自定义角色图片 / GIF...', click: () => promptUploadCharacter() },
    { type: 'separator' },
    ...[
      { mode: 'kichiku', label: '🔊 角色真原声 + 音效' },
      { mode: 'chaos_meme', label: '🎲 全网鬼畜大乱斗 (35 条热梗随机连爆)' },
      { mode: 'sfx', label: '✨ 仅程序化音效' },
      { mode: 'mute', label: '🔇 静音' }
    ].map((v) => ({
      label: v.label,
      type: 'radio',
      checked: config.voiceMode === v.mode,
      click: () => {
        config.voiceMode = v.mode;
        saveConfig();
        syncConfigToOverlay();
        refreshTrayMenu();
      }
    })),
    { label: '🎙️ 为当前角色导入自定义音频 (.mp3/.wav)...', click: () => promptUploadVoice() },
    { type: 'separator' },
    { label: '紧急停止 (ESC)', click: () => abortActiveHunt() },
    { label: '退出', click: () => app.quit() }
  ]);
  tray.setContextMenu(menu);
}

app.whenReady().then(() => {
  loadConfig();
  createOverlayWindow();

  const iconPath = path.join(__dirname, '../../extension/icons/icon16.png');
  const icon = nativeImage.createFromPath(iconPath);
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
  tray.setToolTip('红点终结者 RedDot Hunter');
  refreshTrayMenu();

  globalShortcut.register('CommandOrControl+Shift+K', () => triggerMultiRoundHunt());
  globalShortcut.register('Escape', () => abortActiveHunt());

  ipcMain.on('rdh:click', (_ev, { clickX, clickY }) => {
    if (!dryRun) clickAt(clickX, clickY);
  });

  ipcMain.on('rdh:batch-done', (_ev, { combo }) => {
    if (pendingBatchResolve) {
      const fn = pendingBatchResolve;
      pendingBatchResolve = null;
      fn(combo || 0);
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});
