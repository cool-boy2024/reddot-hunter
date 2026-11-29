/**
 * RedDot Hunter — Unified Audio Engine
 * Combines:
 *  1. Built-in Kichiku Meme Voice Pack (NS.BUILTIN_VOICE_PACKS)
 *  2. User-uploaded Custom Voice Clips (.mp3/.wav/.ogg/.m4a data URLs)
 *  3. Procedural Web Audio Foley + Pentatonic Combo Shatter Chimes
 */
(function (root) {
  const NS = (root.RedDotHunterCore = root.RedDotHunterCore || {});

  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];

  class SoundEngine {
    constructor() {
      this.enabled = true;
      this.voiceMode = 'kichiku'; // 'kichiku' (character voice + sfx) | 'chaos_meme' (35-clip viral shuffle) | 'sfx' (procedural only) | 'mute'
      this.volume = 0.65;
      this.ctx = null;
      this.noiseBuffer = null;
      this.customVoices = {}; // { [charId]: { entrance, attack, victory } } (dataUrl or "sb:<clipId>")
      this.activeVoiceEl = null;
      this.activeVoiceTimer = null;
      this.lastVoiceTs = 0;
      this._chaosBag = [];
      this._lastChaosId = null;
    }

    ensureContext() {
      if (!this.enabled || this.voiceMode === 'mute') return null;
      const AudioCtx = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = Math.floor(this.ctx.sampleRate * 0.6);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    }

    setEnabled(val) {
      this.enabled = !!val;
      if (!this.enabled) this.stopVoice();
    }

    setVoiceMode(mode) {
      if (mode === 'kichiku' || mode === 'chaos_meme' || mode === 'sfx' || mode === 'mute') {
        this.voiceMode = mode;
        this.enabled = mode !== 'mute';
        if (mode !== 'kichiku' && mode !== 'chaos_meme') this.stopVoice();
      }
    }

    bindSoundboardClip(charId, slot, clipId) {
      if (!clipId) {
        this.setCustomVoice(charId, slot, null);
        return;
      }
      this.setCustomVoice(charId, slot, `sb:${clipId}`);
    }

    _resolveSourceRef(val) {
      if (!val || typeof val !== 'string') return null;
      if (val.startsWith('sb:')) {
        const id = val.slice(3);
        const entry = NS.MEME_SOUNDBOARD_MAP && NS.MEME_SOUNDBOARD_MAP[id];
        return entry ? entry.dataUrl : null;
      }
      return val;
    }

    _pickNextChaosClip(slot) {
      const list = Array.isArray(NS.MEME_SOUNDBOARD) ? NS.MEME_SOUNDBOARD : [];
      if (!list.length) return null;
      if (slot === 'victory') {
        const victoryIds = ['mambo_duang', 'yippee', 'ciallo', 'anime_wow', 'bell_ding', 'mario_coin'];
        const pool = victoryIds.map((id) => NS.MEME_SOUNDBOARD_MAP[id]).filter(Boolean);
        const chosen = pool.length ? pool[Math.floor(Math.random() * pool.length)] : list[0];
        return chosen ? chosen.dataUrl : null;
      }
      if (this._chaosBag.length === 0) {
        this._chaosBag = list.map((x) => x.id);
        for (let i = this._chaosBag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = this._chaosBag[i];
          this._chaosBag[i] = this._chaosBag[j];
          this._chaosBag[j] = tmp;
        }
        if (this._chaosBag.length > 1 && this._chaosBag[this._chaosBag.length - 1] === this._lastChaosId) {
          const first = this._chaosBag.shift();
          this._chaosBag.push(first);
        }
      }
      const nextId = this._chaosBag.pop();
      this._lastChaosId = nextId;
      const entry = NS.MEME_SOUNDBOARD_MAP && NS.MEME_SOUNDBOARD_MAP[nextId];
      return entry ? entry.dataUrl : null;
    }

    playSoundboardClip(clipId) {
      const entry = NS.MEME_SOUNDBOARD_MAP && NS.MEME_SOUNDBOARD_MAP[clipId];
      if (!entry || !entry.dataUrl) return false;
      this.stopVoice();
      try {
        const audio = new Audio(entry.dataUrl);
        audio.volume = Math.min(1, this.volume * 1.18);
        this.activeVoiceEl = audio;
        this.lastVoiceTs = performance.now();
        audio.play().catch(() => {});
        return true;
      } catch (_) {
        return false;
      }
    }

    setCustomVoice(charId, slot, dataUrl) {
      const key = charId || '_global';
      this.customVoices[key] = this.customVoices[key] || {};
      if (dataUrl) {
        this.customVoices[key][slot] = dataUrl;
      } else {
        delete this.customVoices[key][slot];
      }
    }

    loadCustomVoices(map) {
      this.customVoices = map && typeof map === 'object' ? { ...map } : {};
    }

    getCustomVoices() {
      return this.customVoices;
    }

    stopVoice() {
      if (this.activeVoiceTimer) {
        clearTimeout(this.activeVoiceTimer);
        this.activeVoiceTimer = null;
      }
      if (this.activeVoiceEl) {
        try {
          this.activeVoiceEl.pause();
          this.activeVoiceEl.currentTime = 0;
        } catch (_) {}
        this.activeVoiceEl = null;
      }
    }

    _resolveVoiceClip(charId, slot) {
      if (this.voiceMode === 'chaos_meme') {
        return this._pickNextChaosClip(slot);
      }
      const charCustom = this.customVoices[charId];
      if (charCustom) {
        if (charCustom[slot]) return this._resolveSourceRef(charCustom[slot]);
        if (slot !== 'victory' && charCustom.attack) return this._resolveSourceRef(charCustom.attack);
      }
      const globalCustom = this.customVoices._global;
      if (globalCustom) {
        if (globalCustom[slot]) return this._resolveSourceRef(globalCustom[slot]);
        if (slot !== 'victory' && globalCustom.attack) return this._resolveSourceRef(globalCustom.attack);
      }
      const builtin = NS.BUILTIN_VOICE_PACKS && NS.BUILTIN_VOICE_PACKS[charId];
      if (builtin) {
        if (builtin[slot]) return builtin[slot];
        // Fallback to first attack slot if custom moveKey
        const keys = Object.keys(builtin).filter((k) => k !== 'victory');
        if (keys.length > 0 && slot !== 'victory') return builtin[keys[0]];
      }
      // Fallback for custom characters without their own audio -> use matching style voice from Hakimi
      const fallback = NS.BUILTIN_VOICE_PACKS && NS.BUILTIN_VOICE_PACKS.hakimi;
      if (fallback) return slot === 'victory' ? fallback.victory : fallback.hiss;
      return null;
    }

    playVoiceClip(charId, slot, force = false) {
      if (!this.enabled || (this.voiceMode !== 'kichiku' && this.voiceMode !== 'chaos_meme')) return false;
      const now = performance.now();
      // Tight 140ms anti-double-trigger window so every hit fires crisp one-shot SFX cleanly
      if (!force && now - this.lastVoiceTs < 140) return false;

      const src = this._resolveVoiceClip(charId, slot);
      if (!src) return false;

      // Stop prior clip cleanly so rapid hits never turn into muddy overlapping music
      this.stopVoice();
      try {
        const audio = new Audio(src);
        audio.volume = Math.min(1, this.volume * 1.15);
        this.activeVoiceEl = audio;
        this.lastVoiceTs = now;
        audio.play().catch(() => {});

        // Hard safety cap during combat hits (<= 680ms) so even custom uploads stay snappy!
        if (!force && slot !== 'victory') {
          this.activeVoiceTimer = setTimeout(() => {
            if (this.activeVoiceEl === audio) {
              try {
                audio.pause();
                audio.currentTime = 0;
              } catch (_) {}
              this.activeVoiceEl = null;
              this.activeVoiceTimer = null;
            }
          }, 680);
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    previewVoice(charId, slot = 'victory') {
      const prevMode = this.voiceMode;
      if (this.voiceMode === 'mute' || this.voiceMode === 'sfx') this.voiceMode = 'kichiku';
      this.enabled = true;
      this.playVoiceClip(charId, slot, true);
      this.voiceMode = prevMode;
      this.enabled = prevMode !== 'mute';
    }

    playEntrance(charId) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22 * this.volume, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      gain.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = charId === 'capybara' ? 'sine' : 'triangle';
      const startFreq = charId === 'nailoong' ? 180 : charId === 'usagi' ? 420 : 260;
      const endFreq = charId === 'capybara' ? 390 : charId === 'usagi' ? 980 : 620;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.22);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.3);

      // Play optional custom entrance voice if user uploaded one
      if (this.customVoices[charId]?.entrance || this.customVoices._global?.entrance) {
        this.playVoiceClip(charId, 'entrance', true);
      }
    }

    playJump() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.11);
      gain.gain.setValueAtTime(0.12 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    playAttack(charId, moveKey, forceVoice = false) {
      // Layer kichiku voice clip + punchy procedural foley!
      this.playVoiceClip(charId, moveKey, forceVoice);

      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (moveKey === 'hiss') {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2400, now);
        filter.frequency.exponentialRampToValueAtTime(4200, now + 0.14);
        filter.Q.value = 3.2;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.36 * this.volume, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.26);
        return;
      }

      if (moveKey === 'claw' || moveKey === 'staff_spin') {
        [0, 0.055, 0.11].forEach((offset, idx) => {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(1800 + idx * 500, now + offset);
          filter.frequency.exponentialRampToValueAtTime(600, now + offset + 0.06);
          filter.Q.value = 2.0;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.28 * this.volume, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
          src.connect(filter);
          filter.connect(g);
          g.connect(ctx.destination);
          src.start(now + offset);
          src.stop(now + offset + 0.08);
        });
        return;
      }

      if (moveKey === 'blaster') {
        [0, 0.06, 0.12].forEach((offset) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(1350, now + offset);
          osc.frequency.exponentialRampToValueAtTime(240, now + offset + 0.07);
          g.gain.setValueAtTime(0.14 * this.volume, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.075);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.08);
        });
        return;
      }

      if (moveKey === 'zen_wave' || moveKey === 'orange_drop' || moveKey === 'zen_munch') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(moveKey === 'zen_wave' ? 528 : 660, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
        g.gain.setValueAtTime(0.24 * this.volume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
        return;
      }

      this._playThud(ctx, now, 200, 56, 0.3);
    }

    playPop(comboCount) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const idx = Math.min(Math.max(0, comboCount - 1), PENTATONIC.length - 1);
      const freq = PENTATONIC[idx];

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.08);
      g.gain.setValueAtTime(0.2 * this.volume, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    playVictory(charId = 'hakimi') {
      this.playVoiceClip(charId, 'victory', true);

      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.07;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.16 * this.volume, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.37);
      });
    }

    _playThud(ctx, t, startFreq, endFreq, amp) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.12);
      g.gain.setValueAtTime(amp * this.volume, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    }
  }

  NS.SoundEngine = SoundEngine;
})(typeof window !== 'undefined' ? window : globalThis);
