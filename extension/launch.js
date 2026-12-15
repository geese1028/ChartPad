/* MV3 worker. Only the extension's own connection page can be opened. */
'use strict';
const page = chrome.runtime.getURL('touch.html');
const pending = new Map();

function chartSender(sender) {
  if (sender?.id !== chrome.runtime.id || sender.frameId !== 0 || !sender.tab) return false;
  try {
    const u = new URL(sender.url);
    return u.protocol === 'https:' && /(^|\.)tradingview\.com$/.test(u.hostname) &&
      u.pathname.startsWith('/chart/') && (!sender.origin || sender.origin === u.origin);
  } catch { return false; }
}

async function showPage(tab, incognito) {
  // Query only our own extension contexts. No access to browsing history or tab URLs.
  if (chrome.runtime.getContexts) {
    const found = await chrome.runtime.getContexts({
      contextTypes: ['TAB'], documentUrls: [page], frameIds: [0], incognito
    }).catch(() => []);
    for (const c of found) {
      if (c.tabId < 0) continue;
      try { await chrome.tabs.update(c.tabId, {active: true}); }
      catch { continue; } // The user may have closed it after the context lookup.
      if (c.windowId >= 0) await chrome.windows.update(c.windowId, {focused: true}).catch(() => {});
      return;
    }
  }
  const options = {url: page, active: true};
  if (Number.isInteger(tab?.windowId) && tab.windowId >= 0) options.windowId = tab.windowId;
  await chrome.tabs.create(options);
}

function launch(tab) {
  const privateWindow = !!tab?.incognito;
  if (!pending.has(privateWindow)) {
    pending.set(privateWindow, showPage(tab, privateWindow).finally(() => pending.delete(privateWindow)));
  }
  return pending.get(privateWindow);
}
chrome.action.onClicked.addListener(tab => { launch(tab).catch(() => {}); });
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'chartpad-open-touch' || !chartSender(sender)) return false;
  launch(sender.tab).then(() => respond({ok: true}), () => respond({ok: false}));
  return true;
});
