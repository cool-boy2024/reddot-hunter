#!/usr/bin/env python3
"""
RedDot Hunter — Bilibili Flagship Promo Video v2 Master Audio Pipeline
Combines:
  1. First-person Hakimi (圆头耄耋) expressive Chinese Neural Narration (`zh-CN-XiaoyiNeural` via edge-tts)
     with phonetic pronunciation guardrails (zero awkward "B站"/"GitHub"/"GIF" TTS glitches!)
  2. Real studio Mixkit House BGM (`cat-walk.mp3`, ~129 BPM — energetic, bouncy, modern product-launch groove)
  3. Real CC0 Freesound & Shotcraft studio Foley SFX (whooshes, bass impacts, mechanical switch clicks,
     dual-sample bubble pops, riser -> impact -> sparkle) with measured onset-lag compensation (S5)
  4. Real upgraded Neural Kichiku character cameo clips placed cleanly inside musical breathing pockets!
  5. Voice-first broadcast mixing (sidechain ducking + 1.9 kHz BGM vocal pocket EQ) + two-pass FFmpeg
     loudnorm to -16.0 LUFS-I / <= -1.2 dBTP @ 48 kHz stereo + clean no-BGM stem export.
"""

import concurrent.futures
import json
import os
import re
import subprocess
import time
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
AUDIO_DIR = BASE_DIR / "audio"
VO_DIR = AUDIO_DIR / "vo_v2"
SFX_DIR = AUDIO_DIR / "sfx"
BGM_PATH = AUDIO_DIR / "bgm" / "cat-walk.mp3"
VOICES_DIR = ROOT_DIR / "assets" / "voices"
MEME_LIB_DIR = ROOT_DIR / "assets" / "meme-library"
VO_DIR.mkdir(parents=True, exist_ok=True)

EDGE_TTS = "/Users/a1111/.sound-skills/venv/bin/edge-tts"
SR = 48000
BPM = 129.0
BEAT = 60.0 / BPM  # ~0.4651s

ENV = os.environ.copy()
ENV["HTTP_PROXY"] = os.environ.get("HTTP_PROXY", "http://127.0.0.1:7897")
ENV["HTTPS_PROXY"] = os.environ.get("HTTPS_PROXY", "http://127.0.0.1:7897")
ENV["PATH"] = "/opt/homebrew/bin:/usr/local/bin:" + ENV.get("PATH", "")

# Hakimi first-person lively persona (expressive anime/UP-master tone!)
HAKIMI_VOICE = "zh-CN-XiaoyiNeural"

SCENES_SPEC = [
    {
        "id": 1,
        "slug": "hook",
        "title": "满屏红点？本猫爹亲自破屏清零！",
        "accent": "#f24848",
        "padBefore": 0.28,
        "padAfter": 1.15,  # Crisp musical pocket for real cat hiss + SLAM #1 + 1s brand hold!
        "phrases": [
            {
                "tts": "微信、钉钉、小红书和小破站，一打开满屏九十九加红点，强迫症是不是血压直接拉满？",
                "subtitle": "微信 · 钉钉 · 小红书 · B站 满屏 99+ 红点？",
                "highlight": "满屏 99+ 红点",
                "rate": "+24%",
                "pitch": "+11Hz",
                "pauseAfter": 0.10
            },
            {
                "tts": "别手点了！本猫爹圆头耄耋，破屏帮你一键全部哈清！",
                "subtitle": "别手点了！本猫爹亲自破屏一键哈清！",
                "highlight": "亲自破屏一键哈清",
                "rate": "+24%",
                "pitch": "+12Hz",
                "pauseAfter": 0.06
            }
        ],
        "cameos": [
            {"file": "cat_hiss.mp3", "dir": "meme", "at": "after_vo", "offset": 0.02, "dur": 0.45, "gainDb": 0.0},
            {"file": "hakimi_orig.mp3", "dir": "meme", "at": "after_vo", "offset": 0.50, "dur": 0.42, "gainDb": -0.5}
        ]
    },
    {
        "id": 2,
        "slug": "auto_hunt",
        "title": "全平台锁敌 · 上下双向滚动清零",
        "accent": "#f59e0b",
        "padBefore": 0.18,
        "padAfter": 0.65,
        "phrases": [
            {
                "tts": "红点终结者，不管网页还是桌面软件，只要敢冒红点，本哈基米直接破屏空降锁敌！",
                "subtitle": "网页 + 桌面全软件通杀 · 破屏空降锁敌",
                "highlight": "网页 + 桌面全软件",
                "rate": "+22%",
                "pitch": "+10Hz",
                "pauseAfter": 0.10
            },
            {
                "tts": "哈气音波、无影猫爪、战神飞扑一套连招，上面藏着的自动往上追，下面没滑到的直接滚轮扫到零！",
                "subtitle": "哈气三连招 · 上下自动滚轮追击直到 0 未读！",
                "highlight": "上下自动滚轮追击",
                "rate": "+23%",
                "pitch": "+10Hz",
                "pauseAfter": 0.06
            }
        ],
        "cameos": [
            {"file": "mambo_orig.mp3", "dir": "meme", "at": "after_vo", "offset": 0.02, "dur": 0.58, "gainDb": -0.5}
        ]
    },
    {
        "id": 3,
        "slug": "roster_voice",
        "title": "五大热梗战队 · 角色专属短促打击音效",
        "accent": "#facc15",
        "padBefore": 0.18,
        "padAfter": 2.35,  # Dedicated rhythmic pocket for rapid-fire 4-character pure SFX showcase!
        "phrases": [
            {
                "tts": "干活哪能光靠我一只猫？乌萨奇扛着讨伐棒，多肉激光物理超度，卡皮巴拉木鱼净化，还有显眼包奶龙！",
                "subtitle": "五大热梗战队：哈基米 · 乌萨奇 · Doro · 卡皮巴拉 · 奶龙",
                "highlight": "五大热梗战队",
                "rate": "+22%",
                "pitch": "+10Hz",
                "pauseAfter": 0.68  # Crisp gap for REAL Usagi "呀哈!" cameo!
            },
            {
                "tts": "每个角色自带专属短促打击音效，零点三秒一击即停绝不串台，还内置三十条解压音效盒随便挑！",
                "subtitle": "100% 角色专属短促音效 · 0.3s 一击即停 · 附 30 条解压音效盒",
                "highlight": "角色专属短促音效",
                "rate": "+22%",
                "pitch": "+10Hz",
                "pauseAfter": 0.06
            }
        ],
        "cameos": [
            {"file": "usagi_yaha.mp3", "dir": "meme", "at": "after_phrase_0", "offset": 0.03, "dur": 0.58, "gainDb": -0.5},
            {"file": "pew_pew.mp3", "dir": "meme", "at": "after_vo", "offset": 0.04, "dur": 0.38, "gainDb": -0.5},
            {"file": "wooden_fish.mp3", "dir": "meme", "at": "after_vo", "offset": 0.48, "dur": 0.35, "gainDb": 0.0},
            {"file": "nailoong_mini_fire.mp3", "dir": "voices", "at": "after_vo", "offset": 0.88, "dur": 0.62, "gainDb": -0.5},
            {"file": "bonk.mp3", "dir": "meme", "at": "after_vo", "offset": 1.56, "dur": 0.36, "gainDb": -1.0}
        ]
    },
    {
        "id": 4,
        "slug": "custom_gif",
        "title": "透明图片 / 动态表情包一键上场",
        "accent": "#fb7299",
        "padBefore": 0.20,
        "padAfter": 0.55,
        "phrases": [
            {
                "tts": "想让你家猫主子或者最爱的动态表情包亲自打工？直接把透明图片或动图拖进来！",
                "subtitle": "拖入任意透明 PNG / 动态 GIF · 立刻化身清点战神",
                "highlight": "透明 PNG / 动态 GIF",
                "rate": "+22%",
                "pitch": "+10Hz",
                "pauseAfter": 0.10
            },
            {
                "tts": "动图原生逐帧丝滑播放，还能导入自己的专属音效，浏览器和电脑端全同步！",
                "subtitle": "动图原生逐帧播放 · 支持自定义音效与四端同步",
                "highlight": "原生逐帧播放",
                "rate": "+22%",
                "pitch": "+10Hz",
                "pauseAfter": 0.06
            }
        ],
        "cameos": []
    },
    {
        "id": 5,
        "slug": "cross_platform",
        "title": "全平台通杀 · 浏览器 & 桌面真机实测",
        "accent": "#38bdf8",
        "padBefore": 0.18,
        "padAfter": 0.55,
        "phrases": [
            {
                "tts": "浏览器装上扩展，登录任何网页按快捷键就能真实点击清零；苹果和微软电脑端还有全屏透明浮层！",
                "subtitle": "Chrome 扩展真机实测 + macOS 原生浮层 + Win Electron",
                "highlight": "真机实测 · 四端通杀",
                "rate": "+22%",
                "pitch": "+9Hz",
                "pauseAfter": 0.10
            },
            {
                "tts": "微信、钉钉、小破站客户端全都能抓，自动避开窗口关闭键，多轮上下滚轮扫清，按左上角随时急停！",
                "subtitle": "防误触关闭键 · 多轮上下滚轮清零 · 按 ESC 随时急停",
                "highlight": "多轮上下滚轮清零",
                "rate": "+22%",
                "pitch": "+9Hz",
                "pauseAfter": 0.06
            }
        ],
        "cameos": []
    },
    {
        "id": 6,
        "slug": "finale",
        "title": "完全开源免费 · 强迫症彻底治愈",
        "accent": "#18a974",
        "padBefore": 0.20,
        "padAfter": 2.05,  # Clean R1 >= 1.8s hero finale hold + crisp Mambo Duang victory punch + BGM swell!
        "phrases": [
            {
                "tts": "全部代码和扩展包已经开源免费，评论区直达！强迫症小伙伴快一键三连，领走你的清点猫爹！",
                "subtitle": "GitHub 开源免费 · 评论区领走你的清点猫爹！",
                "highlight": "GitHub 开源免费",
                "rate": "+20%",
                "pitch": "+10Hz",
                "pauseAfter": 0.08
            }
        ],
        "cameos": [
            {"file": "mambo_duang.mp3", "dir": "meme", "at": "after_vo", "offset": 0.04, "dur": 0.65, "gainDb": -0.5}
        ]
    }
]


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        text=True, env=ENV
    ).strip()
    return float(out)


def fmt_srt(sec: float) -> str:
    ms = int(round(max(0.0, sec) * 1000))
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def synth_phrase(job):
    key, text, rate, pitch, out_wav = job
    raw_mp3 = out_wav.with_suffix(".mp3")
    for attempt in range(4):
        try:
            subprocess.run(
                [
                    EDGE_TTS,
                    f"--voice={HAKIMI_VOICE}",
                    f"--rate={rate}",
                    f"--pitch={pitch}",
                    f"--text={text}",
                    f"--write-media={raw_mp3}",
                ],
                check=True, env=ENV, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=30
            )
            if raw_mp3.exists() and raw_mp3.stat().st_size > 1200:
                break
        except Exception as e:
            if attempt == 3:
                raise RuntimeError(f"Edge TTS failed on {key}: {e}")
            time.sleep(0.9 * (attempt + 1))

    # Studio bright-warm Hakimi vocal broadcast chain (clean silence trim, presence EQ, gentle compression)
    af = (
        "silenceremove=start_periods=1:start_duration=0.015:start_threshold=-46dB,"
        "areverse,silenceremove=start_periods=1:start_duration=0.02:start_threshold=-46dB,areverse,"
        "highpass=f=90,"
        "equalizer=f=260:t=q:w=1.2:g=-1.6,"
        "equalizer=f=3200:t=q:w=1.3:g=2.4,"
        "equalizer=f=7200:t=q:w=1.6:g=-1.2,"
        "acompressor=threshold=-17dB:ratio=2.5:attack=6:release=95:makeup=2.5,"
        f"aresample={SR},aformat=channel_layouts=stereo"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw_mp3), "-af", af, "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s24le", str(out_wav)],
        check=True, env=ENV
    )
    raw_mp3.unlink(missing_ok=True)
    return key, probe_duration(out_wav)


def measure_loudness(path: Path) -> dict:
    proc = subprocess.run(
        ["ffmpeg", "-i", str(path), "-af", "loudnorm=I=-16:TP=-1.2:LRA=9:print_format=json", "-f", "null", "-"],
        capture_output=True, text=True, env=ENV
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", proc.stderr, re.S)
    if not m:
        raise RuntimeError(f"loudnorm parse failed:\n{proc.stderr[-600:]}")
    return json.loads(m.group(0))


def main():
    print("[audio-v2] Synthesizing first-person Hakimi neural narration in parallel...")
    jobs = []
    for sc in SCENES_SPEC:
        for pi, ph in enumerate(sc["phrases"]):
            key = f"s{sc['id']:02d}_p{pi:02d}"
            jobs.append((key, ph["tts"], ph["rate"], ph["pitch"], VO_DIR / f"{key}.wav"))

    durs = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for key, dur in ex.map(synth_phrase, jobs):
            durs[key] = dur
            print(f"  ✓ {key}.wav ({dur:.2f}s)")

    # Build beat-snapped timeline (scenes snap smoothly to nearest half-beat for musical cohesion!)
    cursor = 0.0
    scenes_meta = []
    vo_events = []
    cameo_events = []
    sfx_events = []
    srt_entries = []
    srt_idx = 1

    for sc in SCENES_SPEC:
        scene_start = cursor
        cursor += sc["padBefore"]
        phrases_out = []

        for pi, ph in enumerate(sc["phrases"]):
            key = f"s{sc['id']:02d}_p{pi:02d}"
            dur = durs[key]
            p_start = cursor
            p_end = p_start + dur
            vo_events.append({"path": VO_DIR / f"{key}.wav", "start": p_start, "dur": dur})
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

        vo_end = cursor
        cursor += sc["padAfter"]
        # Snap scene boundary cleanly onto the 129 BPM half-beat grid!
        half_beat = BEAT / 2.0
        scene_end = round(cursor / half_beat) * half_beat
        if scene_end < vo_end + 0.35:
            scene_end += half_beat
        cursor = scene_end
        scene_dur = scene_end - scene_start

        # Schedule REAL viral meme cameo clips cleanly in musical breathing pockets!
        for cm in sc.get("cameos", []):
            base_dir = MEME_LIB_DIR if cm.get("dir") == "meme" else VOICES_DIR
            c_path = base_dir / cm["file"]
            if not c_path.exists():
                continue
            if cm["at"] == "after_phrase_0" and phrases_out:
                t_c = phrases_out[0]["endSec"] + cm.get("offset", 0.03)
            else:
                t_c = vo_end + cm.get("offset", 0.04)
            cameo_events.append({
                "path": c_path,
                "start": t_c,
                "dur": cm.get("dur", 1.8),
                "gainDb": cm.get("gainDb", -2.0)
            })

        # Schedule REAL studio Foley SFX (S1-S5 compliant: real whoosh, impact, clicks, pops, riser -> impact -> sparkle!)
        sid = sc["id"]
        if sid == 1:
            # S1: Opening subtle micro-swish -> riser into SLAM #1 (Hakimi Smash right after VO!)
            slam1_t = vo_end - 0.04
            sfx_events.append({"file": "whoosh-fast.mp3", "start": max(0.05, slam1_t - 0.32), "dur": 0.45, "gainDb": -5.0})
            sfx_events.append({"file": "impact-cine.mp3", "start": max(0.05, slam1_t - 0.05), "dur": 1.1, "gainDb": -1.5})
            sfx_events.append({"file": "sparkle.mp3", "start": slam1_t + 0.08, "dur": 0.9, "gainDb": -7.0})
            sc_slam = round(slam1_t - scene_start, 3)
        elif sid == 2:
            # S2: Transition whoosh + 8 crisp alternating real pops during auto-hunt + diagonal wipe swoosh!
            sfx_events.append({"file": "swoosh-quick.mp3", "start": max(0.0, scene_start - 0.08), "dur": 0.4, "gainDb": -6.0})
            hunt_span = scene_dur * 0.72
            for k in range(8):
                pt = scene_start + 0.55 + k * (hunt_span / 8.0)
                # Dual-sample alternation + terraced volume decay (aesthetic-rules S2!)
                sample = "pop.mp3" if k % 2 == 0 else "click-camera.mp3"
                gain = -5.5 - (k % 4) * 1.1
                sfx_events.append({"file": sample, "start": pt, "dur": 0.25, "gainDb": gain})
            # Clean diagonal before/after wipe swoosh near end of S2
            wipe_t = scene_start + scene_dur * 0.78
            sfx_events.append({"file": "fs_449645_Transition-action-jump-pitch-shift-short.mp3", "start": wipe_t, "dur": 0.75, "gainDb": -5.0})
            sc_slam = round(wipe_t - scene_start, 3)
        elif sid == 3:
            # S3: 5 physical 3D card flips with real alternating mechanical switch clicks!
            sfx_events.append({"file": "transition-soft.mp3", "start": max(0.0, scene_start - 0.08), "dur": 0.45, "gainDb": -6.0})
            for k in range(5):
                ft = scene_start + 0.40 + k * 0.34
                click_f = "fs_278205_Switch-Flip-1.mp3" if k % 2 == 0 else "fs_456032_Suction-hood-button.mp3"
                sfx_events.append({"file": click_f, "start": ft, "dur": 0.25, "gainDb": -5.5 - k * 0.6})
            sc_slam = round(0.40, 3)
        elif sid == 4:
            # S4: Warm paper editorial shift + GIF physical drop SLAM #2 + 3 crisp beam pops!
            sfx_events.append({"file": "whoosh-big.mp3", "start": max(0.0, scene_start - 0.12), "dur": 0.5, "gainDb": -6.5})
            drop_t = scene_start + 1.05
            sfx_events.append({"file": "transition-snap.mp3", "start": drop_t, "dur": 0.45, "gainDb": -2.5})
            for k in range(3):
                sfx_events.append({"file": "pop.mp3", "start": scene_start + scene_dur * (0.32 + k * 0.20), "dur": 0.22, "gainDb": -5.5})
            sc_slam = round(drop_t - scene_start, 3)
        elif sid == 5:
            # S5: Diagonal dark tech sweep + mechanical toggles
            sfx_events.append({"file": "swoosh-quick.mp3", "start": max(0.0, scene_start - 0.08), "dur": 0.42, "gainDb": -5.5})
            for k in range(3):
                sfx_events.append({"file": "click-camera.mp3", "start": scene_start + 0.55 + k * 0.28, "dur": 0.22, "gainDb": -6.0})
            sc_slam = round(0.55, 3)
        else:
            # S6: Signature riser -> impact -> sparkle (sound-design §4.3) into Finale Group Photo SLAM #3!
            sfx_events.append({"file": "riser-cine.mp3", "start": max(0.0, scene_start - 0.72), "dur": 0.85, "gainDb": -4.5})
            sfx_events.append({"file": "impact-cine.mp3", "start": scene_start + 0.04, "dur": 1.4, "gainDb": -1.5})
            sfx_events.append({"file": "sparkle.mp3", "start": scene_start + 0.18, "dur": 1.3, "gainDb": -5.0})
            sc_slam = 0.04

        scenes_meta.append({
            "id": sid,
            "slug": sc["slug"],
            "title": sc["title"],
            "accent": sc["accent"],
            "startSec": round(scene_start, 3),
            "endSec": round(scene_end, 3),
            "durationSec": round(scene_dur, 3),
            "slamOffsetSec": sc_slam,
            "phrases": phrases_out
        })

    total_sec = round(cursor, 3)
    print(f"[audio-v2] Locked timeline: {total_sec:.2f}s across {len(scenes_meta)} beat-snapped scenes (BPM={BPM})")

    (BASE_DIR / "scenes.json").write_text(json.dumps({
        "fps": 60,
        "width": 1920,
        "height": 1080,
        "bpm": BPM,
        "beatSec": round(BEAT, 5),
        "totalDurationSec": total_sec,
        "scenes": scenes_meta
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    (BASE_DIR / "subtitles.srt").write_text(
        "\n".join(f"{i}\n{fmt_srt(st)} --> {fmt_srt(en)}\n{txt}\n" for i, st, en, txt in srt_entries),
        encoding="utf-8"
    )

    # 1. Build clean VO bus
    vo_bus = AUDIO_DIR / "vo_bus.wav"
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-t", f"{total_sec:.3f}", "-i", f"anullsrc=r={SR}:cl=stereo"]
    fc, labels = [], ["[0:a]"]
    for i, ev in enumerate(vo_events, 1):
        cmd += ["-i", str(ev["path"])]
        ms = int(round(ev["start"] * 1000))
        fc.append(f"[{i}:a]adelay={ms}|{ms},volume=1.0[v{i}]")
        labels.append(f"[v{i}]")
    fc.append(f"{''.join(labels)}amix=inputs={len(labels)}:duration=first:normalize=0[out]")
    cmd += ["-filter_complex", ";".join(fc), "-map", "[out]", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le", str(vo_bus)]
    subprocess.run(cmd, check=True, env=ENV)

    # 2. Build Real Studio Foley SFX + Kichiku Cameo bus
    sfx_bus = AUDIO_DIR / "sfx_bus.wav"
    cmd_s = ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-t", f"{total_sec:.3f}", "-i", f"anullsrc=r={SR}:cl=stereo"]
    fc_s, lbl_s = [], ["[0:a]"]
    idx = 1
    for ev in sfx_events:
        p = SFX_DIR / ev["file"]
        if not p.exists():
            continue
        cmd_s += ["-i", str(p)]
        ms = int(round(max(0.0, ev["start"]) * 1000))
        dur = ev.get("dur", 0.5)
        fc_s.append(
            f"[{idx}:a]aresample={SR},aformat=channel_layouts=stereo,"
            f"atrim=0:{dur:.3f},afade=t=out:st={max(0.02, dur - 0.08):.3f}:d=0.08,"
            f"adelay={ms}|{ms},volume={ev['gainDb']}dB[s{idx}]"
        )
        lbl_s.append(f"[s{idx}]")
        idx += 1
    for ev in cameo_events:
        cmd_s += ["-i", str(ev["path"])]
        ms = int(round(max(0.0, ev["start"]) * 1000))
        cdur = ev.get("dur", 1.8)
        fc_s.append(
            f"[{idx}:a]aresample={SR},aformat=channel_layouts=stereo,"
            f"atrim=0:{cdur:.3f},afade=t=out:st={max(0.05, cdur - 0.10):.3f}:d=0.10,"
            f"adelay={ms}|{ms},volume={ev['gainDb']}dB[s{idx}]"
        )
        lbl_s.append(f"[s{idx}]")
        idx += 1
    fc_s.append(f"{''.join(lbl_s)}amix=inputs={len(lbl_s)}:duration=first:normalize=0[sout]")
    cmd_s += ["-filter_complex", ";".join(fc_s), "-map", "[sout]", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le", str(sfx_bus)]
    subprocess.run(cmd_s, check=True, env=ENV)

    # 3. Prep Real Mixkit House BGM (`cat-walk.mp3`, starting at upbeat groove drop 4.0s, with intro/outro fades & vocal pocket EQ)
    bgm_bus = AUDIO_DIR / "bgm_bus.wav"
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-stream_loop", "-1", "-ss", "3.72", "-i", str(BGM_PATH),
            "-t", f"{total_sec:.3f}",
            "-af",
            f"aresample={SR},aformat=channel_layouts=stereo,"
            "highpass=f=38,"
            "equalizer=f=1900:t=q:w=1.2:g=-3.8,"  # Carve crisp vocal pocket for Hakimi!
            "afade=t=in:st=0:d=0.35,"
            f"afade=t=out:st={max(0.5, total_sec - 1.35):.3f}:d=1.35",
            "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le", str(bgm_bus)
        ],
        check=True, env=ENV
    )

    # 4. Mix full master with dynamic voice-first sidechain ducking (BGM grooves vibrantly, ducks cleanly during speech, swells in gaps & finale!)
    premaster = AUDIO_DIR / "premaster_v2.wav"
    mix_fc = (
        "[0:a]asplit=2[vo_main][vo_sc];"
        "[1:a]volume=-9.2dB[bgm_lvl];"
        "[bgm_lvl][vo_sc]sidechaincompress=threshold=0.028:ratio=4.8:attack=15:release=220:makeup=1[bgm_duck];"
        "[2:a]volume=-1.5dB[sfx_lvl];"
        "[vo_main][bgm_duck][sfx_lvl]amix=inputs=3:duration=first:normalize=0,volume=0.80[pre]"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(vo_bus), "-i", str(bgm_bus), "-i", str(sfx_bus),
            "-filter_complex", mix_fc, "-map", "[pre]",
            "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le", str(premaster)
        ],
        check=True, env=ENV
    )

    # Also build clean no-BGM stem (VO + SFX) per video-shotcraft & ai-explainer-cinema spec!
    nobgm_wav = AUDIO_DIR / "master_vo_sfx_nobgm.wav"
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(vo_bus), "-i", str(sfx_bus),
            "-filter_complex", "[0:a][1:a]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16.0:TP=-1.2:LRA=9[out]",
            "-map", "[out]", "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s24le", str(nobgm_wav)
        ],
        check=True, env=ENV
    )

    # 5. Two-pass FFmpeg EBU R128 loudnorm (-16.0 LUFS-I, <= -1.2 dBTP @ 48 kHz)
    print("[audio-v2] Running two-pass EBU R128 broadcast loudnorm (-16.0 LUFS / <= -1.2 dBTP)...")
    stats = measure_loudness(premaster)
    ln = (
        f"loudnorm=I=-16.0:TP=-1.2:LRA=9.0:"
        f"measured_I={stats['input_i']}:measured_LRA={stats['input_lra']}:"
        f"measured_TP={stats['input_tp']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true"
    )
    master_wav = AUDIO_DIR / "master_audio.wav"
    master_m4a = AUDIO_DIR / "master_audio.m4a"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(premaster), "-af", ln, "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s24le", str(master_wav)],
        check=True, env=ENV
    )
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(master_wav), "-ar", str(SR), "-ac", "2", "-c:a", "aac", "-b:a", "192k", str(master_m4a)],
        check=True, env=ENV
    )

    final = measure_loudness(master_wav)
    print(f"✅ Master Audio v2 ready ({total_sec:.2f}s @ 48kHz): I={final['input_i']} LUFS, TP={final['input_tp']} dBTP, LRA={final['input_lra']} LU")


if __name__ == "__main__":
    main()
