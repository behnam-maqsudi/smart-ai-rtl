(function () {
  'use strict';

  const api = typeof browser !== 'undefined' ? browser : chrome;
  const { DEFAULT_SETTINGS, matchSiteByHostname } = globalThis.AI_RTL_CONFIG;

  function parseHttpHostname(urlString) {
    if (!urlString) return '';
    try {
      const url = new URL(urlString);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
      return url.hostname.toLowerCase();
    } catch (_) {
      return '';
    }
  }

  function updateBadgeForTab(tabId, urlString) {
    const hostname = parseHttpHostname(urlString);
    if (!hostname) {
      api.action.setBadgeText({ tabId, text: '' });
      return;
    }

    api.storage.local.get(DEFAULT_SETTINGS, (settings) => {
      if (!settings || !settings.enabled) {
        api.action.setBadgeText({ tabId, text: 'OFF' });
        api.action.setBadgeBackgroundColor({ tabId, color: '#64748b' });
        return;
      }

      const site = matchSiteByHostname(hostname, settings.customSites);
      let active = false;

      if (site) {
        const states = settings.siteStates || {};
        active = Object.prototype.hasOwnProperty.call(states, site.id)
          ? Boolean(states[site.id])
          : Boolean(site.defaultEnabled);
      } else if (settings.autoDetectAllSites) {
        active = true;
      }

      api.action.setBadgeText({ tabId, text: active ? 'RTL' : '' });
      if (active) {
        api.action.setBadgeBackgroundColor({ tabId, color: '#00c4cc' });
      }
    });
  }

  function toggleRtlForTab(tab) {
    if (!tab || !tab.url) return;
    const hostname = parseHttpHostname(tab.url);
    if (!hostname) return;

    api.storage.local.get(DEFAULT_SETTINGS, (settings) => {
      const site = matchSiteByHostname(hostname, settings.customSites);
      const nextStates = { ...(settings.siteStates || {}) };

      if (site) {
        const currentlyEnabled = Object.prototype.hasOwnProperty.call(nextStates, site.id)
          ? Boolean(nextStates[site.id])
          : Boolean(site.defaultEnabled);
        nextStates[site.id] = !currentlyEnabled;
        api.storage.local.set({ siteStates: nextStates });
      } else {
        const cleanHost = hostname.replace(/^www\./, '');
        const newSite = {
          id: `custom-${cleanHost}`,
          name: cleanHost,
          category: 'custom',
          url: `https://${hostname}`,
          hosts: [cleanHost],
          defaultEnabled: true
        };
        const nextCustom = [...(settings.customSites || []), newSite];
        nextStates[newSite.id] = true;
        api.storage.local.set({ customSites: nextCustom, siteStates: nextStates });
      }
    });
  }

  function setupContextMenus() {
    if (!api.contextMenus) return;
    try {
      api.contextMenus.removeAll(() => {
        api.contextMenus.create({
          id: 'ai-rtl-toggle-site',
          title: 'Smart AI RTL: Add / Toggle this site (Alt+Shift+R)',
          contexts: ['page', 'editable', 'selection']
        });
      });
    } catch (_) {
      // Ignore duplicate creation errors
    }
  }

  api.runtime.onInstalled.addListener((details) => {
    api.storage.local.get(DEFAULT_SETTINGS, (existing) => {
      api.storage.local.set({ ...DEFAULT_SETTINGS, ...existing });
    });
    setupContextMenus();

    if (details && details.reason === 'install' && api.tabs && api.runtime && api.runtime.getURL) {
      try {
        api.tabs.create({ url: api.runtime.getURL('welcome/welcome.html') });
      } catch (_) {}
    }
  });

  if (api.contextMenus && api.contextMenus.onClicked) {
    api.contextMenus.onClicked.addListener((info, tab) => {
      if (!tab || !tab.id) return;
      if (info.menuItemId === 'ai-rtl-toggle-site') {
        toggleRtlForTab(tab);
      }
    });
  }

  if (api.commands && api.commands.onCommand) {
    api.commands.onCommand.addListener((command) => {
      if (command !== 'toggle-site-rtl') return;
      api.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs[0]) {
          toggleRtlForTab(tabs[0]);
        }
      });
    });
  }

  api.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' || changeInfo.url) {
      updateBadgeForTab(tabId, tab.url);
    }
  });

  api.tabs.onActivated.addListener(({ tabId }) => {
    api.tabs.get(tabId, (tab) => {
      if (tab && tab.url) {
        updateBadgeForTab(tabId, tab.url);
      }
    });
  });

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    api.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs && tabs[0]) {
        updateBadgeForTab(tabs[0].id, tabs[0].url);
      }
    });
  });
})();
