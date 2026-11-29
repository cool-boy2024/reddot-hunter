#!/usr/bin/env python3
"""
RedDot Hunter — Bilibili 1080p 60fps Promo Video Master Audio Pipeline
Follows video-director-sop Stage 7 & audio-mixing skill:
  1. Synthesizes crisp Chinese Bilibili narration phrases (per-scene synced timestamps -> scenes.json & subtitles.srt)
  2. Composes an original 120 BPM upbeat groove BGM stem offline in Python (kick, snare, hi-hat, warm bass, bright plucks)
  3. Renders beat-synced procedural Foley SFX (risers, whooshes, sub-impacts, ascending pentatonic shatter pops)
  4. Layers real character Kichiku voice pack cameos (assets/voices/*.mp3) right on exact hit frames!
  5. Ducks BGM cleanly under voiceover, mixes with headroom, and applies two-pass FFmpeg loudnorm
     to -16.0 LUFS-I / <= -1.0 dBTP @ 48 kHz stereo, then verifies with ebur128 + ffprobe!
"""

import json
import math
import os
import re
import struct
import subprocess
import wave
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
AUDIO_DIR = BASE_DIR / "audio"
VO_DIR = AUDIO_DIR / "vo"
VOICES_DIR = ROOT_DIR / "assets" / "voices"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)
VO_DIR.mkdir(parents=True, exist_ok=True)

SR = 48000
BPM = 120.0
BEAT = 60.0 / BPM  # 0.500s

# Narrative beats following Curiosity Hook -> Contrast/Escalation -> Cognitive Closure
SCENES_SPEC = [
    {
        "id": 1,
        "code": "01 // HOOK",
        "title": "强迫症噩梦：满屏未读小红点",
        "accent": "#fb7299",
        "padBefore": 0.45,
        "padAfter": 0.75,
        "cameos": [
            {"file": "hakimi_hiss.mp3", "offsetFromEnd": -0.95, "gainDb": -1.5}
        ],
        "phrases": [
            {
                "text": "打开B站看到满屏未读小红点，强迫症是不是瞬间血压拉满？",
                "subtitle": "满屏未读小红点，强迫症瞬间血压拉满？",
                "highlight": "满屏未读小红点",
                "rate": 245,
                "pauseAfter": 0.14
            },
            {
                "text": "别再一个一个手点了！直接召唤哈基米破屏出击！",
                "subtitle": "别再手点了！召唤哈基米破屏出击！",
                "highlight": "哈基米破屏出击",
                "rate": 255,
                "pauseAfter": 0.10
            }
        ]
    },
    {
        "id": 2,
        "code": "02 // AUTO HUNT",
        "title": "智能上下滚动追击 · 连招清零",
        "accent": "#f59e0b",
        "padBefore": 0.25,
        "padAfter": 0.65,
        "cameos": [
            {"file": "hakimi_claw.mp3", "offsetFromStart": 1.15, "gainDb": -4.0},
            {"file": "hakimi_pounce.mp3", "offsetFromStart": 4.2, "gainDb": -3.5}
        ],
        "phrases": [
            {
                "text": "这就是我开源的红点终结者，自动侦测当前屏、上方和下方隐藏的全部未读。",
                "subtitle": "自动侦测 当前屏 + 上方 + 下方 全部隐藏未读",
                "highlight": "上方 + 下方",
                "rate": 245,
                "pauseAfter": 0.15
            },
            {
                "text": "飞机耳变身圆头耄耋，哈气音波、无影猫爪、战神飞扑一套连招，双向滚轮追击直接清到零！",
                "subtitle": "哈气音波 · 无影猫爪 · 双向滚动追击直接清零！",
                "highlight": "双向滚动追击",
                "rate": 250,
                "pauseAfter": 0.10
            }
        ]
    },
    {
        "id": 3,
        "code": "03 // ROSTER & VOICE",
        "title": "五大热梗角色 + 鬼畜配音音频包",
        "accent": "#facc15",
        "padBefore": 0.25,
        "padAfter": 0.70,
        "cameos": [
            {"file": "usagi_yaha_smash.mp3", "offsetFromStart": 1.5, "gainDb": -2.5},
            {"file": "doro_blaster.mp3", "offsetFromStart": 3.2, "gainDb": -3.0},
            {"file": "capybara_zen_wave.mp3", "offsetFromStart": 4.8, "gainDb": -3.0}
        ],
        "phrases": [
            {
                "text": "不止哈基米！还内置乌萨奇讨伐棒、多肉物理超度、佛系卡皮巴拉和显眼包奶龙。",
                "subtitle": "五大热梗角色齐聚：哈基米 / 乌萨奇 / Doro / 卡皮巴拉 / 奶龙",
                "highlight": "五大热梗角色",
                "rate": 248,
                "pauseAfter": 0.14
            },
            {
                "text": "全部自带鬼畜配音包和递增清点音效，也能一键导入你自己的配音文件！",
                "subtitle": "内置鬼畜配音包 + 五声音阶连击音效 · 支持导入音频",
                "highlight": "内置鬼畜配音包",
                "rate": 250,
                "pauseAfter": 0.10
            }
        ]
    },
    {
        "id": 4,
        "code": "04 // CUSTOM GIF",
        "title": "自定义图片 / 动态 GIF 角色上传",
        "accent": "#f472b6",
        "padBefore": 0.25,
        "padAfter": 0.55,
        "cameos": [],
        "phrases": [
            {
                "text": "想让你家主子或者最爱的表情包上场？直接拖入透明图片或动态GIF。",
                "subtitle": "拖入任意 PNG / 动态 GIF，一秒化身专属清点战神",
                "highlight": "PNG / 动态 GIF",
                "rate": 245,
                "pauseAfter": 0.12
            },
            {
                "text": "原生逐帧流畅播放，浏览器扩展和桌面端全部通用！",
                "subtitle": "动图原生逐帧流畅播放 · 四端本地持久化保存",
                "highlight": "原生逐帧流畅播放",
                "rate": 248,
                "pauseAfter": 0.08
            }
        ]
    },
    {
        "id": 5,
        "code": "05 // CROSS-PLATFORM",
        "title": "全平台覆盖 · 桌面端多轮滚轮追击",
        "accent": "#38bdf8",
        "padBefore": 0.25,
        "padAfter": 0.60,
        "cameos": [],
        "phrases": [
            {
                "text": "不止网页端浏览器扩展，还原生适配了桌面透明浮层，覆盖B站客户端、微信和钉钉。",
                "subtitle": "Chrome 扩展 + macOS 原生浮层 + Electron 跨平台桌面端",
                "highlight": "macOS + Electron 桌面端",
                "rate": 245,
                "pauseAfter": 0.14
            },
            {
                "text": "自动避开窗口关闭键，多轮上下滚轮追击直到清零，随时按ESC一键急停！",
                "subtitle": "防误触红绿灯 · 多轮上下自动滚轮直到清零 · ESC 急停",
                "highlight": "多轮上下自动滚轮",
                "rate": 248,
                "pauseAfter": 0.10
            }
        ]
    },
    {
        "id": 6,
        "code": "06 // OPEN SOURCE",
        "title": "完全开源免费 · 强迫症彻底治愈",
        "accent": "#34d399",
        "padBefore": 0.25,
        "padAfter": 1.65,
        "cameos": [
            {"file": "hakimi_victory.mp3", "offsetFromStart": 2.1, "gainDb": -2.0}
        ],
        "phrases": [
            {
                "text": "项目代码已经全部开源在GitHub，强迫症小伙伴快去试试，一键还你清爽桌面！",
                "subtitle": "GitHub 开源免费 · 点赞三连，一键治愈你的红点强迫症！",
                "highlight": "GitHub 开源免费",
                "rate": 240,
                "pauseAfter": 0.15
            }
        ]
    }
]


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        text=True
    ).strip()
    return float(out)


def pick_narrator_voice() -> str:
    out = subprocess.check_output(["say", "-v", "?"], text=True)
    for candidate in ["Tingting", "Meijia", "Flo (中文（中国大陆）)", "Eddy (中文（中国大陆）)"]:
        if candidate in out:
            return candidate
    return "Meijia"


def synthesize_vo_clip(text: str, rate: int, voice: str, out_wav: Path) -> float:
    if out_wav.exists() and out_wav.stat().st_size > 4000:
        existing_dur = probe_duration(out_wav)
        if existing_dur > 0.3:
            return existing_dur
    aiff = out_wav.with_suffix(".aiff")
    subprocess.run(["say", "-v", voice, "-r", str(rate), "-o", str(aiff), text], check=True)
    dur = probe_duration(aiff)
    if dur < 0.1:
        raise RuntimeError(f"macOS say produced empty audio ({dur}s) for: {text}")

    # Broadcast crisp voice EQ + gentle compression + silence trim
    af = (
        f"aresample={SR},"
        "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-40dB:detection=peak,"
        "areverse,silenceremove=start_periods=1:start_silence=0.04:start_threshold=-40dB:detection=peak,areverse,"
        "highpass=f=95,"
        "equalizer=f=320:t=q:w=1.2:g=-1.8,"
        "equalizer=f=3100:t=q:w=1.4:g=2.6,"
        "acompressor=threshold=-18dB:ratio=2.4:attack=8:release=110:makeup=3,"
        "alimiter=limit=0.92"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(aiff), "-af", af, "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", str(out_wav)],
        check=True
    )
    aiff.unlink(missing_ok=True)
    return probe_duration(out_wav)


def format_srt_time(sec: float) -> str:
    ms = int(round(max(0.0, sec) * 1000))
    h = ms // 3600000
    m = (ms % 3600000) // 60000
    s = (ms % 60000) // 1000
    rem = ms % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{rem:03d}"


def write_stereo_wav(path: Path, left: list, right: list):
    n = min(len(left), len(right))
    raw = bytearray(n * 4)
    for i in range(n):
        lv = max(-1.0, min(1.0, left[i]))
        rv = max(-1.0, min(1.0, right[i]))
        struct.pack_into("<hh", raw, i * 4, int(lv * 32767), int(rv * 32767))
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(raw)


def generate_bgm_stem(total_sec: float, out_wav: Path):
    """Compose an original 120 BPM energetic indie-tech groove BGM (zero external loops)."""
    n = int(math.ceil(total_sec * SR))
    L = [0.0] * n
    R = [0.0] * n

    # Chord progression in C major / A minor (uplifting Bilibili tech-showcase vibe):
    # Fmaj7 -> G6 -> Em7 -> Am7 (4 beats each, 16-beat loop = 8.0s)
    chords = [
        [174.61, 220.00, 261.63, 329.63],  # Fmaj7
        [196.00, 246.94, 293.66, 329.63],  # G6
        [164.81, 196.00, 246.94, 293.66],  # Em7
        [220.00, 261.63, 329.63, 392.00],  # Am7
    ]
    bass_roots = [87.31, 98.00, 82.41, 110.00]
    arp_notes = [523.25, 659.25, 783.99, 880.00, 1046.50, 783.99, 659.25, 587.33]

    total_beats = int(math.ceil(total_sec / BEAT))
    rng_state = 1337

    def rand_noise():
        nonlocal rng_state
        rng_state = (1664525 * rng_state + 1013904223) & 0xFFFFFFFF
        return (rng_state / 0xFFFFFFFF) * 2.0 - 1.0

    # 1. Drums & Bass on 120 BPM grid
    for b in range(total_beats):
        t0 = b * BEAT
        s0 = int(t0 * SR)
        bar_idx = (b // 4) % 4
        beat_in_bar = b % 4

        # Kick on beats 0, 2 (and syncopated 3.5)
        kick_offsets = [0.0] if beat_in_bar in (0, 2) else ([0.25] if beat_in_bar == 3 else [])
        for ko in kick_offsets:
            ks = int((t0 + ko) * SR)
            klen = int(0.18 * SR)
            for i in range(klen):
                idx = ks + i
                if idx >= n:
                    break
                ti = i / SR
                freq = 48.0 + 115.0 * math.exp(-ti * 34.0)
                env = math.exp(-ti * 18.0)
                sig = math.sin(2.0 * math.pi * freq * ti) * env * 0.36
                L[idx] += sig
                R[idx] += sig

        # Crisp snare/clap on beats 1, 3
        if beat_in_bar in (1, 3):
            slen = int(0.13 * SR)
            for i in range(slen):
                idx = s0 + i
                if idx >= n:
                    break
                ti = i / SR
                env = math.exp(-ti * 26.0)
                snap = math.sin(2.0 * math.pi * 210.0 * ti) * math.exp(-ti * 45.0) * 0.18
                noise = rand_noise() * env * 0.16
                L[idx] += snap + noise * 0.95
                R[idx] += snap + noise * 1.05

        # Off-beat crisp hi-hat (every 8th note)
        for sub in (0, 1):
            hs = int((t0 + sub * (BEAT / 2.0)) * SR)
            hlen = int(0.045 * SR)
            amp = 0.055 if sub == 0 else 0.085
            for i in range(hlen):
                idx = hs + i
                if idx >= n:
                    break
                ti = i / SR
                env = math.exp(-ti * 90.0)
                sig = rand_noise() * env * amp
                L[idx] += sig * (0.85 if sub else 1.1)
                R[idx] += sig * (1.15 if sub else 0.9)

        # Warm bouncy bassline (8th-note groove)
        root = bass_roots[bar_idx]
        for sub in (0, 1):
            bs = int((t0 + sub * (BEAT / 2.0)) * SR)
            blen = int(0.22 * SR)
            bfreq = root * (1.0 if sub == 0 else 1.5 if beat_in_bar == 3 else 1.0)
            for i in range(blen):
                idx = bs + i
                if idx >= n:
                    break
                ti = i / SR
                env = min(1.0, ti / 0.008) * math.exp(-ti * 9.5)
                sig = (0.72 * math.sin(2 * math.pi * bfreq * ti) + 0.28 * math.sin(4 * math.pi * bfreq * ti)) * env * 0.22
                L[idx] += sig
                R[idx] += sig

        # Soft electric piano chord pad at bar start
        if beat_in_bar == 0:
            clen = int((BEAT * 3.9) * SR)
            chord = chords[bar_idx]
            for i in range(clen):
                idx = s0 + i
                if idx >= n:
                    break
                ti = i / SR
                env = min(1.0, ti / 0.06) * math.exp(-ti * 0.9)
                val = 0.0
                for nf in chord:
                    val += math.sin(2.0 * math.pi * nf * ti) * 0.048
                L[idx] += val * env
                R[idx] += val * env

        # Playful stereo pentatonic pluck arpeggio (16th/8th sparkle)
        for sub in (0, 1):
            ps = int((t0 + sub * (BEAT / 2.0)) * SR)
            plen = int(0.16 * SR)
            pfreq = arp_notes[(b * 2 + sub) % len(arp_notes)]
            pan = 0.35 if ((b + sub) % 2 == 0) else 0.65
            for i in range(plen):
                idx = ps + i
                if idx >= n:
                    break
                ti = i / SR
                env = min(1.0, ti / 0.005) * math.exp(-ti * 18.0)
                sig = (math.sin(2 * math.pi * pfreq * ti) + 0.3 * math.sin(6 * math.pi * pfreq * ti)) * env * 0.095
                L[idx] += sig * (1.0 - pan * 0.45)
                R[idx] += sig * (0.55 + pan * 0.45)

    # Smooth intro fade-in & outro fade-out
    fi = int(0.35 * SR)
    fo = int(1.2 * SR)
    for i in range(min(fi, n)):
        g = i / fi
        L[i] *= g
        R[i] *= g
    for i in range(min(fo, n)):
        idx = n - 1 - i
        g = i / fo
        L[idx] *= g
        R[idx] *= g

    write_stereo_wav(out_wav, L, R)


def generate_sfx_stem(total_sec: float, scenes_meta: list, out_wav: Path):
    """Synthesize frame-synced impacts, whoosh transitions, and ascending pentatonic red-dot shatter pops."""
    n = int(math.ceil(total_sec * SR))
    L = [0.0] * n
    R = [0.0] * n
    rng_state = 98765

    def rand_n():
        nonlocal rng_state
        rng_state = (1664525 * rng_state + 1013904223) & 0xFFFFFFFF
        return (rng_state / 0xFFFFFFFF) * 2.0 - 1.0

    def add_whoosh(t_center: float, dur: float = 0.28, amp: float = 0.28):
        s0 = max(0, int((t_center - dur * 0.5) * SR))
        length = int(dur * SR)
        lp = 0.0
        for i in range(length):
            idx = s0 + i
            if idx >= n:
                break
            p = i / length
            env = math.sin(math.pi * p) ** 1.4
            alpha = 0.04 + 0.35 * math.sin(math.pi * p)
            lp = lp + alpha * (rand_n() - lp)
            sig = lp * env * amp
            L[idx] += sig * (1.1 - 0.3 * p)
            R[idx] += sig * (0.8 + 0.3 * p)

    def add_sub_impact(t_hit: float, amp: float = 0.42):
        s0 = max(0, int(t_hit * SR))
        length = int(0.32 * SR)
        for i in range(length):
            idx = s0 + i
            if idx >= n:
                break
            ti = i / SR
            f = 130.0 * math.exp(-ti * 16.0) + 42.0
            env = math.exp(-ti * 10.5)
            sig = math.sin(2.0 * math.pi * f * ti) * env * amp
            L[idx] += sig
            R[idx] += sig

    def add_pop(t_hit: float, combo_idx: int, amp: float = 0.30):
        penta = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0]
        freq = penta[min(combo_idx, len(penta) - 1)]
        s0 = max(0, int(t_hit * SR))
        length = int(0.18 * SR)
        for i in range(length):
            idx = s0 + i
            if idx >= n:
                break
            ti = i / SR
            env = math.exp(-ti * 22.0)
            sig = (math.sin(2 * math.pi * freq * ti) + 0.35 * math.sin(4 * math.pi * freq * ti)) * env * amp
            L[idx] += sig
            R[idx] += sig

    # Scene boundary whooshes + hits
    for sc in scenes_meta:
        sid = sc["id"]
        st = sc["startSec"]
        dur = sc["durationSec"]
        if sid > 1:
            add_whoosh(st, 0.30, 0.28)
            add_sub_impact(st + 0.04, 0.34)
        if sid == 1:
            # Dramatic smash-in at ~65% of Hook
            hit_t = st + dur * 0.64
            add_whoosh(hit_t - 0.14, 0.25, 0.32)
            add_sub_impact(hit_t, 0.48)
            add_pop(hit_t + 0.03, 5, 0.36)
        elif sid == 2:
            # 10 rapid ascending pentatonic combo shatter pops during auto-hunt showcase!
            for k in range(10):
                pt = st + 0.55 + k * ((dur - 1.15) / 10.0)
                add_pop(pt, k, 0.28)
        elif sid == 3:
            # 5 character spotlights
            for k in range(5):
                pt = st + 0.45 + k * ((dur - 0.9) / 5.0)
                add_pop(pt, k + 2, 0.22)
        elif sid == 4:
            # GIF drop-in pop + 3 laser clears
            add_sub_impact(st + 0.9, 0.32)
            for k in range(3):
                add_pop(st + 1.8 + k * 0.65, k + 4, 0.26)
        elif sid == 6:
            # Finale triumph chime chord
            ft = st + 0.5
            for idx, freq in enumerate([523.25, 659.25, 783.99, 1046.5]):
                add_pop(ft + idx * 0.08, idx * 2 + 1, 0.24)

    write_stereo_wav(out_wav, L, R)


def measure_loudness(path: Path) -> dict:
    proc = subprocess.run(
        [
            "ffmpeg", "-i", str(path),
            "-af", "loudnorm=I=-16:TP=-1.0:LRA=11:print_format=json",
            "-f", "null", "-"
        ],
        capture_output=True, text=True
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", proc.stderr, re.S)
    if not m:
        raise RuntimeError(f"Could not parse loudnorm JSON from:\n{proc.stderr[-600:]}")
    return json.loads(m.group(0))


def main():
    voice = pick_narrator_voice()
    print(f"[audio] Using narrator voice: {voice}")

    cursor = 0.0
    scenes_meta = []
    vo_events = []
    cameo_events = []
    srt_entries = []
    srt_idx = 1

    for sc in SCENES_SPEC:
        scene_start = cursor
        cursor += sc["padBefore"]
        phrases_out = []

        for pi, ph in enumerate(sc["phrases"]):
            key = f"s{sc['id']:02d}_p{pi:02d}"
            wav_path = VO_DIR / f"{key}.wav"
            dur = synthesize_vo_clip(ph["text"], ph["rate"], voice, wav_path)
            p_start = cursor
            p_end = p_start + dur
            vo_events.append({"path": wav_path, "start": p_start, "dur": dur})
            phrases_out.append({
                "key": key,
                "subtitle": ph["subtitle"],
                "highlight": ph["highlight"],
                "startSec": round(p_start, 3),
                "endSec": round(p_end, 3),
                "durationSec": round(dur, 3)
            })
            srt_entries.append((srt_idx, p_start, p_end, ph["subtitle"]))
            srt_idx += 1
            cursor = p_end + ph["pauseAfter"]

        cursor += sc["padAfter"]
        scene_end = cursor
        scene_dur = scene_end - scene_start

        for cm in sc.get("cameos", []):
            c_path = VOICES_DIR / cm["file"]
            if c_path.exists():
                if "offsetFromEnd" in cm:
                    t_c = max(scene_start + 0.1, scene_end + cm["offsetFromEnd"])
                else:
                    t_c = scene_start + cm.get("offsetFromStart", 0.5)
                cameo_events.append({"path": c_path, "start": t_c, "gainDb": cm.get("gainDb", -3.0)})

        scenes_meta.append({
            "id": sc["id"],
            "code": sc["code"],
            "title": sc["title"],
            "accent": sc["accent"],
            "startSec": round(scene_start, 3),
            "endSec": round(scene_end, 3),
            "durationSec": round(scene_dur, 3),
            "phrases": phrases_out
        })

    total_sec = round(cursor, 3)
    print(f"[audio] Total timeline duration: {total_sec:.2f}s across {len(scenes_meta)} scenes")

    # Save scenes.json & subtitles.srt
    timeline_data = {
        "fps": 60,
        "width": 1920,
        "height": 1080,
        "bpm": BPM,
        "totalDurationSec": total_sec,
        "scenes": scenes_meta
    }
    (BASE_DIR / "scenes.json").write_text(json.dumps(timeline_data, ensure_ascii=False, indent=2), encoding="utf-8")

    srt_text = "\n".join(
        f"{idx}\n{format_srt_time(st)} --> {format_srt_time(en)}\n{txt}\n"
        for idx, st, en, txt in srt_entries
    )
    (BASE_DIR / "subtitles.srt").write_text(srt_text, encoding="utf-8")

    # Generate original 120 BPM BGM & beat-synced Foley SFX stems
    bgm_wav = AUDIO_DIR / "bgm_120bpm.wav"
    sfx_wav = AUDIO_DIR / "sfx_stems.wav"
    print("[audio] Rendering 120 BPM BGM & beat-synced Foley SFX stems...")
    generate_bgm_stem(total_sec, bgm_wav)
    generate_sfx_stem(total_sec, scenes_meta, sfx_wav)

    # Assemble clean VO bus via FFmpeg adelay + amix (explicit gain, normalize=0)
    vo_bus = AUDIO_DIR / "vo_bus.wav"
    cmd_vo = ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-t", f"{total_sec:.3f}", "-i", f"anullsrc=r={SR}:cl=stereo"]
    fc_vo = []
    mix_labels = ["[0:a]"]
    for i, ev in enumerate(vo_events, start=1):
        cmd_vo += ["-i", str(ev["path"])]
        ms = int(round(ev["start"] * 1000))
        fc_vo.append(f"[{i}:a]adelay={ms}|{ms},volume=0.95[v{i}]")
        mix_labels.append(f"[v{i}]")
    fc_vo.append(f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:normalize=0[vout]")
    cmd_vo += ["-filter_complex", ";".join(fc_vo), "-map", "[vout]", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le", str(vo_bus)]
    subprocess.run(cmd_vo, check=True)

    # Assemble Kichiku Cameo bus
    cameo_bus = AUDIO_DIR / "cameo_bus.wav"
    cmd_cm = ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-t", f"{total_sec:.3f}", "-i", f"anullsrc=r={SR}:cl=stereo"]
    fc_cm = []
    cm_labels = ["[0:a]"]
    for i, ev in enumerate(cameo_events, start=1):
        cmd_cm += ["-i", str(ev["path"])]
        ms = int(round(ev["start"] * 1000))
        fc_cm.append(f"[{i}:a]aresample={SR},aformat=channel_layouts=stereo,adelay={ms}|{ms},volume={ev['gainDb']}dB[c{i}]")
        cm_labels.append(f"[c{i}]")
    fc_cm.append(f"{''.join(cm_labels)}amix=inputs={len(cm_labels)}:duration=first:normalize=0[cout]")
    cmd_cm += ["-filter_complex", ";".join(fc_cm), "-map", "[cout]", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le", str(cameo_bus)]
    subprocess.run(cmd_cm, check=True)

    # Mix all 4 stems with sidechain ducking (BGM ducks cleanly under VO!) -> pre-master float WAV
    premaster_wav = AUDIO_DIR / "premaster.wav"
    mix_fc = (
        "[0:a]asplit=2[vo_main][vo_sc];"
        "[1:a]volume=-11.5dB[bgm_base];"
        "[bgm_base][vo_sc]sidechaincompress=threshold=0.03:ratio=5.5:attack=18:release=260:makeup=1[bgm_ducked];"
        "[2:a]volume=-4.5dB[sfx_lvl];"
        "[3:a]volume=-3.0dB[cam_lvl];"
        "[vo_main][bgm_ducked][sfx_lvl][cam_lvl]amix=inputs=4:duration=first:normalize=0,volume=0.82[pre]"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(vo_bus),
            "-i", str(bgm_wav),
            "-i", str(sfx_wav),
            "-i", str(cameo_bus),
            "-filter_complex", mix_fc,
            "-map", "[pre]",
            "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le",
            str(premaster_wav)
        ],
        check=True
    )

    # Two-pass broadcast loudnorm to -16.0 LUFS-I, <= -1.0 dBTP @ 48 kHz!
    print("[audio] Running two-pass FFmpeg loudnorm (-16.0 LUFS / <= -1.0 dBTP)...")
    stats = measure_loudness(premaster_wav)
    ln_filter = (
        f"loudnorm=I=-16.0:TP=-1.0:LRA=11.0:"
        f"measured_I={stats['input_i']}:measured_LRA={stats['input_lra']}:"
        f"measured_TP={stats['input_tp']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true"
    )
    master_wav = AUDIO_DIR / "master_audio.wav"
    master_m4a = AUDIO_DIR / "master_audio.m4a"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(premaster_wav), "-af", ln_filter, "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s24le", str(master_wav)],
        check=True
    )
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(master_wav), "-ar", str(SR), "-ac", "2", "-c:a", "aac", "-b:a", "192k", str(master_m4a)],
        check=True
    )

    # Final verification measurement on delivered audio
    final_stats = measure_loudness(master_wav)
    print(
        f"✅ Master audio ready ({total_sec:.2f}s @ 48kHz): "
        f"I={final_stats['input_i']} LUFS, TP={final_stats['input_tp']} dBTP, LRA={final_stats['input_lra']} LU"
    )


if __name__ == "__main__":
    main()
