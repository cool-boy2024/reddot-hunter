/**
 * RedDot Hunter — Extension Service Worker (MV3)
 * Handles global hotkey command & per-tab red-dot badge indicator.
 */
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'launch-hunt') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;
  chrome.tabs.sendMessage(tab.id, { type: 'RDH_START_HUNT' }).catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'RDH_BADGE_COUNT' && sender.tab && sender.tab.id) {
    const count = Number(msg.count) || 0;
    chrome.action.setBadgeText({
      tabId: sender.tab.id,
      text: count > 0 ? (count > 99 ? '99+' : String(count)) : ''
    });
    chrome.action.setBadgeBackgroundColor({
      tabId: sender.tab.id,
      color: '#f24848'
    });
  }
});
