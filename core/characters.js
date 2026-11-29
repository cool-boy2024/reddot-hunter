/**
 * RedDot Hunter — Articulated Viral Character Roster (Canvas 2D High-Craft Vector Rigs)
 * Characters:
 *  1. hakimi   — 哈基米 · 圆头耄耋 (飞机耳正圆头 / 究极哈气 / 无影猫猫爪 / 战神飞扑)
 *  2. usagi    — 乌萨奇 · 兔哥 (呀哈讨伐棒重击 / 旋风棍乱舞 / 疯癫弹射冲撞)
 *  3. doro     — Doro · 粉色暴走四脚兽 (掏枪物理超度 / 橘子炮弹 / 瞬移贴脸暴走)
 *  4. capybara — 卡皮巴拉 · 佛系水豚 (顶橘子天降正义 / 佛系一口吞 / 温泉净化波)
 *  5. nailoong — 奶龙 · 抽象显眼包 (捧腹魔性大笑波 / 肚皮泰山压顶 / 迷你龙息火花)
 */
(function (root) {
  const NS = (root.RedDotHunterCore = root.RedDotHunterCore || {});

  const CHARACTERS = {
    hakimi: {
      id: 'hakimi',
      name: '哈基米 · 圆头耄耋',
      shortName: '哈基米',
      tagline: '飞机耳正圆头 · 哈气音波 + 无影猫猫爪 + 战神飞扑',
      badge: '顶流战猫',
      accent: '#f59e0b',
      bgTint: 'rgba(245, 158, 11, 0.16)',
      emoji: '🐱',
      moves: [
        { key: 'hiss', name: '究极哈气音波', callout: '哈——!!', range: 64, duration: 0.44 },
        { key: 'claw', name: '无影猫猫连环爪', callout: '刷刷刷!!', range: 44, duration: 0.42 },
        { key: 'pounce', name: '战神飞扑压顶', callout: '重拳出击!', range: 30, duration: 0.46 }
      ],
      scrollUpLine: '上面还有未读？哈!',
      scrollDownLine: '往下继续抓红点!',
      victoryLines: [
        '哈基米南北绿豆，红点全清！',
        '曼波！强迫症彻底治愈！',
        '就算是未读红点也要全部哈掉！'
      ],
      draw(ctx, state) {
        drawHakimi(ctx, state);
      },
      triggerMoveVFX(vfx, actor, target, moveKey) {
        if (moveKey === 'hiss') {
          vfx.spawnSonicCone(actor.x + actor.facing * 18, actor.y - 4, target.x, target.y, '#ff9f43');
          vfx.spawnText(actor.x + actor.facing * 26, actor.y - 44, '哈——!!', '#ffdd59', 24, '#2b1200');
        } else if (moveKey === 'claw') {
          vfx.spawnClawSlashes(target.x, target.y, actor.facing);
          vfx.spawnText(target.x - actor.facing * 12, target.y - 34, '无影猫爪!', '#ff9f43', 18, '#1a0c00');
        } else {
          vfx.spawnDust(target.x, target.y + 8, 10, 'rgba(255,205,120,0.75)');
          vfx.spawnText(target.x, target.y - 38, '猫爹压顶!', '#ff6b6b', 19, '#1a0c00');
        }
      }
    },

    usagi: {
      id: 'usagi',
      name: '乌萨奇 · 兔哥',
      shortName: '乌萨奇',
      tagline: '战力天花板 · 讨伐棒重击 + 旋风棍乱舞 + 呀哈冲撞',
      badge: '精神状态极佳',
      accent: '#facc15',
      bgTint: 'rgba(250, 204, 21, 0.16)',
      emoji: '🐰',
      moves: [
        { key: 'yaha_smash', name: '讨伐棒重击', callout: '呀哈!!', range: 58, duration: 0.4 },
        { key: 'staff_spin', name: '旋风讨伐乱舞', callout: '乌啦啦!!', range: 46, duration: 0.42 },
        { key: 'pinball', name: '疯癫弹射冲撞', callout: '哈啊?!', range: 32, duration: 0.38 }
      ],
      scrollUpLine: '呀哈！冲上去讨伐!',
      scrollDownLine: '乌啦！下面还有!',
      victoryLines: [
        '呀哈——！！全员讨伐完毕！',
        '乌啦啦！一个红点不留！'
      ],
      draw(ctx, state) {
        drawUsagi(ctx, state);
      },
      triggerMoveVFX(vfx, actor, target, moveKey) {
        if (moveKey === 'yaha_smash') {
          vfx.spawnText(target.x, target.y - 42, '呀哈——!!', '#fff176', 23, '#3b2400');
          vfx.spawnDust(target.x, target.y + 6, 8, 'rgba(255,241,118,0.7)');
        } else if (moveKey === 'staff_spin') {
          vfx.spawnClawSlashes(target.x, target.y, actor.facing);
          vfx.spawnText(actor.x, actor.y - 46, '乌啦啦!!', '#fde047', 20, '#3b2400');
        } else {
          vfx.spawnSonicCone(actor.x, actor.y, target.x, target.y, '#facc15');
          vfx.spawnText(target.x, target.y - 36, '哈啊?!', '#fef08a', 21, '#3b2400');
        }
      }
    },

    doro: {
      id: 'doro',
      name: 'Doro · 粉色暴走兽',
      shortName: 'Doro',
      tagline: '空洞盯视 · 物理超度连射 + 橘子爆弹 + 赛博疾走',
      badge: '抽象顶流',
      accent: '#f472b6',
      bgTint: 'rgba(244, 114, 182, 0.16)',
      emoji: '🎀',
      moves: [
        { key: 'blaster', name: '物理超度连射', callout: 'biu biu!', range: 78, duration: 0.4 },
        { key: 'orange_bomb', name: 'Doro橘子炮弹', callout: '吃我一橘!', range: 64, duration: 0.44 },
        { key: 'gremlin_dash', name: '四脚暴走冲刺', callout: '哒哒哒!', range: 34, duration: 0.36 }
      ],
      scrollUpLine: '哒哒哒…上面还有!',
      scrollDownLine: '哒哒哒…下面发现红点!',
      victoryLines: [
        'Doro 已经帮你物理超度全部红点~',
        '欧润吉吃完了，红点也清零了~'
      ],
      draw(ctx, state) {
        drawDoro(ctx, state);
      },
      triggerMoveVFX(vfx, actor, target, moveKey) {
        if (moveKey === 'blaster') {
          vfx.spawnLaserBeam(actor.x + actor.facing * 24, actor.y - 2, target.x, target.y, '#ff85c0');
          vfx.spawnText(actor.x + actor.facing * 12, actor.y - 42, '物理超度!', '#f9a8d4', 19, '#3b0724');
        } else if (moveKey === 'orange_bomb') {
          vfx.spawnSonicCone(actor.x, actor.y - 8, target.x, target.y, '#fb923c');
          vfx.spawnText(target.x, target.y - 36, '欧润吉轰炸!', '#fdba74', 18, '#3b1700');
        } else {
          vfx.spawnDust(actor.x, actor.y + 12, 9, 'rgba(249,168,212,0.7)');
          vfx.spawnText(target.x, target.y - 36, '哒哒哒!!', '#f472b6', 20, '#3b0724');
        }
      }
    },

    capybara: {
      id: 'capybara',
      name: '卡皮巴拉 · 佛系水豚',
      shortName: '卡皮巴拉',
      tagline: '情绪稳定 · 顶橘子天降正义 + 佛系一口吞 + 温泉净化',
      badge: '豚门禅师',
      accent: '#34d399',
      bgTint: 'rgba(52, 211, 153, 0.16)',
      emoji: '🍊',
      moves: [
        { key: 'orange_drop', name: '顶橘子天降正义', callout: '咚~', range: 56, duration: 0.48 },
        { key: 'zen_munch', name: '佛系一口吞', callout: '嚼嚼嚼', range: 34, duration: 0.45 },
        { key: 'zen_wave', name: '温泉情绪净化', callout: '爱谁谁~', range: 64, duration: 0.48 }
      ],
      scrollUpLine: '慢慢上去看看…',
      scrollDownLine: '不急，往下漂…',
      victoryLines: [
        '情绪稳定，红点归零，南无水豚。',
        '头上的橘子没掉，红点也没了。'
      ],
      draw(ctx, state) {
        drawCapybara(ctx, state);
      },
      triggerMoveVFX(vfx, actor, target, moveKey) {
        if (moveKey === 'zen_wave') {
          vfx.spawnZenRipple(target.x, target.y);
          vfx.spawnText(actor.x, actor.y - 44, '情绪稳定~', '#6ee7b7', 18, '#062c1e');
        } else if (moveKey === 'orange_drop') {
          vfx.spawnZenRipple(target.x, target.y);
          vfx.spawnText(target.x, target.y - 38, '橘子制裁!', '#fbbf24', 18, '#2d1a00');
        } else {
          vfx.spawnText(target.x, target.y - 34, '嚼嚼嚼…', '#fde68a', 18, '#2d1a00');
        }
      }
    },

    nailoong: {
      id: 'nailoong',
      name: '奶龙 · 抽象显眼包',
      shortName: '奶龙',
      tagline: '精神污染 · 捧腹魔性大笑波 + 肚皮压顶 + 迷你龙息',
      badge: '显眼包',
      accent: '#fbbf24',
      bgTint: 'rgba(251, 191, 36, 0.16)',
      emoji: '🦖',
      moves: [
        { key: 'laugh_wave', name: '捧腹魔性大笑波', callout: '齁齁齁!!', range: 66, duration: 0.45 },
        { key: 'belly_flop', name: '肚皮泰山压顶', callout: 'Duang!!', range: 32, duration: 0.46 },
        { key: 'mini_fire', name: '迷你龙息噗火', callout: '噗火!!', range: 60, duration: 0.42 }
      ],
      scrollUpLine: '本奶龙上去瞅瞅!',
      scrollDownLine: '下面还有小点点!',
      victoryLines: [
        '我是奶龙！红点全都消灭啦！',
        '齁齁齁！强迫症彻底治好咯！'
      ],
      draw(ctx, state) {
        drawNailoong(ctx, state);
      },
      triggerMoveVFX(vfx, actor, target, moveKey) {
        if (moveKey === 'laugh_wave') {
          vfx.spawnSonicCone(actor.x + actor.facing * 12, actor.y - 6, target.x, target.y, '#facc15');
          vfx.spawnText(actor.x, actor.y - 48, '齁齁齁!!', '#fde047', 22, '#3b2400');
        } else if (moveKey === 'mini_fire') {
          vfx.spawnSonicCone(actor.x + actor.facing * 20, actor.y - 8, target.x, target.y, '#fb7185');
          vfx.spawnText(target.x, target.y - 38, '龙息烤焦!', '#fb923c', 19, '#3b0c00');
        } else {
          vfx.spawnDust(target.x, target.y + 10, 12, 'rgba(253,224,71,0.75)');
          vfx.spawnText(target.x, target.y - 40, 'DUANG!!', '#fef08a', 22, '#3b2400');
        }
      }
    }
  };

  // =========================================================================
  // 1. HAKIMI / ROUND-HEAD MAODIE (圆头耄耋) — Iconic Orange Cat Rig
  // =========================================================================
  function drawHakimi(ctx, s) {
    const t = s.time;
    const isAttacking = s.action === 'attack';
    const isHissing = isAttacking && s.moveKey === 'hiss';
    const isClawing = isAttacking && s.moveKey === 'claw';
    const isPouncing = isAttacking && s.moveKey === 'pounce';
    const isAngry = isAttacking || s.action === 'windup' || s.action === 'dash';

    // Ground shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 24 * s.scaleX, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.scale(s.facing * s.scaleX, s.scaleY);

    // Subtle battle aura when hissing/charging
    if (isHissing || s.action === 'windup') {
      ctx.save();
      const pulse = 0.7 + 0.3 * Math.sin(t * 28);
      ctx.strokeStyle = `rgba(255, 130, 40, ${0.55 * pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -4, 34 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Whipping ginger tail
    ctx.save();
    const tailWag = isAngry ? Math.sin(t * 22) * 0.45 : Math.sin(t * 5) * 0.2;
    ctx.translate(-18, 10);
    ctx.rotate(-0.4 + tailWag);
    ctx.strokeStyle = '#d97724';
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-15, -10, -10, -24);
    ctx.stroke();
    ctx.strokeStyle = '#f6ad55';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-15, -10, -10, -24);
    ctx.stroke();
    ctx.restore();

    // Chubby body
    ctx.save();
    const breathe = Math.sin(t * 8) * 1.1;
    ctx.fillStyle = '#eb8c34';
    ctx.strokeStyle = '#4a2508';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-2, 11 + breathe * 0.4, 21, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream belly patch
    ctx.fillStyle = '#fff1d6';
    ctx.beginPath();
    ctx.ellipse(4, 14 + breathe * 0.3, 12, 9.5, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Back tabby stripes
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    [-12, -6, 0].forEach((sx) => {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx - 2, 7);
      ctx.stroke();
    });
    ctx.restore();

    // Back paws
    const runSwing = s.action === 'dash' || s.action === 'scroll' ? Math.sin(t * 26) * 7 : 0;
    drawCatPaw(ctx, -12 - runSwing * 0.5, 22, '#fff1d6', '#4a2508');

    // HEAD: The iconic "圆头耄耋" head!
    // When angry/hissing, ears fold completely flat back -> PERFECT ROUND HEAD!
    ctx.save();
    const headBob = isHissing ? Math.sin(t * 48) * 2.2 : Math.sin(t * 7) * 1.2;
    const headTilt = isHissing ? -0.1 : isPouncing ? 0.18 : 0;
    ctx.translate(4, -10 + headBob);
    ctx.rotate(headTilt);

    // Ears: upright when chill/victory, PINNED FLAT BACK (飞机耳) when angry/hissing!
    const earFlat = isAngry ? 1 : 0;
    drawCatEar(ctx, -14, -14, -0.45 - earFlat * 0.92, earFlat);
    drawCatEar(ctx, 13, -14, 0.35 + earFlat * 0.92, earFlat);

    // Round orange head circle
    ctx.fillStyle = '#f2993f';
    ctx.strokeStyle = '#4a2508';
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21.5, 19.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft cheek highlight
    ctx.fillStyle = '#f8b96b';
    ctx.beginPath();
    ctx.ellipse(-6, -6, 10, 6, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Iconic forehead "M" tabby mark
    ctx.strokeStyle = '#a8490b';
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -15);
    ctx.lineTo(-3, -10);
    ctx.lineTo(0, -14);
    ctx.lineTo(3, -10);
    ctx.lineTo(6, -15);
    ctx.stroke();

    // Cream muzzle area
    ctx.fillStyle = '#fff3dc';
    ctx.beginPath();
    ctx.ellipse(3, 7, 13, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes — narrowed fierce slit eyes when angry/hissing, smug arcs on victory
    if (s.action === 'victory') {
      ctx.strokeStyle = '#2b1404';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(-5, -2, 4.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(10, -2, 4.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      // Sclera / golden amber iris
      [
        { ex: -5, ey: -2 },
        { ex: 10, ey: -2 }
      ].forEach(({ ex, ey }) => {
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#3b1c06';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 5.2, isAngry ? 4.2 : 5.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Fierce slit pupils
        ctx.fillStyle = '#18100a';
        ctx.beginPath();
        ctx.ellipse(ex + 1, ey, isAngry ? 1.5 : 2.5, isAngry ? 3.8 : 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp eye glint
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 1.2, ey - 1.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Angry furrowed eyebrows ("猫爹压迫感")
      if (isAngry) {
        ctx.strokeStyle = '#4a2508';
        ctx.lineWidth = 2.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-11, -7.5);
        ctx.lineTo(-1, -4.5);
        ctx.moveTo(15, -7.5);
        ctx.lineTo(6, -4.5);
        ctx.stroke();
      }
    }

    // Little pink triangle nose
    ctx.fillStyle = '#f47272';
    ctx.beginPath();
    ctx.moveTo(1, 3);
    ctx.lineTo(5.5, 3);
    ctx.lineTo(3.2, 5.8);
    ctx.closePath();
    ctx.fill();

    // Mouth — HUGE HISSING FANG MOUTH during hiss/attack!
    if (isHissing || (isAttacking && s.actionProgress > 0.2 && s.actionProgress < 0.85)) {
      ctx.fillStyle = '#991b1b';
      ctx.strokeStyle = '#3b1406';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(3.5, 10.5, 8.2, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Pink tongue
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(3.5, 14, 4.8, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // 4 sharp little cat fangs!
      ctx.fillStyle = '#ffffff';
      [
        [-2.5, 5.8, -0.5, 9.6, 1, 5.8],
        [6, 5.8, 7.6, 9.6, 9.5, 5.8]
      ].forEach(([x1, y1, x2, y2, x3, y3]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.closePath();
        ctx.fill();
      });
    } else {
      // Classic ':3' smug cat mouth
      ctx.strokeStyle = '#4a2508';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0.5, 7.5, 2.8, 0.1, Math.PI * 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6, 7.5, 2.8, 0.1, Math.PI * 0.9);
      ctx.stroke();
    }

    // Whiskers
    ctx.strokeStyle = '#5c2d0c';
    ctx.lineWidth = 1.4;
    [-1, 1].forEach((side) => {
      const bx = side < 0 ? -12 : 16;
      ctx.beginPath();
      ctx.moveTo(bx, 5);
      ctx.lineTo(bx + side * 9, 3);
      ctx.moveTo(bx, 8.5);
      ctx.lineTo(bx + side * 9, 9.5);
      ctx.stroke();
    });

    ctx.restore(); // end head

    // Front attacking paws (rapid flurry during claw!)
    if (isClawing) {
      const flurry = Math.sin(t * 60);
      drawCatPaw(ctx, 18 + flurry * 8, 6 - flurry * 6, '#fff1d6', '#4a2508', true);
      drawCatPaw(ctx, 14 - flurry * 8, 14 + flurry * 6, '#fff1d6', '#4a2508', true);
    } else if (isPouncing) {
      drawCatPaw(ctx, 16, 14, '#fff1d6', '#4a2508', true);
      drawCatPaw(ctx, 6, 20, '#fff1d6', '#4a2508', true);
    } else {
      drawCatPaw(ctx, 11 + runSwing * 0.6, 22, '#fff1d6', '#4a2508', false);
    }

    ctx.restore();
  }

  function drawCatEar(ctx, x, y, rot, flatFactor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const h = 14 - flatFactor * 5.5;
    ctx.fillStyle = '#eb8c34';
    ctx.strokeStyle = '#4a2508';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-7, 4);
    ctx.quadraticCurveTo(0, -h, 7, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.moveTo(-3.5, 3);
    ctx.quadraticCurveTo(0, -h * 0.55, 3.5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCatPaw(ctx, x, y, fill, stroke, showClaws = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (showClaws) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(5, -3);
      ctx.lineTo(10, -5);
      ctx.moveTo(6, 0);
      ctx.lineTo(11, 0);
      ctx.moveTo(5, 3);
      ctx.lineTo(10, 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  // =========================================================================
  // 2. USAGI (乌萨奇 · 兔哥) — Chiikawa-inspired Yellow Rabbit with 讨伐棒
  // =========================================================================
  function drawUsagi(ctx, s) {
    const t = s.time;
    const isAttacking = s.action === 'attack';

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 20 * s.scaleX, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.scale(s.facing * s.scaleX, s.scaleY);

    // Tall bouncy rabbit ears
    const earWiggle = Math.sin(t * 14) * 0.14;
    [
      { x: -7, r: -0.18 + earWiggle },
      { x: 7, r: 0.16 - earWiggle }
    ].forEach(({ x, r }) => {
      ctx.save();
      ctx.translate(x, -18);
      ctx.rotate(r);
      ctx.fillStyle = '#ffe98a';
      ctx.strokeStyle = '#5c4318';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -13, 5.8, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.ellipse(0, -12, 2.7, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Plump pear-shaped butter-yellow body+head
    ctx.fillStyle = '#ffe98a';
    ctx.strokeStyle = '#5c4318';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 1, 21, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosy cheeks
    ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-11, 2, 4.5, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(13, 2, 4.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive energetic eyes
    ctx.fillStyle = '#2d1c08';
    [-5, 8].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, -4, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1, -5.2, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d1c08';
    });

    // Confident chaotic eyebrows
    ctx.strokeStyle = '#5c4318';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(-2, -9);
    ctx.moveTo(5, -9);
    ctx.lineTo(13, -10);
    ctx.stroke();

    // Yelling "呀哈!" mouth
    if (isAttacking || s.action === 'victory') {
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#5c4318';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(2, 5, 5.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#5c4318';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(-0.5, 3, 2.5, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4.5, 3, 2.5, 0, Math.PI);
      ctx.stroke();
    }

    // Little legs
    const step = s.action === 'dash' ? Math.sin(t * 28) * 5 : 0;
    ctx.fillStyle = '#ffe98a';
    ctx.strokeStyle = '#5c4318';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(-8 - step * 0.4, 23, 5.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(8 + step * 0.4, 23, 5.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Iconic 讨伐棒 (Subjugation Staff)!
    ctx.save();
    let staffAngle = -0.5;
    if (isAttacking) {
      staffAngle = s.moveKey === 'staff_spin' ? t * 34 : -1.8 + s.actionProgress * 3.1;
    } else if (s.action === 'windup') {
      staffAngle = -2.1;
    }
    ctx.translate(15, 4);
    ctx.rotate(staffAngle);
    // Shaft
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(28, 0);
    ctx.stroke();
    ctx.strokeStyle = '#5c4318';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-18, -2.5, 46, 5);
    // Glowing golden tip prongs
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#5c4318';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(31, 0, 7.5, -Math.PI * 0.65, Math.PI * 0.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(28, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  // =========================================================================
  // 3. DORO — Chibi Pink-Haired Deadpan 4-Legged Gremlin
  // =========================================================================
  function drawDoro(ctx, s) {
    const t = s.time;
    const isAttacking = s.action === 'attack';

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 25, 22 * s.scaleX, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.scale(s.facing * s.scaleX, s.scaleY);

    // Rapid tiny gremlin legs ("哒哒哒")
    const scuttle = s.action === 'dash' || s.action === 'scroll' || isAttacking ? Math.sin(t * 42) * 5 : 0;
    ctx.fillStyle = '#ffe4e6';
    ctx.strokeStyle = '#501934';
    ctx.lineWidth = 2.2;
    [-14, -6, 6, 13].forEach((lx, idx) => {
      const dy = idx % 2 === 0 ? scuttle : -scuttle;
      ctx.beginPath();
      ctx.ellipse(lx, 20 + dy * 0.5, 4, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Tiny white dress body
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#501934';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-4, 12, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Big iconic pink hair back volume
    ctx.fillStyle = '#f9a8d4';
    ctx.strokeStyle = '#501934';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(-1, -7, 23, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = '#fff1f2';
    ctx.beginPath();
    ctx.ellipse(4, -5, 16.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pink side bangs + cute little hair bun bows
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.quadraticCurveTo(4, -24, 18, -11);
    ctx.lineTo(13, -6);
    ctx.lineTo(5, -13);
    ctx.lineTo(-2, -6);
    ctx.lineTo(-10, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Huge deadpan unblinking sparkling cyan Doro eyes
    [-2, 11].forEach((ex) => {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(ex, -3, 4.8, 5.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Blank staring dark center + tiny eerie pinpoint
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex, -3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.5, -5.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Deadpan little smug smile
    ctx.strokeStyle = '#501934';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(4.5, 3, 3.2, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Toy blaster when shooting!
    if (isAttacking && s.moveKey === 'blaster') {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(14, -3, 18, 8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(28, -2, 5, 6);
    } else if (isAttacking && s.moveKey === 'orange_bomb') {
      // Holding glowing orange!
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(20, -4, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  // =========================================================================
  // 4. CAPYBARA (卡皮巴拉 · 佛系水豚) — Zen Capybara Balancing an Orange
  // =========================================================================
  function drawCapybara(ctx, s) {
    const t = s.time;
    const isAttacking = s.action === 'attack';

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 25 * s.scaleX, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.scale(s.facing * s.scaleX, s.scaleY);

    // Plump cozy brown body
    ctx.fillStyle = '#a47148';
    ctx.strokeStyle = '#3f2714';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-4, 9, 23, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stubby calm legs
    ctx.fillStyle = '#8b5e34';
    [-16, -6, 6, 13].forEach((lx) => {
      ctx.beginPath();
      ctx.roundRect(lx - 3.5, 18, 7, 8, 3);
      ctx.fill();
      ctx.stroke();
    });

    // Iconic boxy-rounded capybara head
    ctx.save();
    const zenBob = Math.sin(t * 4) * 1.1;
    ctx.translate(10, -7 + zenBob);

    // Small rounded ear
    ctx.fillStyle = '#8b5e34';
    ctx.beginPath();
    ctx.arc(-8, -12, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head shape
    ctx.fillStyle = '#b07d52';
    ctx.beginPath();
    ctx.roundRect(-14, -14, 30, 23, [12, 11, 10, 10]);
    ctx.fill();
    ctx.stroke();

    // Darker snout tip
    ctx.fillStyle = '#7f5539';
    ctx.beginPath();
    ctx.ellipse(12, -2, 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ultra-chill half-closed horizontal zen eye ("—")
    ctx.strokeStyle = '#29180b';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(4, -5);
    ctx.stroke();

    // Calm munch mouth
    if (isAttacking && s.moveKey === 'zen_munch') {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(11, 4, 5, 3.5 + Math.sin(t * 28) * 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#3f2714';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, 3);
      ctx.lineTo(14, 2);
      ctx.stroke();
    }

    // THE ICONIC MANDARIN ORANGE ON HEAD!
    const orangeBounce =
      isAttacking && s.moveKey === 'orange_drop' ? -Math.sin(s.actionProgress * Math.PI) * 26 : 0;
    ctx.save();
    ctx.translate(1, -21 + orangeBounce);
    ctx.fillStyle = '#fb923c';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Little green leaf
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(3, -8, 4.5, 2.3, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore(); // end head
    ctx.restore();
  }

  // =========================================================================
  // 5. NAILOONG (奶龙 · 抽象黄胖龙) — Bouncy Chubby Yellow Dino
  // =========================================================================
  function drawNailoong(ctx, s) {
    const t = s.time;
    const isLaugh = s.action === 'attack' && s.moveKey === 'laugh_wave';

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 27, 23 * s.scaleX, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.scale(s.facing * s.scaleX, s.scaleY);

    // Thick bouncy dino tail
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, 14);
    ctx.quadraticCurveTo(-29, 12, -26, 2);
    ctx.quadraticCurveTo(-18, 4, -12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Big chubby pear body
    const bellyJiggle = isLaugh ? Math.sin(t * 36) * 2.5 : Math.sin(t * 6) * 0.8;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(0, 6, 22 + bellyJiggle * 0.4, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream big belly
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.ellipse(4, 10, 14 + bellyJiggle * 0.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute head bump
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(2, -14, 16, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cheeky little dino head nubs
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(-7, -25, 4, 0, Math.PI * 2);
    ctx.arc(3, -27, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mischievous squinting laughing eyes or cheeky grin eyes
    if (isLaugh) {
      ctx.strokeStyle = '#422006';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-6, -15);
      ctx.lineTo(0, -18);
      ctx.lineTo(4, -15);
      ctx.moveTo(8, -15);
      ctx.lineTo(13, -18);
      ctx.lineTo(16, -15);
      ctx.stroke();
    } else {
      [-3, 10].forEach((ex) => {
        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.arc(ex, -16, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 1, -17.3, 1.3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Wide goofy mouth
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(6, -7, isLaugh ? 8.5 : 6, isLaugh ? 6 : 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Little dino arms (clutching belly when laughing!)
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(isLaugh ? 8 : 16, isLaugh ? 8 : 2, 6, 4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chunky feet
    ctx.beginPath();
    ctx.ellipse(-9, 24, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(10, 24, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  const CUSTOM_ATTACK_PRESETS = {
    hiss: {
      accent: '#f59e0b',
      moves: [
        { key: 'hiss', name: '音波哈气冲击', callout: '哈——!!', range: 62, duration: 0.44 },
        { key: 'claw', name: '急速连环斩击', callout: '刷刷刷!!', range: 44, duration: 0.4 },
        { key: 'pounce', name: '破屏飞扑压顶', callout: '吃我一击!', range: 30, duration: 0.44 }
      ]
    },
    blaster: {
      accent: '#f472b6',
      moves: [
        { key: 'blaster', name: '高能激光连射', callout: 'biu biu!', range: 76, duration: 0.4 },
        { key: 'orange_bomb', name: '爆弹抛投', callout: '看招!', range: 62, duration: 0.44 },
        { key: 'gremlin_dash', name: '疾风贴脸冲刺', callout: '冲鸭!!', range: 32, duration: 0.36 }
      ]
    },
    smash: {
      accent: '#facc15',
      moves: [
        { key: 'yaha_smash', name: '蓄力重锤砸点', callout: '呀哈!!', range: 54, duration: 0.42 },
        { key: 'staff_spin', name: '旋风连打', callout: '连击!!', range: 44, duration: 0.4 },
        { key: 'pinball', name: '弹射暴击', callout: '起飞!!', range: 30, duration: 0.38 }
      ]
    },
    zen: {
      accent: '#34d399',
      moves: [
        { key: 'zen_wave', name: '佛系净化光环', callout: '情绪稳定~', range: 62, duration: 0.46 },
        { key: 'orange_drop', name: '天降正义', callout: '咚~', range: 52, duration: 0.46 },
        { key: 'zen_munch', name: '淡定一口吞', callout: '嚼嚼嚼', range: 32, duration: 0.44 }
      ]
    }
  };

  const CUSTOM_CHARACTERS = {};

  function buildCustomCharacterDef(spec) {
    const styleKey = CUSTOM_ATTACK_PRESETS[spec.attackStyle] ? spec.attackStyle : 'hiss';
    const preset = CUSTOM_ATTACK_PRESETS[styleKey];
    const id = spec.id || `custom_${Date.now()}`;
    const shortName = (spec.name || '自定义角色').slice(0, 12);
    const callout = spec.callout || preset.moves[0].callout;
    const moves = preset.moves.map((m, i) => (i === 0 ? { ...m, callout } : { ...m }));

    return {
      id,
      isCustom: true,
      dataUrl: spec.dataUrl,
      attackStyle: styleKey,
      name: shortName,
      shortName,
      tagline: `自定义图片 / GIF 角色 · ${moves.map((m) => m.name).join(' + ')}`,
      badge: spec.badge || '自定义',
      accent: spec.accent || preset.accent,
      bgTint: 'rgba(251, 114, 153, 0.16)',
      emoji: '🖼️',
      moves,
      scrollUpLine: '上面还有未读，追！',
      scrollDownLine: '往下继续清红点！',
      victoryLines: [spec.victoryLine || `${shortName} 已将全部红点清零！`],
      draw(ctx, s) {
        // Draw crisp ground contact shadow + attack aura on canvas;
        // actual animated GIF/PNG sprite renders via synchronized <img> layer in RedDotHunterEngine
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 28, 24 * s.scaleX, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        if (s.action === 'windup' || s.action === 'attack') {
          ctx.strokeStyle = this.accent;
          ctx.globalAlpha = 0.6;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 34 + Math.sin(s.time * 28) * 4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      },
      triggerMoveVFX(vfx, actor, target, moveKey) {
        if (moveKey === 'blaster') {
          vfx.spawnLaserBeam(actor.x + actor.facing * 20, actor.y, target.x, target.y, this.accent);
        } else if (moveKey === 'claw' || moveKey === 'staff_spin') {
          vfx.spawnClawSlashes(target.x, target.y, actor.facing);
        } else if (moveKey === 'zen_wave' || moveKey === 'orange_drop') {
          vfx.spawnZenRipple(target.x, target.y);
        } else {
          vfx.spawnSonicCone(actor.x + actor.facing * 16, actor.y - 2, target.x, target.y, this.accent);
        }
        vfx.spawnText(target.x, target.y - 38, callout, '#fde047', 20, '#18181b');
      }
    };
  }

  function syncCharacterExports() {
    for (const k of Object.keys(CHARACTERS)) {
      if (CHARACTERS[k].isCustom) delete CHARACTERS[k];
    }
    for (const [id, def] of Object.entries(CUSTOM_CHARACTERS)) {
      CHARACTERS[id] = def;
    }
    NS.CHARACTER_LIST = Object.values(CHARACTERS);
  }

  function registerCustomCharacter(spec) {
    if (!spec || !spec.dataUrl) return null;
    const def = buildCustomCharacterDef(spec);
    CUSTOM_CHARACTERS[def.id] = def;
    syncCharacterExports();
    return def;
  }

  function removeCustomCharacter(id) {
    if (CUSTOM_CHARACTERS[id]) {
      delete CUSTOM_CHARACTERS[id];
      syncCharacterExports();
      return true;
    }
    return false;
  }

  function setCustomCharacters(specs = []) {
    for (const k of Object.keys(CUSTOM_CHARACTERS)) delete CUSTOM_CHARACTERS[k];
    for (const spec of specs) {
      if (spec && spec.dataUrl) {
        const def = buildCustomCharacterDef(spec);
        CUSTOM_CHARACTERS[def.id] = def;
      }
    }
    syncCharacterExports();
  }

  function getCustomCharacterSpecs() {
    return Object.values(CUSTOM_CHARACTERS).map((c) => ({
      id: c.id,
      name: c.shortName,
      badge: c.badge,
      dataUrl: c.dataUrl,
      attackStyle: c.attackStyle,
      accent: c.accent,
      callout: c.moves[0]?.callout || '哈——!!',
      victoryLine: c.victoryLines[0]
    }));
  }

  NS.CHARACTERS = CHARACTERS;
  NS.CHARACTER_LIST = Object.values(CHARACTERS);
  NS.registerCustomCharacter = registerCustomCharacter;
  NS.removeCustomCharacter = removeCustomCharacter;
  NS.setCustomCharacters = setCustomCharacters;
  NS.getCustomCharacterSpecs = getCustomCharacterSpecs;
})(typeof window !== 'undefined' ? window : globalThis);
