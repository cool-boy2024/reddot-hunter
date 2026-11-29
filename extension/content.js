/**
 * RedDot Hunter — Browser Extension Content Script
 * Injects the shared Hunter Engine (with built-in Kichiku Voice Packs + Custom PNG/GIF Characters
 * + Custom Audio Clips persisted via chrome.storage.local).
 */
(function () {
  if (window.__RDH_CONTENT_INIT__) return;
  window.__RDH_CONTENT_INIT__ = true;

  const core = window.RedDotHunterCore;
  if (!core) return;

  const DEFAULT_SETTINGS = {
    characterId: 'hakimi',
    speed: 1.0,
    voiceMode: 'kichiku', // 'kichiku' | 'sfx' | 'mute'
    clearMode: 'real', // 'real' | 'visual'
    showFab: false
  };

  let settings = { ...DEFAULT_SETTINGS };
  const engine = new core.RedDotHunterEngine(settings);
  let fabEl = null;

  function applySettings(next) {
    settings = { ...settings, ...next };
    engine.setCharacter(settings.characterId);
    engine.setSpeed(settings.speed);
    engine.setVoiceMode(settings.voiceMode || 'kichiku');
    engine.setClearMode(settings.clearMode);
    syncFab();
  }

  function applyCustomAssets(data) {
    if (Array.isArray(data.customCharacters)) {
      core.setCustomCharacters(data.customCharacters);
    }
    if (data.customVoices && typeof data.customVoices === 'object') {
      engine.loadCustomVoices(data.customVoices);
    }
    if (!core.CHARACTERS[settings.characterId]) {
      settings.characterId = 'hakimi';
    }
    engine.setCharacter(settings.characterId);
    syncFab();
  }

  function loadAllState() {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      if (chrome.storage.local) {
        chrome.storage.local.get({ customCharacters: [], customVoices: {} }, (localData) => {
          applyCustomAssets(localData || {});
          if (chrome.storage.sync) {
            chrome.storage.sync.get(DEFAULT_SETTINGS, (res) => {
              applySettings(res || DEFAULT_SETTINGS);
              reportCount();
            });
          }
        });
      }
    }
  }

  function reportCount() {
    try {
      const scan = core.Detector.scanRedDots({ universal: true });
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'RDH_BADGE_COUNT', count: scan.summary.total }).catch(() => {});
      }
      updateFabBadge(scan.summary.total);
      return scan.summary;
    } catch (_) {
      return { total: 0, above: 0, visible: 0, below: 0 };
    }
  }

  function syncFab() {
    if (settings.showFab) {
      if (!fabEl) {
        const btn = document.createElement('button');
        btn.id = 'rdh-floating-fab';
        btn.setAttribute('data-rdh-ignore', 'true');
        Object.assign(btn.style, {
          position: 'fixed',
          right: '18px',
          bottom: '22px',
          zIndex: '2147483645',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '8px 13px',
          borderRadius: '999px',
          border: '1px solid rgba(255,255,255,0.16)',
          background: 'rgba(22, 24, 30, 0.92)',
          color: '#f8fafc',
          fontSize: '12px',
          fontWeight: '700',
          fontFamily: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
          cursor: 'pointer',
          backdropFilter: 'blur(10px)'
        });
        btn.addEventListener('click', () => {
          engine.startHunt({ universal: true }).then(() => reportCount());
        });
        document.body.appendChild(btn);
        fabEl = btn;
      }
      updateFabBadge(reportCount().total);
    } else if (fabEl) {
      fabEl.remove();
      fabEl = null;
    }
  }

  function updateFabBadge(count) {
    if (!fabEl) return;
    const char = core.CHARACTERS[settings.characterId] || core.CHARACTERS.hakimi;
    fabEl.innerHTML = `<span>${char.emoji}</span><span>清红点${count > 0 ? ` (${count})` : ''}</span>`;
  }

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || !msg.type) return;

      if (msg.type === 'RDH_SCAN') {
        const summary = reportCount();
        sendResponse({ ok: true, summary, running: engine.running });
        return true;
      }

      if (msg.type === 'RDH_UPDATE_SETTINGS') {
        if (msg.customAssets) applyCustomAssets(msg.customAssets);
        if (msg.settings) applySettings(msg.settings);
        sendResponse({ ok: true });
        return true;
      }

      if (msg.type === 'RDH_START_HUNT') {
        if (msg.customAssets) applyCustomAssets(msg.customAssets);
        if (msg.settings) applySettings(msg.settings);
        engine.startHunt({ universal: true }).then((result) => {
          reportCount();
          sendResponse({ ok: true, result });
        });
        return true;
      }

      if (msg.type === 'RDH_PREVIEW_SOUNDBOARD' && msg.clipId) {
        engine.playSoundboardClip(msg.clipId);
        sendResponse({ ok: true });
        return true;
      }

      if (msg.type === 'RDH_ABORT') {
        engine.abort();
        sendResponse({ ok: true });
        return true;
      }
    });
  }

  loadAllState();
  setInterval(reportCount, 4500);
})();
