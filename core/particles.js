/**
 * RedDot Hunter — High-Impact VFX & Particle Engine
 * Renders shatter shards, sonic hiss rings, claw slashes, laser bolts, floating oranges,
 * comic onomatopoeia popups, dust puffs, and impact starbursts.
 */
(function (root) {
  const NS = (root.RedDotHunterCore = root.RedDotHunterCore || {});

  class VFXEngine {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.slashes = [];
      this.texts = [];
      this.projectiles = [];
      this.shakeTime = 0;
      this.shakeIntensity = 0;
    }

    clear() {
      this.particles = [];
      this.rings = [];
      this.slashes = [];
      this.texts = [];
      this.projectiles = [];
      this.shakeTime = 0;
      this.shakeIntensity = 0;
    }

    triggerShake(intensity = 6, duration = 0.18) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    spawnDust(x, y, count = 6, color = 'rgba(255,255,255,0.55)') {
      for (let i = 0; i < count; i++) {
        const angle = Math.PI + (Math.random() - 0.5) * 1.6;
        const speed = 35 + Math.random() * 85;
        this.particles.push({
          kind: 'dust',
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 20,
          size: 4 + Math.random() * 7,
          life: 0.25 + Math.random() * 0.2,
          maxLife: 0.45,
          color,
          gravity: -30,
          rot: 0,
          vrot: 0
        });
      }
    }

    spawnRedDotShatter(x, y, accentColor = '#ff4d5a', combo = 1) {
      this.triggerShake(Math.min(10, 4 + combo * 0.4), 0.16);

      // Expanding crisp shatter ring
      this.rings.push({
        x,
        y,
        r: 6,
        maxR: 46 + Math.min(24, combo * 2),
        life: 0.28,
        maxLife: 0.28,
        color: '#ff4d5a',
        lineWidth: 5
      });

      this.rings.push({
        x,
        y,
        r: 2,
        maxR: 32,
        life: 0.2,
        maxLife: 0.2,
        color: '#ffffff',
        lineWidth: 3
      });

      // Red badge fragments + sparkly star confetti
      const palette = ['#ff3b30', '#fb7299', '#ff6b6b', accentColor, '#ffffff', '#ffd166'];
      for (let i = 0; i < 18; i++) {
        const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.35;
        const speed = 110 + Math.random() * 230;
        this.particles.push({
          kind: i % 3 === 0 ? 'star' : 'shard',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 65,
          size: 4 + Math.random() * 6,
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65,
          color: palette[i % palette.length],
          gravity: 540,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14
        });
      }

      if (combo >= 2) {
        this.spawnText(x + 14, y - 22, `${combo}连清!`, '#ffd166', 17, '#1a1a1f');
      } else {
        this.spawnText(x + 12, y - 18, '已读!', '#ff6b81', 15, '#1a1a1f');
      }
    }

    spawnSonicCone(fromX, fromY, toX, toY, color = '#ff9f43') {
      const angle = Math.atan2(toY - fromY, toX - fromX);
      for (let i = 0; i < 4; i++) {
        this.rings.push({
          kind: 'arc',
          x: fromX + Math.cos(angle) * (18 + i * 16),
          y: fromY + Math.sin(angle) * (18 + i * 16),
          r: 12 + i * 8,
          maxR: 48 + i * 14,
          angle,
          spread: 0.72,
          life: 0.28 + i * 0.04,
          maxLife: 0.28 + i * 0.04,
          color: i % 2 === 0 ? color : '#fff2cc',
          lineWidth: 4.5 - i * 0.6
        });
      }
    }

    spawnClawSlashes(x, y, facing = 1) {
      for (let i = -1; i <= 1; i++) {
        this.slashes.push({
          x: x + i * 9 * facing,
          y: y + i * 7,
          angle: facing > 0 ? -0.65 : Math.PI + 0.65,
          length: 44 + (i === 0 ? 12 : 0),
          life: 0.24,
          maxLife: 0.24,
          color: i === 0 ? '#ffffff' : '#ffb84d'
        });
      }
    }

    spawnLaserBeam(fromX, fromY, toX, toY, color = '#ff85c0') {
      this.projectiles.push({
        kind: 'laser',
        x1: fromX,
        y1: fromY,
        x2: toX,
        y2: toY,
        life: 0.2,
        maxLife: 0.2,
        color
      });
    }

    spawnZenRipple(x, y) {
      [0, 1].forEach((i) => {
        this.rings.push({
          x,
          y,
          r: 10 + i * 10,
          maxR: 62 + i * 18,
          life: 0.45 + i * 0.1,
          maxLife: 0.45 + i * 0.1,
          color: i === 0 ? '#6ee7b7' : '#fbbf24',
          lineWidth: 3.5
        });
      });
    }

    spawnText(x, y, text, color = '#ffffff', size = 20, stroke = '#121216') {
      this.texts.push({
        x,
        y,
        vy: -58,
        text,
        color,
        stroke,
        size,
        life: 0.72,
        maxLife: 0.72,
        scale: 1.35
      });
    }

    update(dt) {
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeIntensity = 0;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.rot += p.vrot * dt;
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
        }
      }

      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
      }

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        this.projectiles[i].life -= dt;
        if (this.projectiles[i].life <= 0) this.projectiles.splice(i, 1);
      }

      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.life -= dt;
        if (t.life <= 0) {
          this.texts.splice(i, 1);
          continue;
        }
        t.y += t.vy * dt;
        t.vy *= 0.92;
        t.scale += (1 - t.scale) * Math.min(1, dt * 16);
      }
    }

    getShakeOffset() {
      if (this.shakeTime <= 0) return { x: 0, y: 0 };
      const mag = this.shakeIntensity * (this.shakeTime / 0.18);
      return {
        x: (Math.random() * 2 - 1) * mag,
        y: (Math.random() * 2 - 1) * mag
      };
    }

    draw(ctx) {
      // Draw shockwave rings & sonic arcs
      for (const r of this.rings) {
        const p = 1 - r.life / r.maxLife;
        const ease = 1 - Math.pow(1 - p, 3);
        const curR = r.r + (r.maxR - r.r) * ease;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(1, r.lineWidth * (1 - p * 0.7));
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (r.kind === 'arc') {
          ctx.arc(r.x, r.y, curR, r.angle - r.spread, r.angle + r.spread);
        } else {
          ctx.arc(r.x, r.y, curR, 0, Math.PI * 2);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw laser beams
      for (const pr of this.projectiles) {
        const alpha = pr.life / pr.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 10 * alpha;
        ctx.beginPath();
        ctx.moveTo(pr.x1, pr.y1);
        ctx.lineTo(pr.x2, pr.y2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4 * alpha;
        ctx.beginPath();
        ctx.moveTo(pr.x1, pr.y1);
        ctx.lineTo(pr.x2, pr.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw claw slashes
      for (const s of this.slashes) {
        const p = 1 - s.life / s.maxLife;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        const half = (s.length * (0.4 + 0.6 * Math.min(1, p * 3))) / 2;
        const thick = 5 * (1 - p * 0.7);
        ctx.moveTo(-half, 0);
        ctx.quadraticCurveTo(0, -thick, half, 0);
        ctx.quadraticCurveTo(0, thick, -half, 0);
        ctx.fill();
        ctx.restore();
      }

      // Draw particles
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 'dust') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * (0.5 + 0.7 * (1 - alpha)), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'star') {
          this._drawStar(ctx, 0, 0, 4, p.size, p.size * 0.42);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.roundRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.75, 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw comic text popups
      for (const t of this.texts) {
        const alpha = Math.min(1, (t.life / t.maxLife) * 2.2);
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.scale(t.scale, t.scale);
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${t.size}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4.5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = t.stroke;
        ctx.strokeText(t.text, 0, 0);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, 0, 0);
        ctx.restore();
      }
    }

    _drawStar(ctx, cx, cy, spikes, outerR, innerR) {
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerR);
      for (let i = 0; i < spikes; i++) {
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
      }
      ctx.closePath();
    }
  }

  NS.VFXEngine = VFXEngine;
})(typeof window !== 'undefined' ? window : globalThis);
