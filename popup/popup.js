(function () {
  'use strict';

  const { getNamespace, callAsync, getManifestVersion, getRuntimeURL } = globalThis.AI_RTL_API;
  const api = getNamespace();
  const { DEFAULT_SETTINGS, getAllSites, matchSiteByHostname } = globalThis.AI_RTL_CONFIG;
  const I18N = globalThis.AI_RTL_I18N;
  const LANG_ORDER = ['fa', 'ar', 'en'];

  let settings = { ...DEFAULT_SETTINGS };
  let currentHostname = '';
  let currentOrigin = '';
  let currentTabId = null;
  let matchedCurrentSite = null;
  let pageHasRtl = false;
  let editingSiteId = null;

  const els = {
    masterToggle: document.getElementById('masterToggle'),
    versionBadge: document.getElementById('versionBadge'),
    disabledBanner: document.getElementById('disabledBanner'),
    reportBtn: document.getElementById('reportBtn'),
    aboutBtn: document.getElementById('aboutBtn'),
    langBtn: document.getElementById('langBtn'),
    langLabel: document.getElementById('langLabel'),
    themeBtn: document.getElementById('themeBtn'),
    themeIcon: document.getElementById('themeIcon'),
    algorithmSelect: document.getElementById('algorithmSelect'),
    autoDetectAllToggle: document.getElementById('autoDetectAllToggle'),
    reverseArrowsToggle: document.getElementById('reverseArrowsToggle'),
    protectCodeToggle: document.getElementById('protectCodeToggle'),
    fontSelect: document.getElementById('fontSelect'),
    fontSizeRange: document.getElementById('fontSizeRange'),
    fontSizeValue: document.getElementById('fontSizeValue'),
    themeSelect: document.getElementById('themeSelect'),
    pinCurrentToggle: document.getElementById('pinCurrentToggle'),
    addSiteCard: document.getElementById('addSiteCard'),
    currentHostBadge: document.getElementById('currentHostBadge'),
    rtlDetectedBadge: document.getElementById('rtlDetectedBadge'),
    addCurrentSiteBtn: document.getElementById('addCurrentSiteBtn'),
    totalCount: document.getElementById('totalCount'),
    activeCount: document.getElementById('activeCount'),
    siteSearch: document.getElementById('siteSearch'),
    sitesList: document.getElementById('sitesList'),
    modalBackdrop: document.getElementById('modalBackdrop'),
    modalTitle: document.getElementById('modalTitle'),
    modalCloseBtn: document.getElementById('modalCloseBtn'),
    siteConfigModalBody: document.getElementById('siteConfigModalBody'),
    siteAlgoSelect: document.getElementById('siteAlgoSelect'),
    siteFontSelect: document.getElementById('siteFontSelect'),
    siteFontSizeRange: document.getElementById('siteFontSizeRange'),
    siteFontSizeVal: document.getElementById('siteFontSizeVal'),
    resetSiteConfigBtn: document.getElementById('resetSiteConfigBtn'),
    reportModalBody: document.getElementById('reportModalBody'),
    diagnosticsBox: document.getElementById('diagnosticsBox'),
    previewWrapper: document.getElementById('previewWrapper'),
    previewImg: document.getElementById('previewImg'),
    capturePreviewBtn: document.getElementById('capturePreviewBtn'),
    copyDiagBtn: document.getElementById('copyDiagBtn'),
    aboutModalBody: document.getElementById('aboutModalBody'),
    openWelcomeBtn: document.getElementById('openWelcomeBtn')
  };

  function getLang() {
    return I18N[settings.language] ? settings.language : 'fa';
  }

  function saveSettings(patch) {
    settings = { ...settings, ...patch };
    callAsync(api.storage.local, 'set', settings).catch(() => {});
  }

  function applyLocalization() {
    const lang = getLang();
    const dict = I18N[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict[key]) el.placeholder = dict[key];
    });

    els.langLabel.textContent = dict.langLabel;
    if (els.versionBadge) {
      els.versionBadge.textContent = `${dict.versionPrefix || 'v'}${getManifestVersion()}`;
    }
  }

  function applyTheme() {
    const theme = settings.theme === 'light' ? 'light' : 'dark';
    document.body.setAttribute('data-theme', theme);
    els.themeIcon.textContent = theme === 'light' ? '🌙' : '☀️';
    els.themeSelect.value = theme;
  }

  function renderAddSiteCard() {
    matchedCurrentSite = matchSiteByHostname(currentHostname, settings.customSites);
    if (!currentHostname || matchedCurrentSite) {
      els.addSiteCard.classList.add('hidden');
      return;
    }

    els.currentHostBadge.textContent = currentHostname.replace(/^www\./, '');
    els.rtlDetectedBadge.classList.toggle('hidden', !pageHasRtl);
    els.addSiteCard.classList.remove('hidden');
  }

  function isSiteEnabled(site) {
    const states = settings.siteStates || {};
    return Object.prototype.hasOwnProperty.call(states, site.id)
      ? Boolean(states[site.id])
      : Boolean(site.defaultEnabled);
  }

  function hasCustomSiteConfig(siteId) {
    const cfg = settings.siteConfigs && settings.siteConfigs[siteId];
    return Boolean(cfg && (cfg.algorithm || cfg.fontFamily || cfg.fontSize !== undefined));
  }

  function openSiteConfigModal(site) {
    const dict = I18N[getLang()];
    editingSiteId = site.id;
    const cfg = (settings.siteConfigs && settings.siteConfigs[site.id]) || {};
    els.modalTitle.textContent = `${dict.siteSettingsTitle} ${site.name}`;
    els.siteAlgoSelect.value = cfg.algorithm || '';
    els.siteFontSelect.value = cfg.fontFamily || '';
    const size = cfg.fontSize !== undefined ? cfg.fontSize : settings.fontSize || 100;
    els.siteFontSizeRange.value = size;
    els.siteFontSizeVal.textContent = cfg.fontSize !== undefined ? `${size}%` : dict.useGlobalDefault;

    els.siteConfigModalBody.classList.remove('hidden');
    els.reportModalBody.classList.add('hidden');
    els.aboutModalBody.classList.add('hidden');
    els.modalBackdrop.classList.remove('hidden');
  }

  function openReportModal() {
    const dict = I18N[getLang()];
    els.modalTitle.textContent = dict.reportBug;
    els.diagnosticsBox.value = [
      `Extension: RightFlow v${getManifestVersion()}`,
      `Host: ${currentHostname || 'N/A'}`,
      `Algorithm: ${settings.algorithm}`,
      `AutoAnywhere: ${Boolean(settings.autoDetectAllSites)}`,
      `Font: ${settings.fontFamily} (${settings.fontSize}%)`,
      `Browser: ${navigator.userAgent}`
    ].join('\n');
    els.previewWrapper.classList.add('hidden');
    els.siteConfigModalBody.classList.add('hidden');
    els.reportModalBody.classList.remove('hidden');
    els.aboutModalBody.classList.add('hidden');
    els.modalBackdrop.classList.remove('hidden');
  }

  function openAboutModal() {
    const dict = I18N[getLang()];
    els.modalTitle.textContent = dict.aboutTitle;
    els.siteConfigModalBody.classList.add('hidden');
    els.reportModalBody.classList.add('hidden');
    els.aboutModalBody.classList.remove('hidden');
    els.modalBackdrop.classList.remove('hidden');
  }

  function closeModal() {
    editingSiteId = null;
    els.modalBackdrop.classList.add('hidden');
  }

  function removeCustomSite(siteId) {
    const nextCustom = (settings.customSites || []).filter((s) => s.id !== siteId);
    const nextStates = { ...(settings.siteStates || {}) };
    const nextConfigs = { ...(settings.siteConfigs || {}) };
    delete nextStates[siteId];
    delete nextConfigs[siteId];
    saveSettings({ customSites: nextCustom, siteStates: nextStates, siteConfigs: nextConfigs });
    renderAddSiteCard();
    renderSitesList();
  }

  function renderSitesList() {
    const dict = I18N[getLang()];
    const query = (els.siteSearch.value || '').trim().toLowerCase();
    const allSites = getAllSites(settings.customSites);

    const activeTotal = allSites.filter(isSiteEnabled).length;
    els.totalCount.textContent = String(allSites.length);
    els.activeCount.textContent = String(activeTotal);

    let list = allSites.filter(
      (s) =>
        !query ||
        s.name.toLowerCase().includes(query) ||
        (s.hosts || []).some((h) => h.toLowerCase().includes(query))
    );

    if (settings.showCurrentSiteFirst && matchedCurrentSite) {
      list = [...list].sort((a, b) => {
        if (a.id === matchedCurrentSite.id) return -1;
        if (b.id === matchedCurrentSite.id) return 1;
        return 0;
      });
    }

    els.sitesList.textContent = '';

    const categoryNames = {
      custom: dict.catCustom,
      ai: dict.catAi,
      social: dict.catSocial,
      productivity: dict.catProductivity,
      dev: dict.catDev
    };

    const renderedCategories = new Set();

    list.forEach((site) => {
      const isCurrent = matchedCurrentSite && matchedCurrentSite.id === site.id;
      if (!isCurrent && !renderedCategories.has(site.category)) {
        renderedCategories.add(site.category);
        const catEl = document.createElement('div');
        catEl.className = 'category-label';
        catEl.textContent = categoryNames[site.category] || site.category;
        els.sitesList.appendChild(catEl);
      }

      const row = document.createElement('div');
      row.className = 'site-item' + (isCurrent ? ' is-current' : '');

      const info = document.createElement('div');
      info.className = 'site-info';

      const avatar = document.createElement('div');
      avatar.className = 'site-avatar';
      avatar.textContent = site.name.slice(0, 2).toUpperCase();

      const name = document.createElement('span');
      name.className = 'site-name';
      name.textContent = site.name;

      const link = document.createElement('a');
      link.className = 'site-link';
      link.href = site.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = '↗';

      info.append(avatar, name, link);

      const controls = document.createElement('div');
      controls.className = 'site-controls';

      if (site.category === 'custom') {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'remove-site-btn';
        removeBtn.title = dict.removeSite;
        removeBtn.textContent = '✕';
        removeBtn.addEventListener('click', () => removeCustomSite(site.id));
        controls.appendChild(removeBtn);
      }

      const wrenchBtn = document.createElement('button');
      wrenchBtn.type = 'button';
      wrenchBtn.className = 'wrench-btn' + (hasCustomSiteConfig(site.id) ? ' is-customized' : '');
      wrenchBtn.textContent = '🔧';
      wrenchBtn.addEventListener('click', () => openSiteConfigModal(site));

      const switchLabel = document.createElement('label');
      switchLabel.className = 'switch';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = isSiteEnabled(site);
      checkbox.addEventListener('change', () => {
        const nextStates = { ...(settings.siteStates || {}), [site.id]: checkbox.checked };
        saveSettings({ siteStates: nextStates });
        renderSitesList();
      });

      const slider = document.createElement('span');
      slider.className = 'slider';

      switchLabel.append(checkbox, slider);
      controls.append(wrenchBtn, switchLabel);
      row.append(info, controls);
      els.sitesList.appendChild(row);
    });
  }

  function syncUI() {
    els.masterToggle.checked = Boolean(settings.enabled);
    els.disabledBanner.classList.toggle('hidden', Boolean(settings.enabled));
    els.algorithmSelect.value = settings.algorithm || 'smart';
    els.autoDetectAllToggle.checked = Boolean(settings.autoDetectAllSites);
    els.reverseArrowsToggle.checked = Boolean(settings.reverseArrows);
    els.protectCodeToggle.checked = Boolean(settings.protectCodeBlocks);
    els.fontSelect.value = settings.fontFamily || 'vazirmatn';
    els.fontSizeRange.value = settings.fontSize || 100;
    els.fontSizeValue.textContent = `${settings.fontSize || 100}%`;
    els.pinCurrentToggle.checked = Boolean(settings.showCurrentSiteFirst);

    applyTheme();
    applyLocalization();
    renderAddSiteCard();
    renderSitesList();
  }

  function updateActiveSiteConfig(patch) {
    if (!editingSiteId) return;
    const nextConfigs = { ...(settings.siteConfigs || {}) };
    const current = { ...(nextConfigs[editingSiteId] || {}), ...patch };
    Object.keys(current).forEach((k) => {
      if (current[k] === '' || current[k] === undefined) delete current[k];
    });
    if (Object.keys(current).length === 0) {
      delete nextConfigs[editingSiteId];
    } else {
      nextConfigs[editingSiteId] = current;
    }
    saveSettings({ siteConfigs: nextConfigs });
    renderSitesList();
  }

  function bindEvents() {
    els.masterToggle.addEventListener('change', () => {
      saveSettings({ enabled: els.masterToggle.checked });
      els.disabledBanner.classList.toggle('hidden', els.masterToggle.checked);
    });

    els.langBtn.addEventListener('click', () => {
      const idx = LANG_ORDER.indexOf(getLang());
      const nextLang = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
      saveSettings({ language: nextLang });
      applyLocalization();
      renderSitesList();
    });

    els.themeBtn.addEventListener('click', () => {
      const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
      saveSettings({ theme: nextTheme });
      applyTheme();
    });

    els.themeSelect.addEventListener('change', () => {
      saveSettings({ theme: els.themeSelect.value });
      applyTheme();
    });

    els.algorithmSelect.addEventListener('change', () => {
      saveSettings({ algorithm: els.algorithmSelect.value });
    });

    els.autoDetectAllToggle.addEventListener('change', () => {
      saveSettings({ autoDetectAllSites: els.autoDetectAllToggle.checked });
    });

    els.reverseArrowsToggle.addEventListener('change', () => {
      saveSettings({ reverseArrows: els.reverseArrowsToggle.checked });
    });

    els.protectCodeToggle.addEventListener('change', () => {
      saveSettings({ protectCodeBlocks: els.protectCodeToggle.checked });
    });

    els.fontSelect.addEventListener('change', () => {
      saveSettings({ fontFamily: els.fontSelect.value });
    });

    els.fontSizeRange.addEventListener('input', () => {
      els.fontSizeValue.textContent = `${els.fontSizeRange.value}%`;
    });

    els.fontSizeRange.addEventListener('change', () => {
      saveSettings({ fontSize: Number(els.fontSizeRange.value) });
    });

    els.pinCurrentToggle.addEventListener('change', () => {
      saveSettings({ showCurrentSiteFirst: els.pinCurrentToggle.checked });
      renderSitesList();
    });

    els.siteSearch.addEventListener('input', renderSitesList);

    els.addCurrentSiteBtn.addEventListener('click', () => {
      if (!currentHostname) return;
      const cleanHost = currentHostname.replace(/^www\./, '');
      const existing = matchSiteByHostname(currentHostname, settings.customSites);
      if (existing) return;

      const newSite = {
        id: `custom-${cleanHost}`,
        name: cleanHost,
        category: 'custom',
        url: currentOrigin || `https://${currentHostname}`,
        hosts: [cleanHost],
        defaultEnabled: true
      };
      const nextCustom = [newSite, ...(settings.customSites || [])];
      const nextStates = { ...(settings.siteStates || {}), [newSite.id]: true };
      saveSettings({ customSites: nextCustom, siteStates: nextStates });
      renderAddSiteCard();
      renderSitesList();
    });

    els.reportBtn.addEventListener('click', openReportModal);
    els.aboutBtn.addEventListener('click', openAboutModal);
    els.modalCloseBtn.addEventListener('click', closeModal);
    els.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === els.modalBackdrop) closeModal();
    });

    els.siteAlgoSelect.addEventListener('change', () => {
      updateActiveSiteConfig({ algorithm: els.siteAlgoSelect.value });
    });

    els.siteFontSelect.addEventListener('change', () => {
      updateActiveSiteConfig({ fontFamily: els.siteFontSelect.value });
    });

    els.siteFontSizeRange.addEventListener('input', () => {
      els.siteFontSizeVal.textContent = `${els.siteFontSizeRange.value}%`;
    });

    els.siteFontSizeRange.addEventListener('change', () => {
      updateActiveSiteConfig({ fontSize: Number(els.siteFontSizeRange.value) });
    });

    els.resetSiteConfigBtn.addEventListener('click', () => {
      if (!editingSiteId) return;
      const nextConfigs = { ...(settings.siteConfigs || {}) };
      delete nextConfigs[editingSiteId];
      saveSettings({ siteConfigs: nextConfigs });
      renderSitesList();
      closeModal();
    });

    els.capturePreviewBtn.addEventListener('click', async () => {
      if (!api.tabs || !api.tabs.captureVisibleTab) return;
      try {
        const dataUrl = await callAsync(api.tabs, 'captureVisibleTab', null, { format: 'png' });
        if (dataUrl) {
          els.previewImg.src = dataUrl;
          els.previewWrapper.classList.remove('hidden');
        }
      } catch (_) {}
    });

    els.copyDiagBtn.addEventListener('click', () => {
      const dict = I18N[getLang()];
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(els.diagnosticsBox.value)
          .then(() => {
            els.copyDiagBtn.textContent = dict.copied;
            setTimeout(() => {
              els.copyDiagBtn.textContent = dict.copyDiagnostics;
            }, 1500);
          })
          .catch(() => {});
      }
    });

    els.openWelcomeBtn.addEventListener('click', async () => {
      if (api.tabs) {
        try {
          await callAsync(api.tabs, 'create', { url: getRuntimeURL('welcome/welcome.html') });
        } catch (_) {}
      }
    });
  }

  async function init() {
    bindEvents();

    try {
      const tabs = await callAsync(api.tabs, 'query', { active: true, currentWindow: true });
      if (tabs && tabs[0]) {
        currentTabId = tabs[0].id;
        if (tabs[0].url) {
          try {
            const url = new URL(tabs[0].url);
            if (url.protocol === 'http:' || url.protocol === 'https:') {
              currentHostname = url.hostname.toLowerCase();
              currentOrigin = url.origin;
            }
          } catch (_) {
            // ignore non-http URLs
          }
        }
      }
    } catch (_) {}

    try {
      const items = await callAsync(api.storage.local, 'get', DEFAULT_SETTINGS);
      settings = { ...DEFAULT_SETTINGS, ...(items || {}) };
    } catch (_) {}

    syncUI();

    // Check if active tab already has Persian/Arabic content when not in list
    if (currentTabId && currentHostname && !matchSiteByHostname(currentHostname, settings.customSites)) {
      try {
        const res = await callAsync(api.tabs, 'sendMessage', currentTabId, { type: 'AI_RTL_CHECK_PAGE' });
        if (res && res.hasRtl) {
          pageHasRtl = true;
          renderAddSiteCard();
        }
      } catch (_) {
        // Ignore tabs where content script is not injected (e.g., restricted pages)
      }
    }
  }

  init();
})();
