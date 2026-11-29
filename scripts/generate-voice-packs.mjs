#!/usr/bin/env node
/**
 * RedDot Hunter — Built-in Kichiku Meme Voice Pack Generator
 * Generates 20 punchy, expressive Chinese meme voice clips (.mp3) using Edge Neural TTS
 * (falling back to macOS `say` if offline) + FFmpeg kichiku EQ/echo/limiter mastering,
 * and bundles them into core/voice-packs.js for zero-setup playback across Demo, Extension, macOS & Electron.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'assets/voices');
const tmpDir = path.join(outDir, '_tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const EDGE_TTS_BIN = fs.existsSync('/Users/a1111/.sound-skills/venv/bin/edge-tts')
  ? '/Users/a1111/.sound-skills/venv/bin/edge-tts'
  : fs.existsSync('/Users/a1111/JJYB_venv/bin/edge-tts')
  ? '/Users/a1111/JJYB_venv/bin/edge-tts'
  : 'edge-tts';

const TTS_ENV = {
  ...process.env,
  HTTP_PROXY: process.env.HTTP_PROXY || 'http://127.0.0.1:7897',
  HTTPS_PROXY: process.env.HTTPS_PROXY || 'http://127.0.0.1:7897'
};

const CLIPS = [
  // === 1. 哈基米 · 圆头耄耋 ===
  {
    char: 'hakimi',
    slot: 'hiss',
    voice: 'zh-CN-XiaoyiNeural',
    pitch: '+22Hz',
    rate: '+26%',
    text: '哈！红点受死！',
    filter: 'highpass=f=220,equalizer=f=2800:t=q:w=1.4:g=4.5,aecho=0.8:0.5:38:0.22'
  },
  {
    char: 'hakimi',
    slot: 'claw',
    voice: 'zh-CN-XiaoyiNeural',
    pitch: '+18Hz',
    rate: '+32%',
    text: '哈、哈、哈基米！无影猫爪！',
    filter: 'highpass=f=180,equalizer=f=2400:t=q:w=1.4:g=3.5'
  },
  {
    char: 'hakimi',
    slot: 'pounce',
    voice: 'zh-CN-XiaoyiNeural',
    pitch: '+16Hz',
    rate: '+25%',
    text: '曼波！重拳出击！',
    filter: 'highpass=f=160,aecho=0.82:0.55:45:0.2'
  },
  {
    char: 'hakimi',
    slot: 'victory',
    voice: 'zh-CN-XiaoyiNeural',
    pitch: '+14Hz',
    rate: '+20%',
    text: '哈基米南北绿豆，曼波！红点全部清零！',
    filter: 'highpass=f=150,aecho=0.85:0.58:55:0.2'
  },

  // === 2. 乌萨奇 · 兔哥 ===
  {
    char: 'usagi',
    slot: 'yaha_smash',
    voice: 'zh-CN-YunxiaNeural',
    pitch: '+30Hz',
    rate: '+26%',
    text: '呀哈！',
    filter: 'highpass=f=220,equalizer=f=3000:t=q:w=1.4:g=4'
  },
  {
    char: 'usagi',
    slot: 'staff_spin',
    voice: 'zh-CN-YunxiaNeural',
    pitch: '+28Hz',
    rate: '+34%',
    text: '乌啦啦啦！讨伐开始！',
    filter: 'highpass=f=200,aecho=0.8:0.5:40:0.22'
  },
  {
    char: 'usagi',
    slot: 'pinball',
    voice: 'zh-CN-YunxiaNeural',
    pitch: '+26Hz',
    rate: '+24%',
    text: '哈啊？！起飞！',
    filter: 'highpass=f=200'
  },
  {
    char: 'usagi',
    slot: 'victory',
    voice: 'zh-CN-YunxiaNeural',
    pitch: '+26Hz',
    rate: '+22%',
    text: '呀哈！全员讨伐完毕！',
    filter: 'highpass=f=180,aecho=0.85:0.55:48:0.2'
  },

  // === 3. Doro · 粉色暴走兽 ===
  {
    char: 'doro',
    slot: 'blaster',
    voice: 'zh-CN-XiaoxiaoNeural',
    pitch: '+16Hz',
    rate: '+28%',
    text: '物理超度！biu biu！',
    filter: 'highpass=f=180,flanger=delay=2:depth=1.8:speed=4'
  },
  {
    char: 'doro',
    slot: 'orange_bomb',
    voice: 'zh-CN-XiaoxiaoNeural',
    pitch: '+18Hz',
    rate: '+22%',
    text: '吃我一颗欧润吉！',
    filter: 'highpass=f=180'
  },
  {
    char: 'doro',
    slot: 'gremlin_dash',
    voice: 'zh-CN-XiaoxiaoNeural',
    pitch: '+20Hz',
    rate: '+36%',
    text: '哒哒哒哒哒！',
    filter: 'highpass=f=200'
  },
  {
    char: 'doro',
    slot: 'victory',
    voice: 'zh-CN-XiaoxiaoNeural',
    pitch: '+14Hz',
    rate: '+18%',
    text: '多肉已经帮你全清啦！',
    filter: 'highpass=f=160,aecho=0.85:0.55:50:0.18'
  },

  // === 4. 卡皮巴拉 · 佛系水豚 ===
  {
    char: 'capybara',
    slot: 'orange_drop',
    voice: 'zh-CN-YunyangNeural',
    pitch: '-14Hz',
    rate: '-18%',
    text: '咚，橘子制裁。',
    filter: 'lowpass=f=5500,aecho=0.8:0.65:80:0.28'
  },
  {
    char: 'capybara',
    slot: 'zen_munch',
    voice: 'zh-CN-YunyangNeural',
    pitch: '-12Hz',
    rate: '-15%',
    text: '嚼嚼嚼。',
    filter: 'lowpass=f=5500'
  },
  {
    char: 'capybara',
    slot: 'zen_wave',
    voice: 'zh-CN-YunyangNeural',
    pitch: '-14Hz',
    rate: '-20%',
    text: '情绪稳定，爱谁谁。',
    filter: 'lowpass=f=5500,aecho=0.8:0.7:95:0.32'
  },
  {
    char: 'capybara',
    slot: 'victory',
    voice: 'zh-CN-YunyangNeural',
    pitch: '-14Hz',
    rate: '-16%',
    text: '红点归零，南无水豚。',
    filter: 'lowpass=f=5500,aecho=0.82:0.68:90:0.3'
  },

  // === 5. 奶龙 · 抽象显眼包 ===
  {
    char: 'nailoong',
    slot: 'laugh_wave',
    voice: 'zh-CN-YunxiNeural',
    pitch: '+12Hz',
    rate: '+22%',
    text: '齁齁齁齁！',
    filter: 'equalizer=f=320:t=q:w=1.2:g=4,aecho=0.8:0.55:48:0.22'
  },
  {
    char: 'nailoong',
    slot: 'belly_flop',
    voice: 'zh-CN-YunxiNeural',
    pitch: '+10Hz',
    rate: '+20%',
    text: '我是奶龙！Duang！',
    filter: 'equalizer=f=350:t=q:w=1.2:g=3'
  },
  {
    char: 'nailoong',
    slot: 'mini_fire',
    voice: 'zh-CN-YunxiNeural',
    pitch: '+14Hz',
    rate: '+24%',
    text: '看我迷你龙息！',
    filter: 'highpass=f=150'
  },
  {
    char: 'nailoong',
    slot: 'victory',
    voice: 'zh-CN-YunxiNeural',
    pitch: '+10Hz',
    rate: '+18%',
    text: '我是奶龙！红点全都没啦！',
    filter: 'equalizer=f=320:t=q:w=1.2:g=3,aecho=0.82:0.55:50:0.2'
  }
];

let sayVoices = '';
try {
  sayVoices = execFileSync('say', ['-v', '?'], { encoding: 'utf8' });
} catch (_) {}

function pickMacVoice(candidates) {
  for (const v of candidates) {
    if (sayVoices.includes(v)) return v;
  }
  return 'Meijia';
}

const MAC_VOICE_BY_CHAR = {
  hakimi: { voice: pickMacVoice(['Tingting', 'Meijia', 'Flo (中文（中国大陆）)']), rate: 255, pitchMul: 1.32 },
  usagi: { voice: pickMacVoice(['Meijia', 'Sandy (中文（中国大陆）)']), rate: 275, pitchMul: 1.44 },
  doro: { voice: pickMacVoice(['Meijia', 'Flo (中文（中国大陆）)']), rate: 265, pitchMul: 1.28 },
  capybara: { voice: pickMacVoice(['Reed (中文（中国大陆）)', 'Eddy (中文（中国大陆）)', 'Meijia']), rate: 175, pitchMul: 0.86 },
  nailoong: { voice: pickMacVoice(['Rocko (中文（中国大陆）)', 'Eddy (中文（中国大陆）)', 'Meijia']), rate: 240, pitchMul: 1.12 }
};

let edgeDisabled = false;

function synthesizeRaw(clip, rawPath) {
  if (!edgeDisabled) {
    try {
      execFileSync(
        EDGE_TTS_BIN,
        [
          '--voice', clip.voice,
          `--pitch=${clip.pitch}`,
          `--rate=${clip.rate}`,
          '--text', clip.text,
          '--write-media', rawPath
        ],
        { stdio: 'pipe', timeout: 20000, env: TTS_ENV }
      );
      if (fs.existsSync(rawPath) && fs.statSync(rawPath).size > 1200) {
        return { usedMac: false, pitchMul: 1.0 };
      }
    } catch (_) {
      edgeDisabled = true;
      console.log('ℹ️  Edge TTS unavailable (403/offline), seamlessly using macOS native Chinese TTS + FFmpeg kichiku DSP...');
    }
  }

  const mac = MAC_VOICE_BY_CHAR[clip.char] || MAC_VOICE_BY_CHAR.hakimi;
  const aiffPath = rawPath.replace(/\.mp3$/, '.aiff');
  execFileSync('say', ['-v', mac.voice, '-r', String(mac.rate), '-o', aiffPath, clip.text], { timeout: 20000 });
  const durStr = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', aiffPath],
    { encoding: 'utf8' }
  ).trim();
  const dur = parseFloat(durStr) || 0;
  if (dur < 0.08) {
    throw new Error(`macOS say produced empty audio (${dur}s) for ${clip.char}_${clip.slot}`);
  }
  fs.renameSync(aiffPath, rawPath);
  return { usedMac: true, pitchMul: mac.pitchMul };
}

const voiceMap = {};
let totalBytes = 0;

for (const c of CLIPS) {
  const key = `${c.char}_${c.slot}`;
  const rawPath = path.join(tmpDir, `${key}_raw.mp3`);
  const mp3Path = path.join(outDir, `${key}.mp3`);

  const meta = synthesizeRaw(c, rawPath);
  const pitchChain = meta.usedMac
    ? `asetrate=24000*${meta.pitchMul},aresample=24000,atempo=${(1 / Math.max(0.7, Math.min(1.45, meta.pitchMul))).toFixed(3)},`
    : '';
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel', 'error',
    '-i', rawPath,
    '-af', `aresample=24000,${pitchChain}silenceremove=start_periods=1:start_silence=0.015:start_threshold=-40dB:detection=peak,${c.filter},volume=1.55,alimiter=limit=0.94`,
    '-ar', '24000',
    '-ac', '1',
    '-c:a', 'libmp3lame',
    '-b:a', '48k',
    mp3Path
  ]);

  const bytes = fs.readFileSync(mp3Path);
  const dur = parseFloat(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', mp3Path], { encoding: 'utf8' }).trim()
  ) || 0;
  if (bytes.length < 700 || dur < 0.08) {
    throw new Error(`Processed MP3 invalid (${bytes.length}B, ${dur}s) for ${key}`);
  }
  totalBytes += bytes.length;
  voiceMap[c.char] = voiceMap[c.char] || {};
  voiceMap[c.char][c.slot] = `data:audio/mpeg;base64,${bytes.toString('base64')}`;
  console.log(`  ✓ ${key}.mp3 (${(bytes.length / 1024).toFixed(1)} KB, ${dur.toFixed(2)}s)`);
}

fs.rmSync(tmpDir, { recursive: true, force: true });

const jsOut = `/**
 * RedDot Hunter — Built-in Kichiku Meme Voice Pack Bundle
 * Auto-generated by scripts/generate-voice-packs.mjs (${CLIPS.length} clips, ${(totalBytes / 1024).toFixed(1)} KB total)
 */
(function (root) {
  const NS = (root.RedDotHunterCore = root.RedDotHunterCore || {});
  NS.BUILTIN_VOICE_PACKS = ${JSON.stringify(voiceMap)};
})(typeof window !== 'undefined' ? window : globalThis);
`;

fs.writeFileSync(path.join(rootDir, 'core/voice-packs.js'), jsOut, 'utf8');
console.log(`✅ Generated ${CLIPS.length} expressive kichiku voice clips (${(totalBytes / 1024).toFixed(1)} KB raw MP3) -> core/voice-packs.js`);
