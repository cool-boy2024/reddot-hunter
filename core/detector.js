/**
 * RedDot Hunter — Universal DOM Red-Dot Scanner & Site Adapters
 * Finds visible AND off-screen (scrolled above / below) unread red notification badges
 * across Bilibili, Weibo, GitHub, Discord, Slack, Xiaohongshu, Zhihu, and arbitrary websites.
 */
(function (root) {
  const NS = (root.RedDotHunterCore = root.RedDotHunterCore || {});

  const SITE_ADAPTERS = [
    {
      name: 'bilibili',
      match: (host) => /bilibili\.com$/i.test(host) || !!document.querySelector('[data-rdh-scene="bilibili"]'),
      selectors: [
        '[data-rdh-badge]:not([data-rdh-cleared="true"])',
        '.list-item .notify-number',
        '.session-item .notify-number',
        '.im-list .notify-number',
        '.msg-badge',
        '.red-point',
        '.bili-dyn-up-list__item__face__red-dot',
        '.header-entry-mini .red-num',
        '.right-entry-item .red-num',
        '.message-entry-popover .num'
      ],
      aggregateSelectors: [
        '[data-rdh-aggregate="true"]',
        '.header-entry-mini .red-num',
        '.right-entry-item .red-num'
      ],
      findClickTarget(badgeEl) {
        return (
          badgeEl.closest('[data-rdh-click-target], .chat-row, .list-item, .session-item, .tab-item, .nav-item, li, a, button') ||
          badgeEl.parentElement
        );
      }
    },
    {
      name: 'github',
      match: (host) => /github\.com$/i.test(host),
      selectors: ['.mail-status.unread', '.notification-indicator .mail-status', '.notifications-list-item.notification-unread .notification-list-item-link'],
      aggregateSelectors: ['.mail-status.unread'],
      findClickTarget(badgeEl) {
        return badgeEl.closest('li, a, button') || badgeEl;
      }
    },
    {
      name: 'weibo',
      match: (host) => /weibo\.com$/i.test(host),
      selectors: ['.woo-badge-out .woo-badge', '[class*="badge"]', '.ctrls .red-dot'],
      aggregateSelectors: [],
      findClickTarget(badgeEl) {
        return badgeEl.closest('li, a, [role="listitem"], [class*="item"]') || badgeEl.parentElement;
      }
    },
    {
      name: 'chat-apps',
      match: (host) => /(discord\.com|slack\.com|feishu\.cn|larksuite\.com|dingtalk\.com|xiaohongshu\.com|zhihu\.com|mail\.google\.com)/i.test(host),
      selectors: [
        '[class*="numberBadge"]',
        '[class*="unreadBadge"]',
        '[class*="red-dot"]',
        '[class*="redDot"]',
        '[class*="badge-count"]',
        '[data-qa="channel_sidebar_name_badge"]',
        '.CountBadge'
      ],
      aggregateSelectors: [],
      findClickTarget(badgeEl) {
        return badgeEl.closest('[role="listitem"], [role="treeitem"], li, a, button, [class*="item"], [class*="row"]') || badgeEl.parentElement;
      }
    }
  ];

  function parseRGBA(str) {
    if (!str || str === 'transparent') return null;
    const m = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) return null;
    return {
      r: Number(m[1]),
      g: Number(m[2]),
      b: Number(m[3]),
      a: m[4] === undefined ? 1 : Number(m[4])
    };
  }

  function rgbToHsv(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === rn) h = ((gn - bn) / d) % 6;
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    const s = max === 0 ? 0 : d / max;
    return { h, s, v: max };
  }

  function isNotificationRed(rgba) {
    if (!rgba || rgba.a < 0.65) return false;
    const { h, s, v } = rgbToHsv(rgba.r, rgba.g, rgba.b);
    const isRedHue = h <= 18 || h >= 330; // covers #ff3b30, #f54a45, #fa5151, #fb7299 (Bilibili pink-red)
    return isRedHue && s >= 0.48 && v >= 0.58;
  }

  function isElementHidden(el, style) {
    if (!el || !el.isConnected) return true;
    if (el.getAttribute('data-rdh-cleared') === 'true') return true;
    if (el.closest('[data-rdh-ignore="true"], #rdh-overlay-root, #rdh-hud-root')) return true;
    if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) < 0.08) return true;
    // Check ancestors for display:none (offsetParent is null unless fixed)
    if (style.position !== 'fixed' && el.offsetParent === null) return true;
    return false;
  }

  function findScrollableContainer(el) {
    let cur = el.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      const st = getComputedStyle(cur);
      const oy = st.overflowY;
      if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && cur.scrollHeight > cur.clientHeight + 8) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function classifyVisibility(el, scrollContainer) {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { state: 'hidden', rect };

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (scrollContainer) {
      const cRect = scrollContainer.getBoundingClientRect();
      // Check against container visible bounds
      if (rect.bottom <= cRect.top + 6) return { state: 'above', rect, containerRect: cRect };
      if (rect.top >= cRect.bottom - 6) return { state: 'below', rect, containerRect: cRect };
      // Also check viewport
      if (rect.bottom <= 6) return { state: 'above', rect, containerRect: cRect };
      if (rect.top >= vh - 6) return { state: 'below', rect, containerRect: cRect };
      if (rect.right <= 0 || rect.left >= vw) return { state: 'offscreen', rect, containerRect: cRect };
      return { state: 'visible', rect, containerRect: cRect };
    }

    if (rect.bottom <= 6) return { state: 'above', rect, containerRect: null };
    if (rect.top >= vh - 6) return { state: 'below', rect, containerRect: null };
    if (rect.right <= 0 || rect.left >= vw) return { state: 'offscreen', rect, containerRect: null };
    return { state: 'visible', rect, containerRect: null };
  }

  function looksLikeBadgeText(text) {
    const trimmed = (text || '').trim();
    if (!trimmed) return true; // pure dot
    if (/^\d{1,3}\+?$/.test(trimmed)) return true;
    if (/^(new|新|未读|!|•|●)$/i.test(trimmed)) return true;
    return false;
  }

  function looksLikeBadgeElement(el, style) {
    const rect = el.getBoundingClientRect();
    if (rect.width < 5 || rect.height < 5) return false;
    if (rect.width > 58 || rect.height > 34) return false;
    if (rect.width > rect.height * 3.2) return false;

    const text = (el.textContent || '').trim();
    if (!looksLikeBadgeText(text)) return false;

    // Exclude zero counts
    if (text === '0') return false;

    const rgba = parseRGBA(style.backgroundColor);
    if (!isNotificationRed(rgba)) return false;

    // Rounded pill/circle check (most red dots have border-radius >= 4px or >= 40% height)
    const br = parseFloat(style.borderTopLeftRadius) || 0;
    const isRounded = br >= Math.min(rect.width, rect.height) * 0.3 || br >= 4;
    const cls = `${el.className || ''} ${el.getAttribute('aria-label') || ''}`.toLowerCase();
    const hasHint = /(badge|dot|unread|notify|count|num|red|msg|alert|bubble|tip)/.test(cls);

    // Exclude big red buttons like "清空历史记录" or "Delete"
    if (el.tagName === 'BUTTON' && rect.width > 34 && !hasHint) return false;

    return isRounded || hasHint;
  }

  function scanRedDots(options = {}) {
    const host = (typeof location !== 'undefined' && location.hostname) || '';
    const activeAdapters = SITE_ADAPTERS.filter((a) => a.match(host));
    const candidates = new Set();
    const aggregateSet = new Set();

    // 1. Site-specific selectors
    for (const adapter of activeAdapters) {
      for (const sel of adapter.selectors) {
        try {
          document.querySelectorAll(sel).forEach((el) => candidates.add(el));
        } catch (_) {}
      }
      for (const sel of adapter.aggregateSelectors || []) {
        try {
          document.querySelectorAll(sel).forEach((el) => aggregateSet.add(el));
        } catch (_) {}
      }
    }

    // 2. Universal heuristic scan (catches any arbitrary website badges)
    if (options.universal !== false) {
      const all = document.querySelectorAll('span, div, i, em, sup, b, small, a, badge');
      const maxScan = Math.min(all.length, 4500);
      for (let i = 0; i < maxScan; i++) {
        const el = all[i];
        if (candidates.has(el)) continue;
        // Skip large containers with many children
        if (el.children.length > 2) continue;
        const st = getComputedStyle(el);
        if (isElementHidden(el, st)) continue;
        if (looksLikeBadgeElement(el, st)) {
          candidates.add(el);
        }
      }
    }

    // 3. Filter, deduplicate nested matches, and enrich metadata
    const list = [];
    for (const el of candidates) {
      const st = getComputedStyle(el);
      if (isElementHidden(el, st)) continue;
      const text = (el.textContent || '').trim();
      if (text === '0') continue;

      const scrollContainer = findScrollableContainer(el);
      const vis = classifyVisibility(el, scrollContainer);
      if (vis.state === 'hidden' || vis.state === 'offscreen') continue;

      let clickTarget = el.closest('[data-rdh-click-target], .chat-row, .list-item, .session-item, li, a, button') || el.parentElement;
      for (const adapter of activeAdapters) {
        if (adapter.findClickTarget) {
          const found = adapter.findClickTarget(el);
          if (found) {
            clickTarget = found;
            break;
          }
        }
      }

      const isAggregate =
        aggregateSet.has(el) ||
        el.getAttribute('data-rdh-aggregate') === 'true' ||
        (!scrollContainer && Number(text.replace('+', '')) > 1 && !!el.closest('nav, header, aside, [role="tablist"], .tabs, .sidebar'));

      list.push({
        id: el.getAttribute('data-rdh-id') || `rdh_${list.length}_${Math.round(vis.rect.top)}_${Math.round(vis.rect.left)}`,
        el,
        clickTarget,
        scrollContainer,
        visibility: vis.state, // 'visible' | 'above' | 'below'
        rect: vis.rect,
        isAggregate,
        label: text || '•'
      });
    }

    // Remove parent badges if a child badge is already inside them
    const deduped = list.filter((item) => !list.some((other) => other !== item && item.el.contains(other.el)));

    const summary = {
      total: deduped.length,
      leafCount: deduped.filter((d) => !d.isAggregate).length,
      visible: deduped.filter((d) => d.visibility === 'visible').length,
      above: deduped.filter((d) => d.visibility === 'above').length,
      below: deduped.filter((d) => d.visibility === 'below').length
    };

    return { targets: deduped, summary };
  }

  NS.Detector = {
    scanRedDots,
    findScrollableContainer,
    classifyVisibility
  };
})(typeof window !== 'undefined' ? window : globalThis);
