/**
 * RedDot Hunter — Core Overlay Renderer & Bi-Directional Smart Hunter Engine
 * Drives:
 *  - Off-screen dynamic character leap-in entrance
 *  - Smart bi-directional planning (Visible -> Scroll UP hidden unread -> Scroll DOWN hidden unread -> Global/Tab badges)
 *  - Combo attack choreography with hit-stop freeze frames, squash-and-stretch, comic speech bubbles & shatter VFX
 *  - Both DOM Mode (Browser Extension + Demo) and Screen-Coordinate Mode (macOS Native & Electron Desktop Overlay)
 */
(function (root) {
  const NS = (root.RedDotHunterCore = root.RedDotHunterCore || {});

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  }

  function easeInOutQuad(t) {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }

  class RedDotHunterEngine {
    constructor(options = {}) {
      this.characterId = options.characterId || 'hakimi';
      this.speed = options.speed || 1.0; // 1.0 normal, 1.65 turbo
      this.clearMode = options.clearMode || 'real'; // 'real' (click + clear) | 'visual' (hide badge only)
      this.sound = new NS.SoundEngine();
      if (options.voiceMode) this.sound.setVoiceMode(options.voiceMode);
      if (options.soundEnabled === false) this.sound.setEnabled(false);
      this.vfx = new NS.VFXEngine();

      this.canvas = null;
      this.ctx = null;
      this.customSpriteEl = null;
      this.hudEl = null;
      this.rafId = null;
      this.lastFrameTs = 0;
      this.running = false;
      this.aborted = false;
      this.hitStopTimer = 0;

      // Active actor state
      this.actor = {
        visible: false,
        x: -100,
        y: 220,
        facing: 1,
        scaleX: 1,
        scaleY: 1,
        action: 'idle', // idle | enter | dash | windup | attack | scroll | victory | exit
        moveKey: 'hiss',
        actionProgress: 0,
        time: 0,
        speech: '',
        speechTimer: 0
      };

      this.onStateChange = options.onStateChange || (() => {});
      this.onBadgeCleared = options.onBadgeCleared || null;
      this._boundKeyDown = this._handleKeyDown.bind(this);
      this._boundResize = this._resizeCanvas.bind(this);
    }

    setCharacter(id) {
      if (NS.CHARACTERS[id]) {
        this.characterId = id;
      }
    }

    setSpeed(mult) {
      this.speed = clamp(Number(mult) || 1.0, 0.6, 2.5);
    }

    setSoundEnabled(enabled) {
      this.sound.setEnabled(enabled);
    }

    setVoiceMode(mode) {
      this.sound.setVoiceMode(mode);
    }

    setCustomVoice(charId, slot, dataUrl) {
      this.sound.setCustomVoice(charId, slot, dataUrl);
    }

    bindSoundboardClip(charId, slot, clipId) {
      this.sound.bindSoundboardClip(charId, slot, clipId);
    }

    playSoundboardClip(clipId) {
      return this.sound.playSoundboardClip(clipId);
    }

    loadCustomVoices(map) {
      this.sound.loadCustomVoices(map);
    }

    setClearMode(mode) {
      this.clearMode = mode === 'visual' ? 'visual' : 'real';
    }

    getCharacter() {
      return NS.CHARACTERS[this.characterId] || NS.CHARACTERS.hakimi;
    }

    _ensureOverlay() {
      if (!this.canvas) {
        const canvas = document.createElement('canvas');
        canvas.id = 'rdh-overlay-root';
        canvas.setAttribute('data-rdh-ignore', 'true');
        Object.assign(canvas.style, {
          position: 'fixed',
          inset: '0',
          width: '100vw',
          height: '100vh',
          pointerEvents: 'none',
          zIndex: '2147483646'
        });
        document.body.appendChild(canvas);
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this._resizeCanvas();
        window.addEventListener('resize', this._boundResize);
      }

      if (!this.customSpriteEl) {
        const img = document.createElement('img');
        img.id = 'rdh-custom-sprite';
        img.setAttribute('data-rdh-ignore', 'true');
        Object.assign(img.style, {
          position: 'fixed',
          top: '0',
          left: '0',
          width: '68px',
          height: '68px',
          objectFit: 'contain',
          pointerEvents: 'none',
          zIndex: '2147483646',
          display: 'none',
          willChange: 'transform',
          filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.45))',
          borderRadius: '14px'
        });
        document.body.appendChild(img);
        this.customSpriteEl = img;
      }

      if (!this.hudEl) {
        const hud = document.createElement('div');
        hud.id = 'rdh-hud-root';
        hud.setAttribute('data-rdh-ignore', 'true');
        Object.assign(hud.style, {
          position: 'fixed',
          top: '16px',
          left: '50%',
          transform: 'translateX(-50%) translateY(-16px)',
          opacity: '0',
          transition: 'opacity 0.22s ease, transform 0.22s ease',
          zIndex: '2147483647',
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '8px 14px',
          borderRadius: '999px',
          background: 'rgba(18, 20, 26, 0.9)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
          color: '#f8fafc',
          fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
          fontSize: '13px',
          fontWeight: '600',
          backdropFilter: 'blur(12px)'
        });
        document.body.appendChild(hud);
        this.hudEl = hud;
      }
    }

    _resizeCanvas() {
      if (!this.canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _updateHud(text, subtext = '', showStop = true) {
      if (!this.hudEl) return;
      const char = this.getCharacter();
      this.hudEl.innerHTML = `
        <span style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:${char.bgTint};font-size:13px;">${char.emoji}</span>
        <span>${text}</span>
        ${subtext ? `<span style="color:#94a3b8;font-weight:500;font-size:12px;">${subtext}</span>` : ''}
        ${
          showStop
            ? `<button id="rdh-abort-btn" style="margin-left:4px;padding:3px 9px;border:none;border-radius:999px;background:rgba(255,255,255,0.12);color:#f8fafc;font-size:11px;font-weight:700;cursor:pointer;">ESC 停止</button>`
            : ''
        }
      `;
      this.hudEl.style.opacity = '1';
      this.hudEl.style.transform = 'translateX(-50%) translateY(0)';
      const btn = this.hudEl.querySelector('#rdh-abort-btn');
      if (btn) btn.onclick = () => this.abort();
    }

    _hideHud() {
      if (!this.hudEl) return;
      this.hudEl.style.opacity = '0';
      this.hudEl.style.transform = 'translateX(-50%) translateY(-16px)';
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastFrameTs = performance.now();
      const tick = (now) => {
        const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTs) / 1000));
        this.lastFrameTs = now;

        if (this.hitStopTimer > 0) {
          this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
        } else {
          this.actor.time += rawDt * this.speed;
          if (this.actor.speechTimer > 0) {
            this.actor.speechTimer = Math.max(0, this.actor.speechTimer - rawDt);
            if (this.actor.speechTimer === 0) this.actor.speech = '';
          }
          this.vfx.update(rawDt);
        }

        this._renderFrame();
        if (this.running || this.vfx.particles.length > 0 || this.vfx.texts.length > 0 || this.actor.visible) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = null;
          if (this.ctx) this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        }
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _renderFrame() {
      if (!this.ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.ctx.clearRect(0, 0, w, h);

      const shake = this.vfx.getShakeOffset();
      this.ctx.save();
      this.ctx.translate(shake.x, shake.y);

      if (this.actor.visible) {
        const char = this.getCharacter();
        this.ctx.save();
        this.ctx.translate(this.actor.x, this.actor.y);
        char.draw(this.ctx, this.actor);
        this.ctx.restore();

        // Sync hardware-accelerated <img> sprite for custom PNG / animated GIF characters!
        if (this.customSpriteEl) {
          if (char.isCustom && char.dataUrl) {
            if (this.customSpriteEl.src !== char.dataUrl) {
              this.customSpriteEl.src = char.dataUrl;
            }
            const tilt =
              this.actor.action === 'attack'
                ? this.actor.facing * Math.sin(this.actor.actionProgress * Math.PI) * 14
                : this.actor.action === 'dash'
                ? this.actor.facing * 8
                : 0;
            this.customSpriteEl.style.display = 'block';
            this.customSpriteEl.style.transform = `translate3d(${(this.actor.x + shake.x - 34).toFixed(1)}px, ${(this.actor.y + shake.y - 36).toFixed(1)}px, 0) scaleX(${(this.actor.facing * this.actor.scaleX).toFixed(3)}) scaleY(${this.actor.scaleY.toFixed(3)}) rotate(${tilt.toFixed(1)}deg)`;
          } else {
            this.customSpriteEl.style.display = 'none';
          }
        }

        if (this.actor.speech) {
          this._drawSpeechBubble(this.ctx, this.actor.x, this.actor.y - 46, this.actor.speech);
        }
      } else if (this.customSpriteEl) {
        this.customSpriteEl.style.display = 'none';
      }

      this.vfx.draw(this.ctx);
      this.ctx.restore();
    }

    _drawSpeechBubble(ctx, x, y, text) {
      ctx.save();
      ctx.font = '700 13px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
      const tw = ctx.measureText(text).width;
      const padX = 12;
      const bw = tw + padX * 2;
      const bh = 28;
      const bx = clamp(x - bw / 2, 12, window.innerWidth - bw - 12);
      const by = clamp(y - bh, 56, window.innerHeight - bh - 12);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.stroke();

      // Speech tail
      const tx = clamp(x, bx + 14, bx + bw - 14);
      ctx.beginPath();
      ctx.moveTo(tx - 5, by + bh - 1);
      ctx.lineTo(tx, by + bh + 7);
      ctx.lineTo(tx + 5, by + bh - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.5);
      ctx.restore();
    }

    _handleKeyDown(e) {
      if (e.key === 'Escape' && this.running) {
        this.abort();
      }
    }

    abort() {
      this.aborted = true;
      this.running = false;
      this.actor.visible = false;
      this.actor.speech = '';
      if (this.customSpriteEl) this.customSpriteEl.style.display = 'none';
      this.sound.stopVoice();
      this._hideHud();
      window.removeEventListener('keydown', this._boundKeyDown);
      this.onStateChange({ status: 'aborted' });
    }

    _say(text, duration = 1.5) {
      this.actor.speech = text;
      this.actor.speechTimer = duration;
    }

    _sleep(ms) {
      const scaled = ms / this.speed;
      return new Promise((resolve) => {
        const start = performance.now();
        const step = () => {
          if (this.aborted) return resolve();
          if (performance.now() - start >= scaled) return resolve();
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }

    async _animateJump(toX, toY, durationMs = 280, arcHeight = 52) {
      const fromX = this.actor.x;
      const fromY = this.actor.y;
      this.actor.facing = toX >= fromX ? 1 : -1;
      this.actor.action = 'dash';
      this.sound.playJump();
      this.vfx.spawnDust(fromX, fromY + 22, 5);

      const dur = durationMs / this.speed;
      const start = performance.now();
      await new Promise((resolve) => {
        const step = (now) => {
          if (this.aborted) return resolve();
          const p = clamp((now - start) / dur, 0, 1);
          const ep = easeOutCubic(p);
          this.actor.x = lerp(fromX, toX, ep);
          this.actor.y = lerp(fromY, toY, ep) - Math.sin(p * Math.PI) * arcHeight;
          // Squash & stretch during jump arc
          const stretch = Math.sin(p * Math.PI) * 0.16;
          this.actor.scaleX = 1 - stretch * 0.5;
          this.actor.scaleY = 1 + stretch;
          if (p >= 1) {
            // Landing squash
            this.actor.scaleX = 1.18;
            this.actor.scaleY = 0.84;
            return resolve();
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      this.vfx.spawnDust(toX, toY + 22, 4);
      await this._sleep(45);
      this.actor.scaleX = 1;
      this.actor.scaleY = 1;
    }

    async _smoothScrollContainer(container, targetScrollTop, durationMs = 360) {
      if (!container) return;
      const startTop = container.scrollTop;
      const clampedTarget = clamp(targetScrollTop, 0, Math.max(0, container.scrollHeight - container.clientHeight));
      if (Math.abs(clampedTarget - startTop) < 3) return;

      const dur = durationMs / this.speed;
      const start = performance.now();
      this.actor.action = 'scroll';

      await new Promise((resolve) => {
        const step = (now) => {
          if (this.aborted) return resolve();
          const p = clamp((now - start) / dur, 0, 1);
          container.scrollTop = lerp(startTop, clampedTarget, easeInOutQuad(p));
          if (p >= 1) return resolve();
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }

    async _bringTargetIntoView(target) {
      if (!target || !target.el || !target.el.isConnected) return false;
      const container = target.scrollContainer;
      if (container) {
        const cRect = container.getBoundingClientRect();
        const eRect = target.el.getBoundingClientRect();
        const margin = 52;
        if (eRect.top < cRect.top + margin || eRect.bottom > cRect.bottom - margin) {
          const desiredOffset = (eRect.top - cRect.top) + container.scrollTop - cRect.height * 0.42;
          await this._smoothScrollContainer(container, desiredOffset, 320);
        }
      } else {
        const eRect = target.el.getBoundingClientRect();
        if (eRect.top < 40 || eRect.bottom > window.innerHeight - 40) {
          target.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await this._sleep(320);
        }
      }
      return true;
    }

    async _executeAttackOnPoint(tx, ty, moveIdx, comboCount, onImpact) {
      const char = this.getCharacter();
      const move = char.moves[moveIdx % char.moves.length];
      this.actor.moveKey = move.key;

      // Pick stand position just to the left (or right if near left edge) of the red dot
      const preferLeft = tx > 110;
      const standX = clamp(preferLeft ? tx - move.range : tx + move.range, 44, window.innerWidth - 44);
      const standY = clamp(ty + 4, 64, window.innerHeight - 48);

      const dist = Math.hypot(standX - this.actor.x, standY - this.actor.y);
      const jumpTime = clamp(150 + dist * 0.25, 160, 340);
      await this._animateJump(standX, standY, jumpTime, clamp(28 + dist * 0.1, 28, 86));
      if (this.aborted) return;

      this.actor.facing = tx >= this.actor.x ? 1 : -1;

      // Brief windup anticipation (ears pin flat back into 圆头飞机耳!)
      this.actor.action = 'windup';
      this.actor.scaleX = 1.14;
      this.actor.scaleY = 0.86;
      await this._sleep(85);
      if (this.aborted) return;

      // Launch signature attack!
      this.actor.action = 'attack';
      this.actor.actionProgress = 0;
      this.sound.playAttack(char.id, move.key, comboCount === 1);

      const dur = (move.duration * 1000) / this.speed;
      const start = performance.now();
      let impacted = false;
      const startX = this.actor.x;
      const startY = this.actor.y;

      await new Promise((resolve) => {
        const step = (now) => {
          if (this.aborted) return resolve();
          const p = clamp((now - start) / dur, 0, 1);
          this.actor.actionProgress = p;

          // Physical lunge for close-range/pounce moves
          if (move.key === 'pounce' || move.key === 'belly_flop' || move.key === 'pinball' || move.key === 'gremlin_dash') {
            const lunge = Math.sin(p * Math.PI);
            this.actor.x = lerp(startX, tx - this.actor.facing * 12, lunge);
            this.actor.y = lerp(startY, ty, lunge) - Math.sin(p * Math.PI) * 26;
          }

          if (!impacted && p >= 0.42) {
            impacted = true;
            this.hitStopTimer = 0.042 / this.speed; // crisp 42ms fighting-game hit-stop!
            char.triggerMoveVFX(this.vfx, this.actor, { x: tx, y: ty }, move.key);
            this.vfx.spawnRedDotShatter(tx, ty, char.accent, comboCount);
            this.sound.playPop(comboCount);
            if (onImpact) onImpact();
          }

          if (p >= 1) {
            this.actor.x = startX;
            this.actor.y = startY;
            this.actor.scaleX = 1;
            this.actor.scaleY = 1;
            return resolve();
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }

    _clearDomTarget(target) {
      if (!target || !target.el || !target.el.isConnected) return;
      const el = target.el;
      el.setAttribute('data-rdh-cleared', 'true');

      if (this.onBadgeCleared) {
        this.onBadgeCleared(target);
      } else if (this.clearMode === 'real' && target.clickTarget && target.clickTarget.isConnected) {
        // Trigger real click on chat row / unread link to mark as read
        try {
          target.clickTarget.click();
        } catch (_) {}
      }

      // Visually hide cleared badge smoothly so OCD satisfaction is immediate even if backend lags
      el.style.transition = 'transform 0.14s ease, opacity 0.14s ease';
      el.style.transform = 'scale(0)';
      el.style.opacity = '0';
      setTimeout(() => {
        if (el.getAttribute('data-rdh-cleared') === 'true') {
          el.style.visibility = 'hidden';
        }
      }, 150);
    }

    _pickNextTarget(targets) {
      // Priority:
      // 1. Visible non-aggregate (leaf) targets closest to actor (top-to-bottom bias)
      // 2. Above non-aggregate targets (so we sweep UP!)
      // 3. Below non-aggregate targets (so we sweep DOWN!)
      // 4. Remaining aggregate badges (only after leaf badges are gone)
      const leaves = targets.filter((t) => !t.isAggregate);
      const pool = leaves.length > 0 ? leaves : targets;

      const visible = pool.filter((t) => t.visibility === 'visible');
      if (visible.length > 0) {
        visible.sort((a, b) => {
          const da = Math.hypot(a.rect.left - this.actor.x, a.rect.top - this.actor.y);
          const db = Math.hypot(b.rect.left - this.actor.x, b.rect.top - this.actor.y);
          return da - db;
        });
        return { target: visible[0], phase: 'visible' };
      }

      const above = pool.filter((t) => t.visibility === 'above');
      if (above.length > 0) {
        // Pick the closest one just above viewport first (largest top value)
        above.sort((a, b) => b.rect.top - a.rect.top);
        return { target: above[0], phase: 'above' };
      }

      const below = pool.filter((t) => t.visibility === 'below');
      if (below.length > 0) {
        // Pick the closest one just below viewport first (smallest top value)
        below.sort((a, b) => a.rect.top - b.rect.top);
        return { target: below[0], phase: 'below' };
      }

      return null;
    }

    /**
     * Full Autonomous Bi-Directional DOM Red-Dot Hunt!
     */
    async startHunt(options = {}) {
      if (this.running) return { cleared: 0, status: 'busy' };
      this._ensureOverlay();
      this.vfx.clear();
      this.aborted = false;
      this.running = true;
      window.addEventListener('keydown', this._boundKeyDown);
      this._startLoop();

      const char = this.getCharacter();
      const initialScan = NS.Detector.scanRedDots(options);

      if (initialScan.targets.length === 0) {
        this._updateHud('当前页面干净无红点！', '强迫症极度舒适', false);
        this.actor.visible = true;
        this.actor.x = -60;
        this.actor.y = window.innerHeight * 0.35;
        await this._animateJump(window.innerWidth * 0.5, window.innerHeight * 0.35, 360, 70);
        this.actor.action = 'victory';
        this._say('一个红点都没有，真清爽！', 1.7);
        this.sound.playVictory(char.id);
        await this._sleep(1500);
        await this._animateJump(window.innerWidth + 90, window.innerHeight * 0.25, 340, 80);
        this.actor.visible = false;
        this.running = false;
        this._hideHud();
        window.removeEventListener('keydown', this._boundKeyDown);
        this.onStateChange({ status: 'done', cleared: 0 });
        return { cleared: 0, status: 'clean' };
      }

      this.onStateChange({ status: 'hunting', initial: initialScan.summary });
      this._updateHud(
        `${char.shortName} 出动！侦测到 ${initialScan.summary.total} 个红点`,
        `上方 ${initialScan.summary.above} · 当前屏 ${initialScan.summary.visible} · 下方 ${initialScan.summary.below}`
      );

      // Dramatic Entrance: Leap in from OUTSIDE the screen edge!
      const firstPick = this._pickNextTarget(initialScan.targets);
      const enterFromRight = firstPick && firstPick.target.rect.left > window.innerWidth * 0.65;
      this.actor.visible = true;
      this.actor.x = enterFromRight ? window.innerWidth + 70 : -70;
      this.actor.y = clamp(firstPick ? firstPick.target.rect.top - 40 : 180, 90, window.innerHeight - 120);
      this.actor.action = 'enter';
      this.sound.playEntrance(char.id);
      this._say(`${char.moves[0].callout} 红点受死！`, 1.2);

      let cleared = 0;
      let moveIndex = 0;
      let lastPhase = 'visible';
      const maxSafetyLoops = 120;

      for (let step = 0; step < maxSafetyLoops; step++) {
        if (this.aborted) break;

        const scan = NS.Detector.scanRedDots(options);
        if (scan.targets.length === 0) break;

        const pick = this._pickNextTarget(scan.targets);
        if (!pick) break;

        const { target, phase } = pick;

        // Announce bi-directional scroll hunt!
        if (phase === 'above' && lastPhase !== 'above') {
          this._say(char.scrollUpLine, 1.3);
          this._updateHud(`${char.shortName} 向上追击未读！`, `剩余 ${scan.targets.length} 个`);
        } else if (phase === 'below' && lastPhase !== 'below') {
          this._say(char.scrollDownLine, 1.3);
          this._updateHud(`${char.shortName} 向下扫荡未读！`, `剩余 ${scan.targets.length} 个`);
        } else {
          this._updateHud(
            `${char.shortName} 正在清点 · 已清 ${cleared} 个`,
            `剩余 ${scan.targets.length}（上 ${scan.summary.above} / 下 ${scan.summary.below}）`
          );
        }
        lastPhase = phase;

        // Smoothly scroll into view if above or below
        if (phase === 'above' || phase === 'below') {
          await this._bringTargetIntoView(target);
          if (this.aborted) break;
        }

        const rect = target.el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          this._clearDomTarget(target);
          continue;
        }

        const tx = rect.left + rect.width / 2;
        const ty = rect.top + rect.height / 2;

        cleared += 1;
        await this._executeAttackOnPoint(tx, ty, moveIndex, cleared, () => {
          this._clearDomTarget(target);
        });
        moveIndex += 1;
        await this._sleep(55);
      }

      if (!this.aborted) {
        // Smug Victory Celebration & Leap Out!
        this.actor.action = 'victory';
        const vLine = char.victoryLines[Math.floor(Math.random() * char.victoryLines.length)];
        this._say(vLine, 2.0);
        this._updateHud(`清零完成！共消灭 ${cleared} 个小红点`, vLine, false);
        this.sound.playVictory(char.id);
        await this._sleep(1450);

        if (!this.aborted) {
          const exitX = this.actor.x > window.innerWidth / 2 ? window.innerWidth + 90 : -90;
          await this._animateJump(exitX, Math.max(80, this.actor.y - 60), 340, 85);
        }
      }

      this.actor.visible = false;
      this.running = false;
      setTimeout(() => {
        if (!this.running) this._hideHud();
      }, 900);
      window.removeEventListener('keydown', this._boundKeyDown);
      this.onStateChange({ status: this.aborted ? 'aborted' : 'done', cleared });
      return { cleared, status: this.aborted ? 'aborted' : 'done' };
    }

    /**
     * Showcase a single specific attack move on a given element (great for Attack Lab!).
     */
    async demoSingleMove(targetEl, moveIdx = 0) {
      if (this.running || !targetEl) return;
      this._ensureOverlay();
      this.vfx.clear();
      this.aborted = false;
      this.running = true;
      this.actor.speech = '';
      this.actor.speechTimer = 0;
      this._startLoop();

      const char = this.getCharacter();
      const move = char.moves[moveIdx % char.moves.length];
      const rect = targetEl.getBoundingClientRect();
      const tx = rect.left + rect.width / 2;
      const ty = rect.top + rect.height / 2;

      this.actor.visible = true;
      this.actor.x = tx > window.innerWidth / 2 ? window.innerWidth + 60 : -60;
      this.actor.y = ty;
      this.sound.playEntrance(char.id);
      this._say(move.callout, 1.1);

      await this._executeAttackOnPoint(tx, ty, moveIdx, 1, () => {
        if (this.onBadgeCleared) this.onBadgeCleared({ el: targetEl, clickTarget: targetEl.parentElement });
      });

      await this._sleep(500);
      await this._animateJump(window.innerWidth + 80, ty - 40, 280, 60);
      this.actor.visible = false;
      this.running = false;
    }

    /**
     * Multi-Round Desktop Hunt Helpers (macOS Native & Electron Desktop Overlays)
     */
    announceDesktopPhase(phaseText, subtext = '', speech = '') {
      this._ensureOverlay();
      this.running = true;
      this._startLoop();
      this._updateHud(phaseText, subtext, true);
      if (speech && this.actor.visible) {
        this._say(speech, 1.3);
      }
    }

    async finishDesktopHunt(totalCleared = 0) {
      this._ensureOverlay();
      const char = this.getCharacter();
      if (!this.actor.visible) {
        this.actor.visible = true;
        this.actor.x = -70;
        this.actor.y = window.innerHeight * 0.36;
        await this._animateJump(window.innerWidth * 0.45, window.innerHeight * 0.36, 320, 68);
      }
      if (!this.aborted) {
        this.actor.action = 'victory';
        const vLine = totalCleared > 0 ? char.victoryLines[0] : '屏幕干干净净，0 个红点！';
        this._say(vLine, 2.0);
        this._updateHud(
          totalCleared > 0 ? `桌面多轮清零完成！共消灭 ${totalCleared} 个红点` : '未发现未读红点，强迫症极度舒适！',
          vLine,
          false
        );
        this.sound.playVictory(char.id);
        await this._sleep(1450);
        if (!this.aborted) {
          await this._animateJump(window.innerWidth + 95, Math.max(80, this.actor.y - 55), 320, 75);
        }
      }
      this.actor.visible = false;
      if (this.customSpriteEl) this.customSpriteEl.style.display = 'none';
      this.running = false;
      setTimeout(() => {
        if (!this.running) this._hideHud();
      }, 900);
    }

    async huntScreenBatch(points = [], callbacks = {}) {
      this._ensureOverlay();
      this.aborted = false;
      this.running = true;
      this._startLoop();

      const char = this.getCharacter();
      if (!this.actor.visible && points.length > 0) {
        this.actor.visible = true;
        this.actor.x = points[0].x > window.innerWidth * 0.6 ? window.innerWidth + 70 : -70;
        this.actor.y = points[0].y;
        this.sound.playEntrance(char.id);
        this._say(`${char.moves[0].callout} 红点受死！`, 1.2);
      } else if (callbacks.speech && this.actor.visible) {
        this._say(callbacks.speech, 1.3);
      }

      let combo = callbacks.startCombo || 0;
      for (let i = 0; i < points.length; i++) {
        if (this.aborted) break;
        const pt = points[i];
        combo += 1;
        this._updateHud(
          `${char.shortName} ${callbacks.phaseLabel || '桌面清点中'} · ${combo}连击`,
          `坐标 (${Math.round(pt.x)}, ${Math.round(pt.y)})`
        );
        await this._executeAttackOnPoint(pt.x, pt.y, combo - 1, combo, () => {
          if (callbacks.onImpact) callbacks.onImpact(pt, combo);
        });
        await this._sleep(80);
      }

      if (callbacks.finish && !this.aborted) {
        await this.finishDesktopHunt(combo);
      }

      return { combo, aborted: this.aborted };
    }
  }

  NS.RedDotHunterEngine = RedDotHunterEngine;
})(typeof window !== 'undefined' ? window : globalThis);
