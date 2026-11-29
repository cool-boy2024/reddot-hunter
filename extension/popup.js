/**
 * RedDot Hunter — Extension Popup Controller
 * Supports built-in roster, custom PNG/GIF character upload, built-in kichiku voice packs,
 * and custom MP3/WAV voice uploads stored in chrome.storage.local.
 */
const BUILTIN_ROSTER = [
  { id: 'hakimi', name: '哈基米', emoji: '🐱' },
  { id: 'usagi', name: '乌萨奇', emoji: '🐰' },
  { id: 'doro', name: 'Doro', emoji: '🎀' },
  { id: 'capybara', name: '卡皮巴拉', emoji: '🍊' },
  { id: 'nailoong', name: '奶龙', emoji: '🦖' }
];

const DEFAULT_SETTINGS = {
  characterId: 'hakimi',
  speed: 1.0,
  voiceMode: 'kichiku',
  clearMode: 'real',
  showFab: false
};

let state = { ...DEFAULT_SETTINGS };
let customCharacters = [];
let customVoices = {};

const charListEl = document.getElementById('char-list');
const radarCountEl = document.getElementById('radar-count');
const radarDetailEl = document.getElementById('radar-detail');
const btnHunt = document.getElementById('btn-hunt');
const btnEmoji = document.getElementById('btn-emoji');
const btnLabel = document.getElementById('btn-label');
const optTurbo = document.getElementById('opt-turbo');
const optVoiceMode = document.getElementById('opt-voice-mode');
const optMemeAttack = document.getElementById('opt-meme-attack');
const optFab = document.getElementById('opt-fab');

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function sendToTab(payload) {
  const tab = await getActiveTab();
  if (!tab || !tab.id) return null;
  try {
    return await chrome.tabs.sendMessage(tab.id, payload);
  } catch (_) {
    return null;
  }
}

function saveAndPush() {
  chrome.storage.sync.set(state);
  chrome.storage.local.set({ customCharacters, customVoices });
  sendToTab({
    type: 'RDH_UPDATE_SETTINGS',
    settings: state,
    customAssets: { customCharacters, customVoices }
  });
  renderUI();
}

function getFullRoster() {
  return [
    ...BUILTIN_ROSTER,
    ...customCharacters.map((c) => ({
      id: c.id,
      name: c.name,
      emoji: '🖼️',
      dataUrl: c.dataUrl,
      isCustom: true
    }))
  ];
}

function renderUI() {
  const roster = getFullRoster();
  const activeChar = roster.find((c) => c.id === state.characterId) || roster[0];
  btnEmoji.textContent = activeChar.emoji;
  btnLabel.textContent = `召唤${activeChar.name} 一键清点！`;

  charListEl.innerHTML = '';
  for (const c of roster) {
    const b = document.createElement('button');
    b.className = `char-btn${c.id === state.characterId ? ' active' : ''}`;
    if (c.isCustom) {
      b.innerHTML = `
        <span class="char-del" data-del="${c.id}" title="删除">×</span>
        <img class="char-thumb" src="${c.dataUrl}" alt="${c.name}" />
        <span>${c.name.slice(0, 4)}</span>
      `;
    } else {
      b.innerHTML = `<span class="em">${c.emoji}</span><span>${c.name}</span>`;
    }
    b.addEventListener('click', (e) => {
      const delId = e.target.getAttribute && e.target.getAttribute('data-del');
      if (delId) {
        e.stopPropagation();
        customCharacters = customCharacters.filter((x) => x.id !== delId);
        if (state.characterId === delId) state.characterId = 'hakimi';
        saveAndPush();
        return;
      }
      state.characterId = c.id;
      saveAndPush();
    });
    charListEl.appendChild(b);
  }

  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-mode') === state.clearMode);
  });

  optTurbo.checked = state.speed > 1.2;
  optVoiceMode.value = state.voiceMode || 'kichiku';
  const curAttack = customVoices[state.characterId]?.attack;
  if (optMemeAttack) {
    optMemeAttack.value = typeof curAttack === 'string' && curAttack.startsWith('sb:') ? curAttack.slice(3) : '';
  }
  optFab.checked = !!state.showFab;
}

async function refreshScan() {
  const res = await sendToTab({ type: 'RDH_SCAN' });
  if (!res || !res.ok) {
    radarCountEl.textContent = '不可扫描';
    radarDetailEl.textContent = '当前页面不支持插件注入（如浏览器内置设置页），请在 B站/微博/网页端使用。';
    return;
  }
  const s = res.summary;
  if (s.total === 0) {
    radarCountEl.textContent = '0 红点';
    radarCountEl.classList.add('clean');
    radarDetailEl.textContent = '当前页面干干净净，强迫症非常舒适！';
  } else {
    radarCountEl.textContent = `${s.total} 个红点`;
    radarCountEl.classList.remove('clean');
    radarDetailEl.textContent = `上方隐藏 ${s.above} · 当前屏可见 ${s.visible} · 下方隐藏 ${s.below}`;
  }
}

document.getElementById('inp-popup-char').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const id = `custom_${Date.now()}`;
    const name = file.name.replace(/\.[^.]+$/, '').slice(0, 8) || '自定义';
    customCharacters.push({
      id,
      name,
      badge: '自定义',
      dataUrl: reader.result,
      attackStyle: 'hiss',
      callout: '红点受死!'
    });
    state.characterId = id;
    saveAndPush();
  };
  reader.readAsDataURL(file);
});

document.getElementById('inp-popup-voice').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    customVoices[state.characterId] = customVoices[state.characterId] || {};
    customVoices[state.characterId].attack = reader.result;
    state.voiceMode = 'kichiku';
    saveAndPush();
  };
  reader.readAsDataURL(file);
});

document.querySelectorAll('.seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.clearMode = btn.getAttribute('data-mode');
    saveAndPush();
  });
});

optTurbo.addEventListener('change', () => {
  state.speed = optTurbo.checked ? 1.7 : 1.0;
  saveAndPush();
});

optVoiceMode.addEventListener('change', () => {
  state.voiceMode = optVoiceMode.value;
  saveAndPush();
});

if (optMemeAttack) {
  optMemeAttack.addEventListener('change', () => {
    const clipId = optMemeAttack.value;
    customVoices[state.characterId] = customVoices[state.characterId] || {};
    if (clipId) {
      customVoices[state.characterId].attack = `sb:${clipId}`;
      state.voiceMode = 'kichiku';
      sendToTab({ type: 'RDH_PREVIEW_SOUNDBOARD', clipId });
    } else {
      delete customVoices[state.characterId].attack;
    }
    saveAndPush();
  });
}

optFab.addEventListener('change', () => {
  state.showFab = optFab.checked;
  saveAndPush();
});

btnHunt.addEventListener('click', async () => {
  await sendToTab({
    type: 'RDH_START_HUNT',
    settings: state,
    customAssets: { customCharacters, customVoices }
  });
  window.close();
});

chrome.storage.local.get({ customCharacters: [], customVoices: {} }, (localData) => {
  customCharacters = Array.isArray(localData.customCharacters) ? localData.customCharacters : [];
  customVoices = localData.customVoices && typeof localData.customVoices === 'object' ? localData.customVoices : {};
  chrome.storage.sync.get(DEFAULT_SETTINGS, (stored) => {
    state = { ...DEFAULT_SETTINGS, ...(stored || {}) };
    renderUI();
    refreshScan();
  });
});
