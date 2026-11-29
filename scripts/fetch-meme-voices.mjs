#!/usr/bin/env node
/**
 * RedDot Hunter — Real Viral Meme Audio Downloader & Soundboard Packager
 *
 * Fetches widely-used, real original viral meme MP3 clips from public soundboard CDN (myinstants.com),
 * verifies every file with ffprobe, trims & loudness-normalizes each clip cleanly with FFmpeg,
 * upgrades the 5 built-in character voice slots (`assets/voices/`), saves standalone `.mp3` files
 * in `assets/meme-library/`, and bundles both `NS.BUILTIN_VOICE_PACKS` and `NS.MEME_SOUNDBOARD`
 * into `core/voice-packs.js` for zero-setup playback across Demo, Chrome Extension, macOS & Electron.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const voicesDir = path.join(rootDir, 'assets/voices');
const libDir = path.join(rootDir, 'assets/meme-library');
const rawDir = path.join(libDir, 'raw');

fs.mkdirSync(voicesDir, { recursive: true });
fs.mkdirSync(rawDir, { recursive: true });

const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || 'http://127.0.0.1:7897';
const BASE_URL = 'https://www.myinstants.com/media/sounds/';

/**
 * 30 widely-used Bilibili / global viral meme audio clips.
 * Each entry has fallback filenames on myinstants so download reliability is ~100%.
 */
const MEME_CATALOG = [
  // === 哈基米 & 猫系热梗 ===
  {
    id: 'hakimi_orig',
    name: '哈基米原声',
    badge: '东海帝王',
    category: '角色原声',
    files: ['tokai-teio-hachimi-short.mp3', 'hachimi_9Csg6v1.mp3'],
    maxDur: 2.0,
    startSec: 0
  },
  {
    id: 'mambo_orig',
    name: '曼波原声',
    badge: '诗歌剧',
    category: '角色原声',
    files: ['mambo-matikanetannhauser.mp3', 'mamboman-bo-shi-ge-ju-matikanetannhauser.mp3'],
    maxDur: 1.5,
    startSec: 0
  },
  {
    id: 'hakimi_mambo',
    name: '哈基米曼波',
    badge: '洗脑版',
    category: '角色原声',
    files: ['hachimi-chimici-mambo.mp3', 'hachimi-mambo-funk-new-by-og.mp3'],
    maxDur: 2.5,
    startSec: 0
  },
  {
    id: 'mambo_laugh',
    name: '曼波魔性笑',
    badge: '诗歌剧',
    category: '角色原声',
    files: ['mambo-laugh-matikanetannhauser.mp3', 'duang-shi-ge-ju-matikanetannhauser.mp3'],
    maxDur: 1.8,
    startSec: 0
  },
  {
    id: 'cat_hiss',
    name: '耄耋应激哈气',
    badge: '真猫原声',
    category: '角色原声',
    files: ['cat-hiss.mp3', 'cat-hissing.mp3', 'angry4.mp3'],
    maxDur: 1.0,
    startSec: 0
  },

  // === 乌萨奇 Chiikawa 原声 ===
  {
    id: 'usagi_yaha',
    name: '乌萨奇 呀哈!!',
    badge: '原声',
    category: '角色原声',
    files: ['usagi-yahaaaaaa.mp3', 'u-una-na-ya-ha.mp3'],
    maxDur: 1.35,
    startSec: 0
  },
  {
    id: 'usagi_wula',
    name: '乌萨奇 乌啦呀哈',
    badge: '原声',
    category: '角色原声',
    files: ['wulayaha-yahawula-fast.mp3', 'wula.mp3'],
    maxDur: 1.5,
    startSec: 0
  },
  {
    id: 'usagi_haa',
    name: '乌萨奇 哈啊?!',
    badge: '原声',
    category: '角色原声',
    files: ['haaaa_lIY9Bpp.mp3', 'usagi-yahaaaaaa.mp3'],
    maxDur: 1.05,
    startSec: 0
  },
  {
    id: 'usagi_victory',
    name: '乌萨奇 乌拉拉呀哈',
    badge: '原声',
    category: '角色原声',
    files: ['u-una-na-ya-ha.mp3', 'usagi-yahaaaaaa.mp3'],
    maxDur: 1.85,
    startSec: 0
  },

  // === 卡皮巴拉 & 奶龙 ===
  {
    id: 'capybara_song',
    name: '卡皮巴拉神曲',
    badge: '洗脑原声',
    category: '角色原声',
    files: ['capybara-song-official.mp3', 'capybara-ok-i-pull-up.mp3'],
    maxDur: 2.3,
    startSec: 0
  },
  {
    id: 'capybara_pullup',
    name: 'OK I Pull Up',
    badge: '水豚神曲',
    category: '角色原声',
    files: ['capybara-ok-i-pull-up.mp3', 'capybara-song-official.mp3'],
    maxDur: 2.3,
    startSec: 0
  },
  {
    id: 'wooden_fish',
    name: '赛博木鱼 咚',
    badge: '功德+1',
    category: '角色原声',
    files: ['polka_instruments_-_wooden_fish.mp3', 'woodblock.mp3'],
    maxDur: 0.75,
    startSec: 0
  },
  {
    id: 'nailong_song',
    name: '奶龙鬼畜洗脑',
    badge: '原声',
    category: '角色原声',
    files: ['cita-cita-nailong.mp3'],
    maxDur: 2.2,
    startSec: 0
  },

  // === 全网顶流猫猫鬼畜 ===
  {
    id: 'oiia_cat',
    name: 'OIIA 旋转猫',
    badge: '洗脑神猫',
    category: '猫猫鬼畜',
    files: ['oiia-oiia-sound.mp3'],
    maxDur: 1.85,
    startSec: 0
  },
  {
    id: 'huh_cat',
    name: 'Huh? 啊? 猫',
    badge: '灵魂发问',
    category: '猫猫鬼畜',
    files: ['huh-cat-meme.mp3', 'huh_37bAoRo.mp3'],
    maxDur: 1.1,
    startSec: 0
  },
  {
    id: 'happy_cat',
    name: 'Happy Happy 猫',
    badge: '开心起飞',
    category: '猫猫鬼畜',
    files: ['happy-happy-happy-cat.mp3'],
    maxDur: 2.1,
    startSec: 0
  },
  {
    id: 'banana_cat',
    name: '香蕉猫哭泣',
    badge: '破防名场面',
    category: '猫猫鬼畜',
    files: ['cry-banana-cat.mp3'],
    maxDur: 1.9,
    startSec: 0
  },

  // === B站中文区 & 二次元圣经 ===
  {
    id: 'zhi_yin',
    name: '只因 / 鸡你太美',
    badge: 'B站镇站',
    category: 'B站热梗',
    files: ['zhi-yin.mp3'],
    maxDur: 1.4,
    startSec: 0
  },
  {
    id: 'ni_gan_ma',
    name: '你干嘛哈哈哟',
    badge: '经典咏流传',
    category: 'B站热梗',
    files: ['ni-gan-ma-ha-ha-yo.mp3'],
    maxDur: 1.7,
    startSec: 0
  },
  {
    id: 'ciallo',
    name: 'Ciallo～(∠・ω< )⌒★',
    badge: '二次元圣经',
    category: 'B站热梗',
    files: ['ciallo.mp3'],
    maxDur: 1.8,
    startSec: 0
  },
  {
    id: 'klee_dadada',
    name: '可莉 哒哒哒',
    badge: '原神原声',
    category: 'B站热梗',
    files: ['da_da_da_klee_sound_effects_genshin_impact_1276431520352401.mp3', 'boom-boom-bakudan.mp3'],
    maxDur: 1.6,
    startSec: 0
  },
  {
    id: 'kobe_man',
    name: 'Man! What can I say',
    badge: '牢大名言',
    category: 'B站热梗',
    files: ['dbd-kobe-what-can-i-say.mp3', 'what-can-i-say.mp3'],
    maxDur: 2.0,
    startSec: 0
  },
  {
    id: 'super_idol',
    name: 'Super Idol 的笑容',
    badge: '热梗金曲',
    category: 'B站热梗',
    files: ['super-idol-de-xiao-rong-du-mei-ni-de-tian.mp3', 'super-idol.mp3'],
    maxDur: 2.2,
    startSec: 0
  },
  {
    id: 'za_warudo',
    name: 'JOJO The World!',
    badge: '时间暂停',
    category: 'B站热梗',
    files: ['za-warudo-time-stop-louder.mp3', 'muda_muda_muda_sound_effect.mp3'],
    maxDur: 2.0,
    startSec: 0
  },
  {
    id: 'nani',
    name: 'Nani?! 纳尼!',
    badge: '经典震惊',
    category: 'B站热梗',
    files: ['nani-meme-sound-effect.mp3', 'nani_Pmxf5n3.mp3'],
    maxDur: 1.2,
    startSec: 0
  },

  // === 全网爆笑打击 / 整活神效 ===
  {
    id: 'metal_pipe',
    name: '高能砸铁管',
    badge: 'Metal Pipe',
    category: '爆笑神效',
    files: ['jixaw-metal-pipe-falling-sound.mp3'],
    maxDur: 1.65,
    startSec: 0
  },
  {
    id: 'bonk',
    name: '柴犬 Bonk 敲头',
    badge: '清脆一棒',
    category: '爆笑神效',
    files: ['bonk_7zPAD7C.mp3'],
    maxDur: 0.9,
    startSec: 0
  },
  {
    id: 'vine_boom',
    name: '灵魂重击 Boom',
    badge: 'Vine Boom',
    category: '爆笑神效',
    files: ['vine-boom.mp3'],
    maxDur: 1.2,
    startSec: 0
  },
  {
    id: 'emotional_damage',
    name: 'Emotional Damage',
    badge: '精神暴击',
    category: '爆笑神效',
    files: ['emotional-damage-meme.mp3', 'emotional-damage-steven-he.mp3'],
    maxDur: 1.85,
    startSec: 0
  },
  {
    id: 'pew_pew',
    name: '激光 Biu Biu!',
    badge: '物理超度',
    category: '爆笑神效',
    files: ['pew-pew_ZpxzBOZ.mp3', 'pew-pew-disparo.mp3'],
    maxDur: 1.05,
    startSec: 0
  },
  {
    id: 'anime_wow',
    name: '二次元 哇哦!',
    badge: 'Anime Wow',
    category: '爆笑神效',
    files: ['anime-wow-sound-effect.mp3'],
    maxDur: 1.4,
    startSec: 0
  },
  {
    id: 'mario_coin',
    name: '马里奥吃金币',
    badge: '叮当爽感',
    category: '爆笑神效',
    files: ['mario_coin_sound.mp3'],
    maxDur: 0.9,
    startSec: 0
  },
  {
    id: 'winxp_err',
    name: 'WinXP 报错咚!',
    badge: '童年阴影',
    category: '爆笑神效',
    files: ['windows-xp-critical-error-full-version.mp3'],
    maxDur: 0.95,
    startSec: 0
  },
  {
    id: 'bruh',
    name: 'Bruh 灵魂石化',
    badge: '无语凝噎',
    category: '爆笑神效',
    files: ['bruh-sound-effect_WstdzdM.mp3'],
    maxDur: 1.0,
    startSec: 0
  },
  {
    id: 'yippee',
    name: 'Yippee 胜利欢呼',
    badge: '全清庆祝',
    category: '爆笑神效',
    files: ['yiipppeeee.mp3', 'yippee-tbh.mp3'],
    maxDur: 1.35,
    startSec: 0
  }
];

function probeDuration(filePath) {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', filePath],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    ).trim();
    const val = parseFloat(out);
    return Number.isFinite(val) ? val : 0;
  } catch (_) {
    return 0;
  }
}

function downloadFile(remoteFile, destPath) {
  const url = `${BASE_URL}${encodeURIComponent(remoteFile)}`;
  try {
    execFileSync(
      'curl',
      [
        '-fsSL',
        '--retry', '2',
        '--connect-timeout', '10',
        '--max-time', '25',
        '-x', PROXY,
        '-A', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        '-o', destPath,
        url
      ],
      { stdio: 'pipe' }
    );
    if (!fs.existsSync(destPath) || fs.statSync(destPath).size < 1200) return false;
    // Reject HTML pages accidentally returned
    const head = fs.readFileSync(destPath).subarray(0, 64).toString('utf8').toLowerCase();
    if (head.includes('<!doctype') || head.includes('<html')) {
      fs.unlinkSync(destPath);
      return false;
    }
    const dur = probeDuration(destPath);
    if (dur < 0.08) {
      fs.unlinkSync(destPath);
      return false;
    }
    return true;
  } catch (_) {
    if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
    return false;
  }
}

function normalizeClip(srcPath, destPath, maxDur, startSec = 0) {
  // First measure raw duration after silence trim via temp wav or direct FFmpeg trim + smooth fade-out + loudnorm
  const tmpWav = destPath.replace(/\.mp3$/, '._tmp.wav');
  const trimChain = [
    startSec > 0 ? `atrim=start=${startSec},asetpts=PTS-STARTPTS` : null,
    'silenceremove=start_periods=1:start_duration=0.015:start_threshold=-40dB',
    `atrim=0:${maxDur.toFixed(3)}`,
    'asetpts=PTS-STARTPTS',
    'highpass=f=60'
  ].filter(Boolean).join(',');

  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-i', srcPath,
    '-af', trimChain,
    '-ar', '24000', '-ac', '1',
    '-c:a', 'pcm_s16le',
    tmpWav
  ]);

  let trimmedDur = probeDuration(tmpWav);
  // If aggressive silence trim emptied a quiet file, re-trim without silence removal
  if (trimmedDur < 0.08) {
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-i', srcPath,
      '-af', `atrim=0:${maxDur.toFixed(3)},asetpts=PTS-STARTPTS`,
      '-ar', '24000', '-ac', '1',
      '-c:a', 'pcm_s16le',
      tmpWav
    ]);
    trimmedDur = probeDuration(tmpWav);
  }

  const fadeDur = Math.min(0.10, Math.max(0.03, trimmedDur * 0.12));
  const fadeStart = Math.max(0.02, trimmedDur - fadeDur);

  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-i', tmpWav,
    '-af', `loudnorm=I=-15:TP=-1.5:LRA=9,afade=t=out:st=${fadeStart.toFixed(3)}:d=${fadeDur.toFixed(3)},alimiter=limit=0.95`,
    '-ar', '24000', '-ac', '1',
    '-c:a', 'libmp3lame', '-b:a', '36k',
    destPath
  ]);

  fs.rmSync(tmpWav, { force: true });
  return probeDuration(destPath);
}

console.log(`🎵 Fetching ${MEME_CATALOG.length} authentic viral meme MP3s via proxy (${PROXY})...`);

const soundboardEntries = [];
const clipFileById = {};
let totalSoundboardBytes = 0;

for (const item of MEME_CATALOG) {
  const rawPath = path.join(rawDir, `${item.id}_raw.mp3`);
  const cleanPath = path.join(libDir, `${item.id}.mp3`);

  let usedRemote = null;
  // Reuse already-downloaded raw file if valid
  if (fs.existsSync(rawPath) && probeDuration(rawPath) >= 0.08) {
    usedRemote = item.files[0];
  } else {
    for (const f of item.files) {
      if (downloadFile(f, rawPath)) {
        usedRemote = f;
        break;
      }
    }
  }

  if (!usedRemote) {
    console.warn(`  ⚠️  SKIP ${item.id} (${item.name}): none of [${item.files.join(', ')}] downloadable`);
    continue;
  }

  const dur = normalizeClip(rawPath, cleanPath, item.maxDur, item.startSec || 0);
  const bytes = fs.readFileSync(cleanPath);
  if (bytes.length < 400 || dur < 0.08) {
    console.warn(`  ⚠️  SKIP ${item.id}: processed file invalid (${bytes.length}B, ${dur}s)`);
    continue;
  }

  totalSoundboardBytes += bytes.length;
  clipFileById[item.id] = cleanPath;
  soundboardEntries.push({
    id: item.id,
    name: item.name,
    badge: item.badge,
    category: item.category,
    durationSec: Number(dur.toFixed(2)),
    sourceFile: usedRemote,
    dataUrl: `data:audio/mpeg;base64,${bytes.toString('base64')}`
  });
  console.log(`  ✓ ${item.id.padEnd(18)} | ${item.name.padEnd(16)} | ${dur.toFixed(2)}s | ${(bytes.length / 1024).toFixed(1)} KB (${usedRemote})`);
}

// === Map Real Authentic Original Meme Audio into the 5 Built-in Character Voice Slots! ===
// Slots without a direct real-clip override retain their existing crisp Chinese Edge Neural MP3 in assets/voices/.
const CHAR_REAL_OVERRIDES = {
  hakimi: {
    hiss: 'cat_hiss',
    claw: 'hakimi_orig',
    pounce: 'mambo_orig',
    victory: 'hakimi_mambo'
  },
  usagi: {
    yaha_smash: 'usagi_yaha',
    staff_spin: 'usagi_wula',
    pinball: 'usagi_haa',
    victory: 'usagi_victory'
  },
  doro: {
    blaster: 'pew_pew',
    gremlin_dash: 'oiia_cat',
    victory: 'ciallo'
    // orange_bomb keeps crisp neural "吃我一颗欧润吉！"
  },
  capybara: {
    orange_drop: 'wooden_fish',
    zen_wave: 'capybara_song',
    victory: 'capybara_pullup'
    // zen_munch keeps chill neural "嚼嚼嚼"
  },
  nailoong: {
    mini_fire: 'nailong_song'
    // laugh_wave ("齁齁齁齁！"), belly_flop ("我是奶龙！Duang！"), victory ("我是奶龙！红点全都没啦！") keep crisp Chinese voice!
  }
};

const CHAR_SLOTS = {
  hakimi: ['hiss', 'claw', 'pounce', 'victory'],
  usagi: ['yaha_smash', 'staff_spin', 'pinball', 'victory'],
  doro: ['blaster', 'orange_bomb', 'gremlin_dash', 'victory'],
  capybara: ['orange_drop', 'zen_munch', 'zen_wave', 'victory'],
  nailoong: ['laugh_wave', 'belly_flop', 'mini_fire', 'victory']
};

const voiceMap = {};
let totalCharBytes = 0;

console.log('\n🎭 Wiring authentic original meme clips into 5 character voice packs...');
for (const [charId, slots] of Object.entries(CHAR_SLOTS)) {
  voiceMap[charId] = {};
  for (const slot of slots) {
    const destVoicePath = path.join(voicesDir, `${charId}_${slot}.mp3`);
    const overrideId = CHAR_REAL_OVERRIDES[charId]?.[slot];
    if (overrideId && clipFileById[overrideId]) {
      fs.copyFileSync(clipFileById[overrideId], destVoicePath);
      console.log(`  🔥 ${charId}_${slot}.mp3 <= REAL [${overrideId}]`);
    } else if (fs.existsSync(destVoicePath)) {
      console.log(`  🎙️  ${charId}_${slot}.mp3 <= KEPT Chinese neural voice`);
    } else {
      throw new Error(`Missing voice file ${destVoicePath} and no override available`);
    }
    const bytes = fs.readFileSync(destVoicePath);
    totalCharBytes += bytes.length;
    voiceMap[charId][slot] = `data:audio/mpeg;base64,${bytes.toString('base64')}`;
  }
}

// Save human-readable manifest in assets/meme-library/manifest.json
const manifest = soundboardEntries.map(({ dataUrl, ...meta }) => ({
  ...meta,
  localFile: `assets/meme-library/${meta.id}.mp3`,
  originUrl: `${BASE_URL}${meta.sourceFile}`
}));
fs.writeFileSync(path.join(libDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

// Avoid duplicating base64 bytes for slots that reference a soundboard clip by pointing `BUILTIN_VOICE_PACKS`
// directly at the `MEME_SOUNDBOARD` dataUrl at runtime! That cuts core/voice-packs.js size nearly in HALF!
const soundboardById = Object.fromEntries(soundboardEntries.map((e) => [e.id, e]));
const compactCharSpecs = {};
for (const [charId, slots] of Object.entries(CHAR_SLOTS)) {
  compactCharSpecs[charId] = {};
  for (const slot of slots) {
    const overrideId = CHAR_REAL_OVERRIDES[charId]?.[slot];
    if (overrideId && soundboardById[overrideId]) {
      compactCharSpecs[charId][slot] = { ref: overrideId };
    } else {
      compactCharSpecs[charId][slot] = { dataUrl: voiceMap[charId][slot] };
    }
  }
}

const jsOut = `/**
 * RedDot Hunter — Real Viral Meme Voice Packs + 35-Clip Kichiku Soundboard Library
 * Auto-generated by scripts/fetch-meme-voices.mjs
 * - ${soundboardEntries.length} real viral meme MP3 clips (${(totalSoundboardBytes / 1024).toFixed(1)} KB raw MP3)
 * - 5 built-in character voice packs deduplicated via soundboard refs
 */
(function (root) {
  const NS = (root.RedDotHunterCore = root.RedDotHunterCore || {});

  const SOUNDBOARD = ${JSON.stringify(soundboardEntries.map(({ sourceFile, ...pub }) => pub))};
  const BY_ID = Object.create(null);
  for (let i = 0; i < SOUNDBOARD.length; i++) {
    BY_ID[SOUNDBOARD[i].id] = SOUNDBOARD[i];
  }

  const CHAR_SPECS = ${JSON.stringify(compactCharSpecs)};
  const PACKS = Object.create(null);
  for (const charId of Object.keys(CHAR_SPECS)) {
    PACKS[charId] = Object.create(null);
    const slots = CHAR_SPECS[charId];
    for (const slot of Object.keys(slots)) {
      const spec = slots[slot];
      PACKS[charId][slot] = spec.ref && BY_ID[spec.ref] ? BY_ID[spec.ref].dataUrl : spec.dataUrl;
    }
  }

  NS.MEME_SOUNDBOARD = SOUNDBOARD;
  NS.MEME_SOUNDBOARD_MAP = BY_ID;
  NS.BUILTIN_VOICE_PACKS = PACKS;
})(typeof window !== 'undefined' ? window : globalThis);
`;

const voicePacksPath = path.join(rootDir, 'core/voice-packs.js');
fs.writeFileSync(voicePacksPath, jsOut, 'utf8');
const finalJsKb = fs.statSync(voicePacksPath).size / 1024;
console.log(`\n✅ Packaged ${soundboardEntries.length} REAL viral meme clips + 5 character voice packs!`);
console.log(`   - Standalone MP3 folder: assets/meme-library/ (${(totalSoundboardBytes / 1024).toFixed(1)} KB)`);
console.log(`   - Deduplicated JS bundle: core/voice-packs.js (${finalJsKb.toFixed(1)} KB)`);
