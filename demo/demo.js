/**
 * RedDot Hunter — Interactive Studio Controller
 * Supports built-in roster, custom PNG/GIF character upload (persisted in localStorage),
 * built-in kichiku voice packs + custom audio clip uploads, and bi-directional hunting.
 */
(function () {
  const core = window.RedDotHunterCore;
  const { Detector, RedDotHunterEngine } = core;

  const STORAGE_CHARS_KEY = 'rdh_custom_characters_v1';
  const STORAGE_VOICES_KEY = 'rdh_custom_voices_v1';

  const BILIBILI_ITEMS = [
    // Scrolled ABOVE viewport
    { id: 'top1', name: '哔哩哔哩系统通知', preview: '你的稿件已通过审核，快来查看数据吧~', date: '2023年7月6日', unread: 1, color: '#fb7299', initials: '官' },
    { id: 'top2', name: '创作激励小助手', preview: '本月创作激励账单已生成，点击查看明细', date: '2023年7月5日', unread: 2, color: '#f59e0b', initials: '激' },

    // Visible list items
    { id: 'm0', name: '嘟嘟嘟嘟~', preview: '嘟嘟嘟嘟~这里是还在探索属于自己...', date: '2023年7月4日', unread: 0, color: '#d97706', initials: '嘟' },
    { id: 'm1', name: 'AI漫剧教程入门、', preview: '终于等到你了，欢迎你！[脱单doge]...', date: '2023年7月4日', unread: 0, color: '#0ea5e9', initials: 'AI' },
    { id: 'm2', name: '葡萄甜心', preview: '恭喜你捕捉到一只来自万能区的宝藏u...', date: '2023年7月2日', unread: 1, color: '#e11d48', initials: '葡' },
    { id: 'm3', name: '网络安全基础入门', preview: '[给心心]感谢关注支持~为你准备...', date: '2023年7月2日', unread: 1, color: '#0284c7', initials: '安' },
    { id: 'm4', name: '3D建模系统教学', preview: '[tv_点赞]谢谢关注辣!! [tv_鼓掌]...', date: '2023年6月30日', unread: 1, color: '#64748b', initials: '3D' },
    { id: 'm5', name: '平面设计简简单单', preview: '既然关注了，以后你就是本up主的...', date: '2023年6月30日', unread: 1, color: '#1d4ed8', initials: 'PS' },
    { id: 'm6', name: '枯藤树老师', preview: '没看到这段话，我会替你可惜。它...', date: '2023年6月30日', unread: 1, color: '#854d0e', initials: '枯', selected: true },
    { id: 'm7', name: '王大飞op', preview: '谢谢你喜欢我的作品！让我知道我...', date: '2023年6月25日', unread: 1, color: '#334155', initials: '王' },
    { id: 'm8', name: 'PS教程', preview: '零基础系统学习UI设计，平面设计...', date: '2023年6月15日', unread: 1, color: '#0369a1', initials: 'PS' },
    { id: 'm9', name: '读客熊猫君', preview: '热爱学习的你！被我发现了！·关注...', date: '2023年5月15日', unread: 1, color: '#475569', initials: '熊' },
    { id: 'm10', name: '魏老师MATH', preview: '学霸你来啦，快学起来吧，让我们...', date: '2022年12月8日', unread: 1, color: '#6366f1', initials: '数' },
    { id: 'm11', name: '猫行长', preview: '恭喜你又发现了一个宝藏up主[脸红]', date: '2022年7月15日', unread: 1, color: '#ca8a04', initials: '猫' },
    { id: 'm12', name: '大宽大宽', preview: '谢谢你的关注！~【五分钟高中物...', date: '2022年7月10日', unread: 1, color: '#4f46e5', initials: '宽' },

    // Scrolled BELOW viewport
    { id: 'bot1', name: '哈基米情报局', preview: '圆头耄耋哈气高清合集已更新！', date: '2022年7月2日', unread: 1, color: '#ea580c', initials: '哈' },
    { id: 'bot2', name: '吉伊卡哇讨伐队', preview: '乌萨奇喊你一起去清理未读红点！呀哈~', date: '2022年6月28日', unread: 1, color: '#eab308', initials: '兔' },
    { id: 'bot3', name: '豚门情绪稳定禅院', preview: '头上的橘子很稳，提醒你记得清红点', date: '2022年6月19日', unread: 1, color: '#10b981', initials: '豚' },
    { id: 'bot4', name: '强迫症治愈联盟', preview: '最后一条未读！干掉它就彻底清爽了！', date: '2022年6月10日', unread: 1, color: '#ec4899', initials: '治' }
  ];

  const WECHAT_ITEMS = [
    { id: 'w0', name: '产品需求评审群 (48)', preview: '@所有人 明早 9:30 对齐一下新版方案', date: '刚刚', unread: 5, color: '#07c160', initials: '产' },
    { id: 'w1', name: '订阅号消息', preview: '18 篇未读推送：AI Agent 最新进展...', date: '10:21', unread: 1, color: '#2563eb', initials: '订' },
    { id: 'w2', name: '文件传输助手', preview: '[图片] screenshot.png', date: '昨天', unread: 0, color: '#0ea5e9', initials: '文' },
    { id: 'w3', name: '老板', preview: '收到请回复一下', date: '昨天', unread: 1, color: '#334155', initials: '老' },
    { id: 'w4', name: '前端摸鱼交流群', preview: '哈哈哈这个哈基米清红点太爽了', date: '星期五', unread: 12, color: '#f59e0b', initials: '摸' },
    { id: 'w5', name: '快递菜鸟驿站', preview: '您有 2 个包裹已到达丰巢柜', date: '星期四', unread: 2, color: '#0284c7', initials: '递' },
    { id: 'w6', name: '设计走查反馈群', preview: 'Figma 已更新 3 处间距，请查收', date: '星期三', unread: 1, color: '#ec4899', initials: '设' },
    { id: 'w7', name: '物业服务中心', preview: '本周六上午停水检修通知', date: '星期二', unread: 1, color: '#64748b', initials: '物' },
    { id: 'w8', name: '健身打卡监督群', preview: '今天谁还没打卡？', date: '星期一', unread: 3, color: '#ef4444', initials: '健' },
    { id: 'w9', name: '家庭相亲相爱一家人', preview: '[链接] 原来橘子还能这么吃', date: '上周', unread: 8, color: '#10b981', initials: '家' },
    { id: 'w10', name: '银行信用卡通知', preview: '本月账单已出炉，请按时还款', date: '上周', unread: 1, color: '#6366f1', initials: '银' },
    { id: 'w11', name: '外卖红包福利群', preview: '快领 20-15 满减神券！', date: '两周前', unread: 1, color: '#f97316', initials: '外' },
    { id: 'w12', name: '系统安全提醒', preview: '您已在 MacBook Pro 上登录桌面端', date: '两周前', unread: 1, color: '#475569', initials: '安' }
  ];

  const MULTIAPP_ITEMS = [
    // Scrolled ABOVE viewport
    { id: 'ma_top1', name: '微信 · 文件传输助手提醒', preview: '[未读提醒] 刚刚同步了 3 份待查收文档', date: '刚刚', unread: 2, color: '#07c160', initials: '微' },
    { id: 'ma_top2', name: '钉钉 · 项目审批通知', preview: '有 1 条新的流程待你确认，请及时查看', date: '2分钟前', unread: 1, color: '#2563eb', initials: '钉' },

    // Visible cross-app notifications
    { id: 'ma0', name: '微信 · 产品设计评审群 (62)', preview: '@所有人 下午 3 点在会议室过一版方案', date: '10:32', unread: 12, color: '#07c160', initials: '微' },
    { id: 'ma1', name: '小红书 · 消息与赞藏', preview: '你的笔记刚收到 8 条新评论和 15 个赞', date: '10:18', unread: 8, color: '#ff2442', initials: '红' },
    { id: 'ma2', name: 'B站 · 葡萄甜心', preview: '恭喜你捕捉到一只来自万能区的宝藏 UP 主...', date: '09:50', unread: 1, color: '#fb7299', initials: 'B' },
    { id: 'ma3', name: '飞书 · 全员公告频道', preview: '[公告] 本周版本发布与排期同步表已更新', date: '昨天', unread: 3, color: '#00d6b9', initials: '飞' },
    { id: 'ma4', name: '微博 · 互动消息', preview: '有人转发并评论了你昨晚的动态', date: '昨天', unread: 5, color: '#e6162d', initials: '博' },
    { id: 'ma5', name: 'GitHub · Notifications', preview: 'PR #42 merged · 2 new review comments', date: '昨天', unread: 4, color: '#334155', initials: 'GH', selected: true },
    { id: 'ma6', name: 'QQ · 摸鱼交流大群', preview: '[动画表情] 哈哈哈快看这个清红点插件', date: '星期五', unread: 26, color: '#0ea5e9', initials: 'QQ' },
    { id: 'ma7', name: '钉钉 · 日报提醒', preview: '今日工作日报尚未提交，点击立即填写', date: '星期五', unread: 1, color: '#1d4ed8', initials: '钉' },
    { id: 'ma8', name: 'Gmail · 订阅周刊', preview: 'Weekly Dev Digest: 12 new releases', date: '星期四', unread: 6, color: '#ea4335', initials: '邮' },
    { id: 'ma9', name: '知乎 · 私信与邀请', preview: '邀请你回答「有哪些专治强迫症的神器？」', date: '星期三', unread: 2, color: '#0066ff', initials: '知' },

    // Scrolled BELOW viewport
    { id: 'ma_bot1', name: 'Slack · #engineering-alerts', preview: 'Build #1084 passed all checks in 42s', date: '星期二', unread: 3, color: '#611f69', initials: 'SL' },
    { id: 'ma_bot2', name: 'Discord · Indie Devs', preview: 'New release showcase channel unlocked!', date: '星期一', unread: 9, color: '#5865f2', initials: 'DC' },
    { id: 'ma_bot3', name: 'B站 · 猫行长', preview: '恭喜你又发现了一个宝藏 UP 主 [脸红]', date: '上周', unread: 1, color: '#ca8a04', initials: '猫' },
    { id: 'ma_bot4', name: '强迫症治愈联盟', preview: '最后一条未读！干掉它就彻底清爽了！', date: '上周', unread: 1, color: '#ec4899', initials: '治' }
  ];

  let currentScene = 'multiapp';
  let items = [];
  let selectedCharId = 'hakimi';
  let tabReplyUnread = 2;
  let tabAtUnread = 1;
  let pendingUploadDataUrl = null;

  const chatListEl = document.getElementById('chat-list');
  const sidebarBadgeEl = document.getElementById('sidebar-total-badge');
  const tabTotalBadgeEl = document.getElementById('tab-total-badge');
  const tabReplyBadgeEl = document.getElementById('tab-reply-badge');
  const tabAtBadgeEl = document.getElementById('tab-at-badge');
  const hudUnreadNumEl = document.getElementById('hud-unread-num');
  const hudUnreadBreakdownEl = document.getElementById('hud-unread-breakdown');
  const scrollRadarPillEl = document.getElementById('scroll-radar-pill');
  const charGridEl = document.getElementById('character-grid');
  const movesRowEl = document.getElementById('moves-row');
  const taglineEl = document.getElementById('selected-char-tagline');
  const btnLaunch = document.getElementById('btn-launch-hunt');
  const btnCharEmoji = document.getElementById('btn-char-emoji');
  const btnCharName = document.getElementById('btn-char-name');
  const uploadPanel = document.getElementById('upload-panel');
  const inpCharFile = document.getElementById('inp-char-file');
  const uploadPreviewImg = document.getElementById('upload-preview-img');
  const uploadPlaceholder = document.getElementById('upload-placeholder');
  const btnClearCustomVoice = document.getElementById('btn-clear-custom-voice');
  const selVoiceMode = document.getElementById('sel-voice-mode');
  const sbGridEl = document.getElementById('soundboard-grid');
  const sbCountPillEl = document.getElementById('sb-count-pill');
  const sbStatusTextEl = document.getElementById('sb-status-text');
  const btnToggleChaos = document.getElementById('btn-toggle-chaos');
  const btnToggleSbCollapse = document.getElementById('btn-toggle-sb-collapse');
  const sbTabsWrap = document.getElementById('sb-category-tabs');
  let activeSbCategory = '全部';
  let sbCollapsed = false;

  const engine = new RedDotHunterEngine({
    characterId: selectedCharId,
    soundEnabled: true,
    onBadgeCleared(target) {
      handleBadgeCleared(target.el);
    },
    onStateChange() {
      updateCounters();
    }
  });

  function loadPersistedCustomAssets() {
    try {
      const savedChars = JSON.parse(localStorage.getItem(STORAGE_CHARS_KEY) || '[]');
      if (Array.isArray(savedChars) && savedChars.length > 0) {
        core.setCustomCharacters(savedChars);
      }
    } catch (_) {}
    try {
      const savedVoices = JSON.parse(localStorage.getItem(STORAGE_VOICES_KEY) || '{}');
      if (savedVoices && typeof savedVoices === 'object') {
        engine.loadCustomVoices(savedVoices);
      }
    } catch (_) {}
  }

  function persistCustomChars() {
    try {
      localStorage.setItem(STORAGE_CHARS_KEY, JSON.stringify(core.getCustomCharacterSpecs()));
    } catch (_) {}
  }

  function persistCustomVoices() {
    try {
      localStorage.setItem(STORAGE_VOICES_KEY, JSON.stringify(engine.sound.getCustomVoices()));
    } catch (_) {}
  }

  function cloneSceneItems(scene) {
    const src = scene === 'multiapp' ? MULTIAPP_ITEMS : scene === 'wechat' ? WECHAT_ITEMS : BILIBILI_ITEMS;
    return src.map((x) => ({ ...x }));
  }

  function renderChatList() {
    chatListEl.innerHTML = '';
    for (const item of items) {
      const row = document.createElement('div');
      row.className = `chat-row${item.selected ? ' selected' : ''}`;
      row.setAttribute('role', 'listitem');
      row.setAttribute('data-item-id', item.id);
      row.setAttribute('data-rdh-click-target', 'true');

      row.innerHTML = `
        <div class="chat-avatar" style="background:${item.color}">${item.initials}</div>
        <div class="chat-meta">
          <div class="chat-top">
            <span class="chat-name">${item.name}</span>
            <span class="chat-date">${item.date}</span>
          </div>
          <div class="chat-bottom">
            <span class="chat-preview">${item.preview}</span>
            ${
              item.unread > 0
                ? `<span class="red-badge" data-rdh-badge="true" data-item-badge="${item.id}">${item.unread}</span>`
                : ''
            }
          </div>
        </div>
      `;

      row.addEventListener('click', () => {
        document.querySelectorAll('.chat-row.selected').forEach((r) => r.classList.remove('selected'));
        row.classList.add('selected');
        if (item.unread > 0) {
          item.unread = 0;
          const b = row.querySelector('[data-rdh-badge]');
          if (b) b.remove();
          updateCounters();
        }
      });

      chatListEl.appendChild(row);
    }

    requestAnimationFrame(() => {
      chatListEl.scrollTop = currentScene === 'bilibili' ? 148 : currentScene === 'multiapp' ? 148 : 96;
      updateCounters();
    });
  }

  function handleBadgeCleared(badgeEl) {
    if (!badgeEl) return;
    const itemId = badgeEl.getAttribute('data-item-badge');
    if (itemId) {
      const found = items.find((i) => i.id === itemId);
      if (found) found.unread = 0;
      const row = badgeEl.closest('.chat-row');
      if (row) {
        row.classList.add('just-read');
        setTimeout(() => row.classList.remove('just-read'), 380);
      }
    } else if (badgeEl === tabReplyBadgeEl) {
      tabReplyUnread = 0;
    } else if (badgeEl === tabAtBadgeEl) {
      tabAtUnread = 0;
    } else if (badgeEl === sidebarBadgeEl || badgeEl === tabTotalBadgeEl) {
      items.forEach((i) => (i.unread = 0));
    }
    updateCounters();
  }

  function setAggregateBadge(el, count) {
    if (count > 0) {
      el.textContent = String(count);
      el.removeAttribute('data-rdh-cleared');
      el.style.visibility = 'visible';
      el.style.opacity = '1';
      el.style.transform = 'scale(1)';
      el.style.display = 'inline-flex';
    } else {
      el.textContent = '0';
      el.setAttribute('data-rdh-cleared', 'true');
      el.style.display = 'none';
    }
  }

  function updateCounters() {
    const listUnreadRows = items.filter((i) => i.unread > 0).length;
    setAggregateBadge(sidebarBadgeEl, listUnreadRows);
    setAggregateBadge(tabTotalBadgeEl, listUnreadRows);
    setAggregateBadge(tabReplyBadgeEl, tabReplyUnread);
    setAggregateBadge(tabAtBadgeEl, tabAtUnread);

    const extraTabs = (tabReplyUnread > 0 ? 1 : 0) + (tabAtUnread > 0 ? 1 : 0);
    const totalBadges = listUnreadRows + extraTabs;
    hudUnreadNumEl.textContent = String(totalBadges);
    hudUnreadNumEl.classList.toggle('zero', totalBadges === 0);
    hudUnreadBreakdownEl.textContent = totalBadges === 0 ? '强迫症已治愈！' : `列表 ${listUnreadRows} · 标签 ${extraTabs}`;

    const scan = Detector.scanRedDots({ universal: false });
    const leafAbove = scan.targets.filter((t) => !t.isAggregate && t.visibility === 'above').length;
    const leafVis = scan.targets.filter((t) => !t.isAggregate && t.visibility === 'visible').length;
    const leafBelow = scan.targets.filter((t) => !t.isAggregate && t.visibility === 'below').length;
    scrollRadarPillEl.textContent =
      totalBadges === 0 ? '已全部清零 ✓' : `上方 ${leafAbove} · 当前屏 ${leafVis} · 下方 ${leafBelow}`;
  }

  function renderCharacters() {
    charGridEl.innerHTML = '';
    for (const char of core.CHARACTER_LIST) {
      const card = document.createElement('button');
      card.className = `char-card${char.id === selectedCharId ? ' selected' : ''}`;
      card.setAttribute('data-char-id', char.id);
      card.style.setProperty('--char-accent', char.accent);

      if (char.isCustom) {
        card.innerHTML = `
          <span class="char-del-btn" data-del-char="${char.id}" title="删除自定义角色">×</span>
          <img class="char-custom-img" src="${char.dataUrl}" alt="${char.shortName}" />
          <div class="char-name">${char.shortName}</div>
          <div class="char-badge">${char.badge}</div>
        `;
      } else {
        card.innerHTML = `
          <canvas class="char-preview" width="136" height="136" data-char-preview="${char.id}"></canvas>
          <div class="char-name">${char.shortName}</div>
          <div class="char-badge">${char.badge}</div>
        `;
      }

      card.addEventListener('click', (e) => {
        const delId = e.target.getAttribute && e.target.getAttribute('data-del-char');
        if (delId) {
          e.stopPropagation();
          core.removeCustomCharacter(delId);
          persistCustomChars();
          if (selectedCharId === delId) selectedCharId = 'hakimi';
          renderCharacters();
          selectCharacter(selectedCharId);
          return;
        }
        selectCharacter(char.id);
      });
      charGridEl.appendChild(card);
    }
    startPreviewLoop();
    renderMoves();
  }

  let previewLoopRunning = false;
  function startPreviewLoop() {
    if (previewLoopRunning) return;
    previewLoopRunning = true;
    const startTs = performance.now();
    const tick = (now) => {
      const t = (now - startTs) / 1000;
      document.querySelectorAll('canvas[data-char-preview]').forEach((cv) => {
        const cid = cv.getAttribute('data-char-preview');
        const char = core.CHARACTERS[cid];
        if (!char || char.isCustom) return;
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.save();
        ctx.translate(cv.width / 2, cv.height / 2 + 8);
        ctx.scale(1.65, 1.65);
        char.draw(ctx, {
          time: t,
          facing: 1,
          scaleX: 1,
          scaleY: 1,
          action: cid === selectedCharId ? 'windup' : 'idle',
          moveKey: char.moves[0].key,
          actionProgress: 0.5
        });
        ctx.restore();
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function updateVoiceControlsState() {
    const custom = engine.sound.getCustomVoices()[selectedCharId];
    const hasCustom = !!(custom && (custom.attack || custom.victory));
    btnClearCustomVoice.classList.toggle('hidden', !hasCustom);
    const isChaos = engine.sound.voiceMode === 'chaos_meme';
    if (btnToggleChaos) {
      btnToggleChaos.classList.toggle('active-chaos', isChaos);
      btnToggleChaos.textContent = isChaos ? '🎲 随机连爆已开 (切回角色音效)' : '🎲 开启随机短梗连爆';
    }
    renderSoundboard();
  }

  function renderSoundboard() {
    if (!sbGridEl) return;
    const allClips = Array.isArray(core.MEME_SOUNDBOARD) ? core.MEME_SOUNDBOARD : [];
    if (sbCountPillEl) sbCountPillEl.textContent = `${allClips.length} 条短促音效`;

    const filtered = activeSbCategory === '全部'
      ? allClips
      : allClips.filter((c) => c.category === activeSbCategory);

    const charCustom = engine.sound.getCustomVoices()[selectedCharId] || {};
    const boundAttackId = typeof charCustom.attack === 'string' && charCustom.attack.startsWith('sb:') ? charCustom.attack.slice(3) : null;
    const boundVictoryId = typeof charCustom.victory === 'string' && charCustom.victory.startsWith('sb:') ? charCustom.victory.slice(3) : null;
    const activeChar = core.CHARACTERS[selectedCharId];

    if (sbStatusTextEl) {
      if (engine.sound.voiceMode === 'chaos_meme') {
        sbStatusTextEl.textContent = `🎲 当前处于「随机短梗连爆」：每清一个红点随机触发 1 条短促打击音效（共 ${allClips.length} 条）`;
      } else if (boundAttackId || boundVictoryId) {
        const atkName = boundAttackId && core.MEME_SOUNDBOARD_MAP[boundAttackId] ? core.MEME_SOUNDBOARD_MAP[boundAttackId].name : '内置短音效';
        const vicName = boundVictoryId && core.MEME_SOUNDBOARD_MAP[boundVictoryId] ? core.MEME_SOUNDBOARD_MAP[boundVictoryId].name : '内置短音效';
        sbStatusTextEl.textContent = `${activeChar ? activeChar.shortName : '当前角色'} 已绑定：攻击「${atkName}」 · 胜利「${vicName}」`;
      } else {
        sbStatusTextEl.textContent = '全部精剪至 0.3s–0.7s 一击即停（无拖尾音乐）· 点击试听，点 ⚔ / 🏆 绑定';
      }
    }

    sbGridEl.innerHTML = '';
    for (const clip of filtered) {
      const isAtk = boundAttackId === clip.id;
      const isVic = boundVictoryId === clip.id;
      const chip = document.createElement('div');
      chip.className = `sb-chip${isAtk ? ' bound-attack' : ''}${isVic ? ' bound-victory' : ''}`;
      chip.innerHTML = `
        <button class="sb-play-btn" type="button" title="点击试听 ${clip.name} (${clip.durationSec}s)">
          <div class="sb-name">▶ ${clip.name}</div>
          <div class="sb-meta">${clip.badge} · ${clip.durationSec}s</div>
        </button>
        <div class="sb-bind-group">
          <button class="sb-bind-btn${isAtk ? ' active' : ''}" type="button" data-bind-slot="attack" title="设为当前角色攻击配音">⚔</button>
          <button class="sb-bind-btn${isVic ? ' active' : ''}" type="button" data-bind-slot="victory" title="设为当前角色胜利配音">🏆</button>
        </div>
      `;

      const playBtn = chip.querySelector('.sb-play-btn');
      playBtn.addEventListener('click', () => {
        document.querySelectorAll('.sb-chip.playing').forEach((el) => el.classList.remove('playing'));
        chip.classList.add('playing');
        engine.playSoundboardClip(clip.id);
        setTimeout(() => chip.classList.remove('playing'), Math.max(450, Math.round(clip.durationSec * 1000)));
      });

      chip.querySelectorAll('.sb-bind-btn').forEach((bindBtn) => {
        bindBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const slot = bindBtn.getAttribute('data-bind-slot');
          const alreadyBound = slot === 'attack' ? isAtk : isVic;
          engine.bindSoundboardClip(selectedCharId, slot, alreadyBound ? null : clip.id);
          if (!alreadyBound) {
            if (engine.sound.voiceMode !== 'kichiku') {
              engine.setVoiceMode('kichiku');
              if (selVoiceMode) selVoiceMode.value = 'kichiku';
            }
            engine.playSoundboardClip(clip.id);
          }
          persistCustomVoices();
          updateVoiceControlsState();
        });
      });

      sbGridEl.appendChild(chip);
    }
  }

  function selectCharacter(id) {
    if (!core.CHARACTERS[id]) id = 'hakimi';
    selectedCharId = id;
    engine.setCharacter(id);
    const char = core.CHARACTERS[id];
    btnCharEmoji.textContent = char.emoji;
    btnCharName.textContent = char.shortName;
    taglineEl.textContent = char.tagline;

    document.querySelectorAll('.char-card').forEach((card) => {
      card.classList.toggle('selected', card.getAttribute('data-char-id') === id);
    });
    updateVoiceControlsState();
    renderMoves();
  }

  function renderMoves() {
    const char = core.CHARACTERS[selectedCharId];
    if (!char) return;
    taglineEl.textContent = char.tagline;
    movesRowEl.innerHTML = '';
    char.moves.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.className = 'move-btn';
      btn.innerHTML = `
        <div class="move-title">${idx + 1}. ${m.name}</div>
        <div class="move-callout">台词「${m.callout}」 · 点击单发演示</div>
      `;
      btn.addEventListener('click', () => {
        const scan = Detector.scanRedDots({ universal: false });
        const vis = scan.targets.find((t) => !t.isAggregate && t.visibility === 'visible') || scan.targets[0];
        if (vis) {
          engine.demoSingleMove(vis.el, idx);
        } else {
          resetAllDots();
          setTimeout(() => {
            const fresh = Detector.scanRedDots({ universal: false }).targets.find((t) => !t.isAggregate && t.visibility === 'visible');
            if (fresh) engine.demoSingleMove(fresh.el, idx);
          }, 80);
        }
      });
      movesRowEl.appendChild(btn);
    });
  }

  function resetAllDots() {
    if (engine.running) engine.abort();
    items = cloneSceneItems(currentScene);
    tabReplyUnread = 2;
    tabAtUnread = 1;
    renderChatList();
  }

  function spawnRandomDots(count = 5) {
    const readItems = items.filter((i) => i.unread === 0);
    for (let i = 0; i < count; i++) {
      if (readItems.length > 0) {
        const pick = readItems.splice(Math.floor(Math.random() * readItems.length), 1)[0];
        pick.unread = Math.floor(Math.random() * 4) + 1;
      } else {
        items.push({
          id: `extra_${Date.now()}_${i}`,
          name: `新来的未读 UP #${items.length + 1}`,
          preview: '又冒出来一个小红点，快让角色来清掉！',
          date: '刚刚',
          unread: 1,
          color: '#fb7299',
          initials: '新'
        });
      }
    }
    const prevScroll = chatListEl.scrollTop;
    renderChatList();
    requestAnimationFrame(() => {
      chatListEl.scrollTop = prevScroll;
      updateCounters();
    });
  }

  function readFileAsDataUrl(file, cb) {
    const reader = new FileReader();
    reader.onload = () => cb(reader.result);
    reader.readAsDataURL(file);
  }

  function handleImageSelected(file) {
    if (!file || !file.type.startsWith('image/')) return;
    readFileAsDataUrl(file, (dataUrl) => {
      pendingUploadDataUrl = dataUrl;
      uploadPreviewImg.src = dataUrl;
      uploadPreviewImg.classList.remove('hidden');
      uploadPlaceholder.classList.add('hidden');
      const nameInput = document.getElementById('inp-char-name');
      if (!nameInput.value.trim()) {
        nameInput.value = file.name.replace(/\.[^.]+$/, '').slice(0, 10);
      }
    });
  }

  // Bind UI events
  btnLaunch.addEventListener('click', () => engine.startHunt({ universal: false }));
  document.getElementById('btn-reset-dots').addEventListener('click', resetAllDots);
  document.getElementById('btn-add-dots').addEventListener('click', () => spawnRandomDots(5));
  selVoiceMode.addEventListener('change', (e) => {
    engine.setVoiceMode(e.target.value);
    updateVoiceControlsState();
  });
  document.getElementById('chk-turbo').addEventListener('change', (e) => engine.setSpeed(e.target.checked ? 1.7 : 1.0));
  chatListEl.addEventListener('scroll', () => updateCounters(), { passive: true });

  // Soundboard interactions
  if (btnToggleChaos) {
    btnToggleChaos.addEventListener('click', () => {
      const next = engine.sound.voiceMode === 'chaos_meme' ? 'kichiku' : 'chaos_meme';
      engine.setVoiceMode(next);
      if (selVoiceMode) selVoiceMode.value = next;
      updateVoiceControlsState();
      if (next === 'chaos_meme') engine.sound.previewVoice(selectedCharId, 'attack');
    });
  }

  if (btnToggleSbCollapse) {
    btnToggleSbCollapse.addEventListener('click', () => {
      sbCollapsed = !sbCollapsed;
      if (sbTabsWrap) sbTabsWrap.classList.toggle('hidden', sbCollapsed);
      if (sbGridEl) sbGridEl.classList.toggle('hidden', sbCollapsed);
      btnToggleSbCollapse.textContent = sbCollapsed ? '展开 35 条语音盒' : '收起语音盒';
    });
  }

  if (sbTabsWrap) {
    sbTabsWrap.querySelectorAll('.sb-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        sbTabsWrap.querySelectorAll('.sb-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        activeSbCategory = tab.getAttribute('data-sb-cat') || '全部';
        renderSoundboard();
      });
    });
  }

  // Custom Character Upload Drawer
  document.getElementById('btn-open-upload').addEventListener('click', () => uploadPanel.classList.toggle('hidden'));
  document.getElementById('btn-close-upload').addEventListener('click', () => uploadPanel.classList.add('hidden'));
  inpCharFile.addEventListener('change', (e) => handleImageSelected(e.target.files[0]));

  const dropzone = document.getElementById('char-dropzone');
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.style.borderColor = '#fb7299';
  });
  dropzone.addEventListener('dragleave', () => {
    dropzone.style.borderColor = '';
  });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.style.borderColor = '';
    handleImageSelected(e.dataTransfer.files[0]);
  });

  document.getElementById('btn-save-custom-char').addEventListener('click', () => {
    if (!pendingUploadDataUrl) {
      alert('请先选择一张 PNG / JPG / WebP / GIF 图片');
      return;
    }
    const name = document.getElementById('inp-char-name').value.trim() || '自定义角色';
    const attackStyle = document.getElementById('inp-char-style').value;
    const callout = document.getElementById('inp-char-callout').value.trim() || '红点受死!';
    const created = core.registerCustomCharacter({
      name,
      dataUrl: pendingUploadDataUrl,
      attackStyle,
      callout,
      badge: '自定义'
    });
    if (created) {
      persistCustomChars();
      renderCharacters();
      selectCharacter(created.id);
      uploadPanel.classList.add('hidden');
      pendingUploadDataUrl = null;
      uploadPreviewImg.classList.add('hidden');
      uploadPlaceholder.classList.remove('hidden');
      document.getElementById('inp-char-name').value = '';
      document.getElementById('inp-char-callout').value = '';
    }
  });

  // Voice Pack preview & custom upload
  document.getElementById('btn-preview-voice').addEventListener('click', () => {
    engine.sound.previewVoice(selectedCharId, 'victory');
  });

  document.getElementById('inp-voice-attack').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    readFileAsDataUrl(f, (dataUrl) => {
      engine.setCustomVoice(selectedCharId, 'attack', dataUrl);
      persistCustomVoices();
      updateVoiceControlsState();
      engine.sound.previewVoice(selectedCharId, 'attack');
    });
  });

  document.getElementById('inp-voice-victory').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    readFileAsDataUrl(f, (dataUrl) => {
      engine.setCustomVoice(selectedCharId, 'victory', dataUrl);
      persistCustomVoices();
      updateVoiceControlsState();
      engine.sound.previewVoice(selectedCharId, 'victory');
    });
  });

  btnClearCustomVoice.addEventListener('click', () => {
    engine.setCustomVoice(selectedCharId, 'attack', null);
    engine.setCustomVoice(selectedCharId, 'victory', null);
    persistCustomVoices();
    updateVoiceControlsState();
  });

  document.querySelectorAll('.scene-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.scene-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      currentScene = tab.getAttribute('data-scene');
      const shell = document.querySelector('.app-shell');
      shell.classList.toggle('theme-wechat', currentScene === 'wechat');
      document.querySelector('.bili-logo').textContent =
        currentScene === 'multiapp' ? 'All Apps' : currentScene === 'wechat' ? 'WeChat 桌面端' : 'bilibili';
      document.getElementById('drawer-title').textContent =
        currentScene === 'multiapp' ? '全平台消息' : currentScene === 'wechat' ? '聊天' : '消息';
      resetAllDots();
    });
  });

  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && e.code === 'KeyR') {
      e.preventDefault();
      engine.startHunt({ universal: false });
    }
  });

  loadPersistedCustomAssets();
  items = cloneSceneItems(currentScene);
  renderChatList();
  renderCharacters();
  selectCharacter('hakimi');
})();
