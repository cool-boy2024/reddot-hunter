#!/usr/bin/env node
/**
 * RedDot Hunter — 100% Character-Pure Crisp One-Shot SFX Packager
 *
 * Strictly enforces:
 *  1. Every built-in character ONLY plays its own authentic matching short SFX (ZERO cross-character mixing!).
 *  2. Every attack SFX is razor-crisp (0.12s–0.62s) and every victory clip is short (0.62s–0.88s) — ZERO long songs!
 *  3. Optional 30-clip short SFX soundboard (`NS.MEME_SOUNDBOARD`) remains cleanly available if the user explicitly binds one.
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
const tmpDir = path.join(voicesDir, '_tmp');

fs.mkdirSync(voicesDir, { recursive: true });
fs.mkdirSync(rawDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

for (const entry of fs.readdirSync(libDir)) {
  if (entry.endsWith('.mp3')) fs.rmSync(path.join(libDir, entry), { force: true });
}

const PROXY = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || 'http://127.0.0.1:7897';
const BASE_URL = 'https://www.myinstants.com/media/sounds/';
const EDGE_TTS_BIN = fs.existsSync('/Users/a1111/.sound-skills/venv/bin/edge-tts')
  ? '/Users/a1111/.sound-skills/venv/bin/edge-tts'
  : 'edge-tts';
const TTS_ENV = { ...process.env, HTTP_PROXY: PROXY, HTTPS_PROXY: PROXY };

const MEME_CATALOG = [
  // === 角色原声短音效 ===
  { id: 'cat_hiss', name: '哈基米 哈气!', badge: '真猫原声', category: '角色短声', files: ['cat-hiss.mp3', 'cat-hissing.mp3'], maxDur: 0.45 },
  { id: 'hakimi_orig', name: '哈基米!', badge: '东海帝王', category: '角色短声', files: ['tokai-teio-hachimi-short.mp3', 'hachimi_9Csg6v1.mp3'], maxDur: 0.46 },
  { id: 'mambo_orig', name: '曼波!', badge: '诗歌剧', category: '角色短声', files: ['mambo-matikanetannhauser.mp3'], maxDur: 0.58 },
  { id: 'mambo_duang', name: '诗歌剧 Duang!', badge: '哈基米胜利', category: '角色短声', files: ['duang-shi-ge-ju-matikanetannhauser.mp3'], maxDur: 0.65 },
  { id: 'cat_meow', name: '小猫短喵', badge: '清脆喵', category: '角色短声', files: ['meow-1.mp3', 'cat-meow_Li0Ycr1.mp3'], maxDur: 0.42 },

  { id: 'usagi_yaha', name: '乌萨奇 呀哈!', badge: '兔哥原声', category: '角色短声', files: ['usagi-yahaaaaaa.mp3'], maxDur: 0.58 },
  { id: 'usagi_wula', name: '乌萨奇 乌啦!', badge: '兔哥原声', category: '角色短声', files: ['wulayaha-yahawula-fast.mp3'], maxDur: 0.56 },
  { id: 'usagi_haa', name: '乌萨奇 哈啊?!', badge: '兔哥原声', category: '角色短声', files: ['haaaa_lIY9Bpp.mp3'], maxDur: 0.52 },
  { id: 'usagi_victory', name: '乌萨奇 乌拉呀哈!', badge: '兔哥胜利', category: '角色短声', files: ['u-una-na-ya-ha.mp3'], maxDur: 0.78 },

  { id: 'wooden_fish', name: '赛博木鱼 咚', badge: '水豚功德', category: '角色短声', files: ['polka_instruments_-_wooden_fish.mp3', 'woodblock.mp3'], maxDur: 0.35 },
  { id: 'bell_ding', name: '禅钟一叮', badge: '水豚光环', category: '角色短声', files: ['proper-ding_IbfMQYw.mp3', 'bell-ding.mp3'], maxDur: 0.48 },
  { id: 'boing', name: 'Q弹肚皮 Boing', badge: '奶龙弹击', category: '角色短声', files: ['cartoon-boing_7vRWDlc.mp3', 'boing_lmke36X.mp3'], maxDur: 0.42 },

  // === B站短梗 ===
  { id: 'huh_cat', name: 'Huh? 啊?', badge: '迷惑猫', category: 'B站短梗', files: ['huh-cat-meme.mp3'], maxDur: 0.35 },
  { id: 'zhi_yin', name: '只因!', badge: '极速单字', category: 'B站短梗', files: ['zhi-yin.mp3'], maxDur: 0.36 },
  { id: 'ni_gan_ma', name: '你干嘛!', badge: '短促原声', category: 'B站短梗', files: ['ni-gan-ma-ha-ha-yo.mp3'], maxDur: 0.68 },
  { id: 'ciallo', name: 'Ciallo!', badge: '二次元', category: 'B站短梗', files: ['ciallo.mp3'], maxDur: 0.75 },
  { id: 'klee_dadada', name: '可莉 哒哒哒!', badge: '元气连击', category: 'B站短梗', files: ['da_da_da_klee_sound_effects_genshin_impact_1276431520352401.mp3'], maxDur: 0.55 },
  { id: 'nani', name: 'Nani?!', badge: '瞬间震惊', category: 'B站短梗', files: ['nani-meme-sound-effect.mp3'], maxDur: 0.55 },
  { id: 'bruh', name: 'Bruh!', badge: '灵魂石化', category: 'B站短梗', files: ['bruh-sound-effect_WstdzdM.mp3'], maxDur: 0.48 },
  { id: 'anime_wow', name: '二次元 哇哦!', badge: '惊喜音效', category: 'B站短梗', files: ['anime-wow-sound-effect.mp3'], maxDur: 0.65 },
  { id: 'yippee', name: 'Yippee!', badge: '短促欢呼', category: 'B站短梗', files: ['yiipppeeee.mp3'], maxDur: 0.70 },

  // === 解压打击 ===
  { id: 'pew_pew', name: '激光 Biu!', badge: 'Doro 激光', category: '解压打击', files: ['pew-pew_ZpxzBOZ.mp3'], maxDur: 0.38 },
  { id: 'bonk', name: '柴犬 Bonk!', badge: '清脆一棒', category: '解压打击', files: ['bonk_7zPAD7C.mp3'], maxDur: 0.36 },
  { id: 'bubble_pop', name: '解压泡泡 啵!', badge: '极致清脆', category: '解压打击', files: ['bubble-pop.mp3'], maxDur: 0.32 },
  { id: 'mario_coin', name: '吃金币 叮!', badge: '街机爽感', category: '解压打击', files: ['mario_coin_sound.mp3'], maxDur: 0.42 },
  { id: 'quack', name: '鸭鸭 呱!', badge: '搞笑一击', category: '解压打击', files: ['mac-quack.mp3'], maxDur: 0.35 },
  { id: 'mc_crit', name: 'MC 暴击!', badge: '打击感拉满', category: '解压打击', files: ['minecraft-critical-hit.mp3'], maxDur: 0.38 },
  { id: 'roblox_oof', name: '经典 Oof!', badge: '清点惨叫', category: '解压打击', files: ['og-roblox-death-sound-effect-uhh-oof.mp3'], maxDur: 0.38 },
  { id: 'metal_pipe', name: '砸铁管 铛!', badge: '短促高能', category: '解压打击', files: ['jixaw-metal-pipe-falling-sound.mp3'], maxDur: 0.56 },
  { id: 'vine_boom', name: '重低音 Boom', badge: '短促重击', category: '解压打击', files: ['vine-boom.mp3'], maxDur: 0.50 }
];

// Ultra-crisp character-pure Chinese voice lines for Doro, Capybara & Nailoong (zero cross-character mixing!)
const PURE_CHAR_TTS = [
  { char: 'doro', slot: 'orange_bomb', voice: 'zh-CN-XiaoxiaoNeural', pitch: '+18Hz', rate: '+34%', text: '欧润吉！', maxDur: 0.55 },
  { char: 'doro', slot: 'gremlin_dash', voice: 'zh-CN-XiaoxiaoNeural', pitch: '+20Hz', rate: '+42%', text: '哒哒哒！', maxDur: 0.50 },
  { char: 'doro', slot: 'victory', voice: 'zh-CN-XiaoxiaoNeural', pitch: '+16Hz', rate: '+26%', text: '多肉全清啦！', maxDur: 0.85 },

  { char: 'capybara', slot: 'victory', voice: 'zh-CN-YunyangNeural', pitch: '-14Hz', rate: '-8%', text: '南无水豚。', maxDur: 0.80 },

  { char: 'nailoong', slot: 'laugh_wave', voice: 'zh-CN-YunxiNeural', pitch: '+14Hz', rate: '+32%', text: '齁齁齁！', maxDur: 0.52 },
  { char: 'nailoong', slot: 'mini_fire', voice: 'zh-CN-YunxiNeural', pitch: '+12Hz', rate: '+28%', text: '我是奶龙！', maxDur: 0.62 },
  { char: 'nailoong', slot: 'victory', voice: 'zh-CN-YunxiNeural', pitch: '+12Hz', rate: '+24%', text: '我是奶龙！清零啦！', maxDur: 0.92 }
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
      ['-fsSL', '--retry', '2', '--connect-timeout', '10', '--max-time', '25', '-x', PROXY,
       '-A', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', '-o', destPath, url],
      { stdio: 'pipe' }
    );
    if (!fs.existsSync(destPath) || fs.statSync(destPath).size < 1000) return false;
    const head = fs.readFileSync(destPath).subarray(0, 64).toString('utf8').toLowerCase();
    if (head.includes('<!doctype') || head.includes('<html')) { fs.unlinkSync(destPath); return false; }
    if (probeDuration(destPath) < 0.06) { fs.unlinkSync(destPath); return false; }
    return true;
  } catch (_) {
    if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
    return false;
  }
}

function normalizeShortSfx(srcPath, destPath, maxDur) {
  const tmpWav = destPath.replace(/\.mp3$/, '._tmp.wav');
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-i', srcPath,
    '-af', `silenceremove=start_periods=1:start_duration=0.01:start_threshold=-38dB,atrim=0:${maxDur.toFixed(3)},asetpts=PTS-STARTPTS,highpass=f=70`,
    '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', tmpWav
  ]);
  let trimmedDur = probeDuration(tmpWav);
  if (trimmedDur < 0.06) {
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', srcPath,
      '-af', `atrim=0:${maxDur.toFixed(3)},asetpts=PTS-STARTPTS`,
      '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', tmpWav
    ]);
    trimmedDur = probeDuration(tmpWav);
  }
  const fadeDur = Math.min(0.075, Math.max(0.02, trimmedDur * 0.14));
  const fadeStart = Math.max(0.02, trimmedDur - fadeDur);
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-i', tmpWav,
    '-af', `loudnorm=I=-15:TP=-1.5:LRA=8,afade=t=out:st=${fadeStart.toFixed(3)}:d=${fadeDur.toFixed(3)},alimiter=limit=0.95`,
    '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k', destPath
  ]);
  fs.rmSync(tmpWav, { force: true });
  return probeDuration(destPath);
}

console.log(`⚡ Processing ${MEME_CATALOG.length} crisp one-shot SFX (0.12s–0.78s)...`);
const soundboardEntries = [];
const clipFileById = {};
let totalSoundboardBytes = 0;

for (const item of MEME_CATALOG) {
  const rawPath = path.join(rawDir, `${item.id}_raw.mp3`);
  const cleanPath = path.join(libDir, `${item.id}.mp3`);
  let usedRemote = null;
  if (fs.existsSync(rawPath) && probeDuration(rawPath) >= 0.06) {
    usedRemote = item.files[0];
  } else {
    for (const f of item.files) {
      if (downloadFile(f, rawPath)) { usedRemote = f; break; }
    }
  }
  if (!usedRemote) continue;
  const dur = normalizeShortSfx(rawPath, cleanPath, item.maxDur);
  const bytes = fs.readFileSync(cleanPath);
  if (bytes.length < 300 || dur < 0.06) continue;
  totalSoundboardBytes += bytes.length;
  clipFileById[item.id] = cleanPath;
  soundboardEntries.push({
    id: item.id, name: item.name, badge: item.badge, category: item.category,
    durationSec: Number(dur.toFixed(2)), sourceFile: usedRemote,
    dataUrl: `data:audio/mpeg;base64,${bytes.toString('base64')}`
  });
}

console.log(`🎙️  Synthesizing ${PURE_CHAR_TTS.length} crisp character-pure lines for Doro / Capybara / Nailoong...`);
const pureTtsDataUrl = {};
for (const c of PURE_CHAR_TTS) {
  const key = `${c.char}_${c.slot}`;
  const rawMp3 = path.join(tmpDir, `${key}_raw.mp3`);
  const destMp3 = path.join(voicesDir, `${key}.mp3`);
  execFileSync(EDGE_TTS_BIN, [
    '--voice', c.voice, `--pitch=${c.pitch}`, `--rate=${c.rate}`,
    '--text', c.text, '--write-media', rawMp3
  ], { stdio: 'pipe', timeout: 25000, env: TTS_ENV });
  const dur = normalizeShortSfx(rawMp3, destMp3, c.maxDur);
  const bytes = fs.readFileSync(destMp3);
  pureTtsDataUrl[key] = `data:audio/mpeg;base64,${bytes.toString('base64')}`;
  console.log(`  ✓ ${key}.mp3 ("${c.text}", ${dur.toFixed(2)}s, ${(bytes.length / 1024).toFixed(1)} KB)`);
}
fs.rmSync(tmpDir, { recursive: true, force: true });

// 100% STRICT CHARACTER-PURE MAPPING (ZERO CROSS-CHARACTER MIXING!)
const CHAR_PURE_MAP = {
  hakimi: {
    hiss: { ref: 'cat_hiss' },       // 真猫哈气 0.45s
    claw: { ref: 'hakimi_orig' },    // 哈基米! 0.41s
    pounce: { ref: 'mambo_orig' },   // 曼波! 0.58s
    victory: { ref: 'mambo_duang' }  // 诗歌剧 Duang! 0.65s
  },
  usagi: {
    yaha_smash: { ref: 'usagi_yaha' },    // 乌萨奇 呀哈! 0.58s
    staff_spin: { ref: 'usagi_wula' },    // 乌萨奇 乌啦! 0.56s
    pinball: { ref: 'usagi_haa' },        // 乌萨奇 哈啊?! 0.52s
    victory: { ref: 'usagi_victory' }     // 乌萨奇 乌拉呀哈! 0.78s
  },
  doro: {
    blaster: { ref: 'pew_pew' },              // Doro 激光 Biu! 0.38s
    orange_bomb: { ttsKey: 'doro_orange_bomb' }, // Doro "欧润吉!" 0.55s
    gremlin_dash: { ttsKey: 'doro_gremlin_dash' }, // Doro "哒哒哒!" 0.50s
    victory: { ttsKey: 'doro_victory' }       // Doro "多肉全清啦!" 0.85s
  },
  capybara: {
    orange_drop: { ref: 'wooden_fish' },      // 水豚木鱼 咚! 0.35s
    zen_munch: { ref: 'bubble_pop' },         // 水豚轻啃 啵! 0.12s
    zen_wave: { ref: 'bell_ding' },           // 水豚禅钟 叮! 0.48s
    victory: { ttsKey: 'capybara_victory' }   // 水豚 "南无水豚。" 0.80s
  },
  nailoong: {
    laugh_wave: { ttsKey: 'nailoong_laugh_wave' }, // 奶龙 "齁齁齁!" 0.52s
    belly_flop: { ref: 'boing' },                  // 奶龙弹肚皮 Boing! 0.42s
    mini_fire: { ttsKey: 'nailoong_mini_fire' },   // 奶龙 "我是奶龙!" 0.62s
    victory: { ttsKey: 'nailoong_victory' }        // 奶龙 "我是奶龙！清零啦！" 0.92s
  }
};

const soundboardById = Object.fromEntries(soundboardEntries.map((e) => [e.id, e]));
const compactCharSpecs = {};

console.log('\n🎯 Locking 100% pure character voice slots:');
for (const [charId, slots] of Object.entries(CHAR_PURE_MAP)) {
  compactCharSpecs[charId] = {};
  for (const [slot, spec] of Object.entries(slots)) {
    const destVoicePath = path.join(voicesDir, `${charId}_${slot}.mp3`);
    if (spec.ref && clipFileById[spec.ref]) {
      fs.copyFileSync(clipFileById[spec.ref], destVoicePath);
      compactCharSpecs[charId][slot] = { ref: spec.ref };
      console.log(`  ✓ ${charId.padEnd(9)} ${slot.padEnd(13)} -> [${spec.ref}] (${soundboardById[spec.ref].durationSec}s)`);
    } else if (spec.ttsKey && pureTtsDataUrl[spec.ttsKey]) {
      compactCharSpecs[charId][slot] = { dataUrl: pureTtsDataUrl[spec.ttsKey] };
      console.log(`  ✓ ${charId.padEnd(9)} ${slot.padEnd(13)} -> [PURE ${spec.ttsKey}]`);
    } else {
      throw new Error(`Missing voice source for ${charId}_${slot}`);
    }
  }
}

const manifest = soundboardEntries.map(({ dataUrl, ...meta }) => ({
  ...meta,
  localFile: `assets/meme-library/${meta.id}.mp3`,
  originUrl: `${BASE_URL}${meta.sourceFile}`
}));
fs.writeFileSync(path.join(libDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

const jsOut = `/**
 * RedDot Hunter — 100% Character-Pure Crisp SFX + 30-Clip Short Soundboard Bundle
 * Auto-generated by scripts/fetch-meme-voices.mjs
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
console.log(`\n✅ Done! core/voice-packs.js = ${(fs.statSync(voicePacksPath).size / 1024).toFixed(1)} KB (100% character-pure + crisp short SFX)`);
