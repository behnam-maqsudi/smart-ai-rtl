(function () {
  'use strict';

  const {
    getNamespace,
    hasNativeBrowserNamespace,
    callAsync,
    getRuntimeURL
  } = globalThis.AI_RTL_API;
  const api = getNamespace();
  const { DEFAULT_SETTINGS, matchSiteByHostname, migrateSettings } = globalThis.AI_RTL_CONFIG;

  function parseHttpUrl(urlString) {
    if (!urlString) return { hostname: '', origin: '' };
    try {
      const url = new URL(urlString);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return { hostname: '', origin: '' };
      }
      return {
        hostname: url.hostname.toLowerCase(),
        origin: url.origin
      };
    } catch (_) {
      return { hostname: '', origin: '' };
    }
  }

  async function setBadgeSafe(tabId, text, color) {
    if (!api.action || !api.action.setBadgeText || !Number.isInteger(tabId)) return;
    try {
      await callAsync(api.action, 'setBadgeText', { tabId, text });
      if (color && api.action.setBadgeBackgroundColor) {
        await callAsync(api.action, 'setBadgeBackgroundColor', { tabId, color });
      }
    } catch (_) {
      // Ignore closed tabs or environments (e.g. mobile browsers) without badge APIs
    }
  }

  async function updateBadgeForTab(tabId, urlString) {
    const { hostname } = parseHttpUrl(urlString);
    if (!hostname) {
      await setBadgeSafe(tabId, '');
      return;
    }

    try {
      const settings = (await callAsync(api.storage.local, 'get', DEFAULT_SETTINGS)) || DEFAULT_SETTINGS;
      if (!settings.enabled) {
        await setBadgeSafe(tabId, 'OFF', '#64748b');
        return;
      }

      const site = matchSiteByHostname(hostname, settings.customSites, urlString);
      let active = false;

      if (site) {
        const states = settings.siteStates || {};
        active = Object.prototype.hasOwnProperty.call(states, site.id)
          ? Boolean(states[site.id])
          : Boolean(site.defaultEnabled);
      } else if (settings.autoDetectAllSites) {
        active = true;
      }

      await setBadgeSafe(tabId, active ? 'RTL' : '', active ? '#0B6660' : '');
    } catch (_) {}
  }

  async function toggleRtlForTab(tab) {
    if (!tab || !tab.url) return;
    const { hostname, origin } = parseHttpUrl(tab.url);
    if (!hostname) return;

    try {
      const settings = (await callAsync(api.storage.local, 'get', DEFAULT_SETTINGS)) || DEFAULT_SETTINGS;
      const site = matchSiteByHostname(hostname, settings.customSites, tab.url);
      const nextStates = { ...(settings.siteStates || {}) };

      if (site) {
        const currentlyEnabled = Object.prototype.hasOwnProperty.call(nextStates, site.id)
          ? Boolean(nextStates[site.id])
          : Boolean(site.defaultEnabled);
        nextStates[site.id] = !currentlyEnabled;
        await callAsync(api.storage.local, 'set', { siteStates: nextStates });
      } else {
        const cleanHost = hostname.replace(/^www\./, '');
        const newSite = {
          id: `custom-${cleanHost}`,
          name: cleanHost,
          category: 'custom',
          url: origin || `https://${hostname}`,
          hosts: [cleanHost],
          defaultEnabled: true
        };
        const nextCustom = [newSite, ...(settings.customSites || [])];
        nextStates[newSite.id] = true;
        await callAsync(api.storage.local, 'set', {
          customSites: nextCustom,
          siteStates: nextStates
        });
      }
    } catch (_) {}
  }

  async function setupContextMenus() {
    if (!api.contextMenus) return;
    const menuTitle =
      (api.i18n && typeof api.i18n.getMessage === 'function' && api.i18n.getMessage('contextMenuToggle')) ||
      'RightFlow: Add / Toggle this site';
    const menuProps = {
      id: 'ai-rtl-toggle-site',
      title: menuTitle,
      contexts: ['page', 'editable', 'selection']
    };

    try {
      await callAsync(api.contextMenus, 'removeAll');
      if (hasNativeBrowserNamespace()) {
        api.contextMenus.create(menuProps);
      } else {
        api.contextMenus.create(menuProps, () => {
          void (api.runtime && api.runtime.lastError);
        });
      }
    } catch (_) {
      // Ignore duplicate creation or unsupported mobile errors
    }
  }

  api.runtime.onInstalled.addListener(async (details) => {
    try {
      const existing = await callAsync(api.storage.local, 'get', null);
      const migrated = migrateSettings(existing);
      await callAsync(api.storage.local, 'set', migrated);
    } catch (_) {}

    await setupContextMenus();

    if (details && details.reason === 'install' && api.tabs) {
      try {
        await callAsync(api.tabs, 'create', { url: getRuntimeURL('welcome/welcome.html') });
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
    api.commands.onCommand.addListener(async (command) => {
      if (command !== 'toggle-site-rtl') return;
      try {
        const tabs = await callAsync(api.tabs, 'query', { active: true, currentWindow: true });
        if (tabs && tabs[0]) {
          await toggleRtlForTab(tabs[0]);
        }
      } catch (_) {}
    });
  }

  api.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' || changeInfo.url) {
      updateBadgeForTab(tabId, tab && tab.url);
    }
  });

  api.tabs.onActivated.addListener(async ({ tabId }) => {
    try {
      const tab = await callAsync(api.tabs, 'get', tabId);
      if (tab && tab.url) {
        await updateBadgeForTab(tabId, tab.url);
      }
    } catch (_) {}
  });

  const RELEVANT_BADGE_KEYS = new Set([
    'enabled',
    'autoDetectAllSites',
    'siteStates',
    'customSites'
  ]);

  api.storage.onChanged.addListener(async (changes, area) => {
    if (area !== 'local') return;
    if (!changes || !Object.keys(changes).some((k) => RELEVANT_BADGE_KEYS.has(k))) {
      return;
    }
    try {
      const tabs = await callAsync(api.tabs, 'query', { active: true, currentWindow: true });
      if (tabs && tabs[0]) {
        await updateBadgeForTab(tabs[0].id, tabs[0].url);
      }
    } catch (_) {}
  });
})();
