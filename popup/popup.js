(function () {
  'use strict';

  const { getNamespace, callAsync, getManifestVersion, getRuntimeURL } = globalThis.AI_RTL_API;
  const api = getNamespace();
  const { DEFAULT_SETTINGS, getAllSites, matchSiteByHostname } = globalThis.AI_RTL_CONFIG;
  const I18N = globalThis.AI_RTL_I18N;
  const LANG_ORDER = ['fa', 'ar', 'en'];
  const VALID_PALETTES = ['ink', 'term', 'sage', 'feroze', 'graphite'];
  const colorSchemeQuery =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  let settings = { ...DEFAULT_SETTINGS };
  let currentHostname = '';
  let currentOrigin = '';
  let currentTabId = null;
  let matchedCurrentSite = null;
  let pageHasRtl = false;
  let editingSiteId = null;
  let activeTab = 'site';
  let toastTimer = null;

  const els = {
    masterToggle: document.getElementById('masterToggle'),
    versionBadge: document.getElementById('versionBadge'),
    savedToast: document.getElementById('savedToast'),
    disabledBanner: document.getElementById('disabledBanner'),
    langBtn: document.getElementById('langBtn'),
    langLabel: document.getElementById('langLabel'),
    themeBtn: document.getElementById('themeBtn'),
    themeIconSun: document.getElementById('themeIconSun'),
    themeIconMoon: document.getElementById('themeIconMoon'),
    menuBtn: document.getElementById('menuBtn'),
    moreMenu: document.getElementById('moreMenu'),
    reportBtn: document.getElementById('reportBtn'),
    aboutBtn: document.getElementById('aboutBtn'),
    footerReportBtn: document.getElementById('footerReportBtn'),
    footerAboutBtn: document.getElementById('footerAboutBtn'),

    heroCard: document.getElementById('heroCard'),
    heroDot: document.getElementById('heroDot'),
    heroSiteName: document.getElementById('heroSiteName'),
    heroStatusText: document.getElementById('heroStatusText'),
    heroSupportedControls: document.getElementById('heroSupportedControls'),
    heroSiteConfigBtn: document.getElementById('heroSiteConfigBtn'),
    currentSiteToggle: document.getElementById('currentSiteToggle'),
    addSiteCtaWrap: document.getElementById('addSiteCtaWrap'),
    rtlDetectedBadge: document.getElementById('rtlDetectedBadge'),
    addCurrentSiteBtn: document.getElementById('addCurrentSiteBtn'),
    heroAlgoBlock: document.getElementById('heroAlgoBlock'),
    algoRadios: Array.from(document.querySelectorAll('input[name="algorithm"]')),
    algoHint: document.getElementById('algoHint'),
    previewMixed: document.getElementById('previewMixed'),
    previewEnglish: document.getElementById('previewEnglish'),

    tabBtns: Array.from(document.querySelectorAll('.tab-btn')),
    panels: {
      site: document.getElementById('panelSite'),
      sites: document.getElementById('panelSites'),
      appearance: document.getElementById('panelAppearance')
    },

    pinCurrentToggle: document.getElementById('pinCurrentToggle'),
    thisSiteOverrideRow: document.getElementById('thisSiteOverrideRow'),
    openThisSiteOverrideBtn: document.getElementById('openThisSiteOverrideBtn'),

    totalCount: document.getElementById('totalCount'),
    activeCount: document.getElementById('activeCount'),
    siteSearch: document.getElementById('siteSearch'),
    sitesList: document.getElementById('sitesList'),
    sitesEmptyState: document.getElementById('sitesEmptyState'),
    emptyAddCurrentBtn: document.getElementById('emptyAddCurrentBtn'),
    emptyAddHost: document.getElementById('emptyAddHost'),

    fontSelect: document.getElementById('fontSelect'),
    fontSizeRange: document.getElementById('fontSizeRange'),
    fontSizeValue: document.getElementById('fontSizeValue'),
    themeSelect: document.getElementById('themeSelect'),
    paletteBtns: Array.from(document.querySelectorAll('.palette-pill[data-palette-opt]')),
    protectCodeToggle: document.getElementById('protectCodeToggle'),
    reverseArrowsToggle: document.getElementById('reverseArrowsToggle'),
    autoDetectAllToggle: document.getElementById('autoDetectAllToggle'),

    subview: document.getElementById('subview'),
    subviewBackBtn: document.getElementById('subviewBackBtn'),
    subviewTitle: document.getElementById('subviewTitle'),
    siteConfigBody: document.getElementById('siteConfigBody'),
    siteAlgoSelect: document.getElementById('siteAlgoSelect'),
    siteFontSelect: document.getElementById('siteFontSelect'),
    siteFontSizeRange: document.getElementById('siteFontSizeRange'),
    siteFontSizeVal: document.getElementById('siteFontSizeVal'),
    resetSiteConfigBtn: document.getElementById('resetSiteConfigBtn'),
    reportBody: document.getElementById('reportBody'),
    diagnosticsBox: document.getElementById('diagnosticsBox'),
    previewWrapper: document.getElementById('previewWrapper'),
    previewImg: document.getElementById('previewImg'),
    capturePreviewBtn: document.getElementById('capturePreviewBtn'),
    copyDiagBtn: document.getElementById('copyDiagBtn'),
    aboutBody: document.getElementById('aboutBody'),
    openWelcomeBtn: document.getElementById('openWelcomeBtn')
  };

  function getLang() {
    return I18N[settings.language] ? settings.language : 'fa';
  }

  function showSavedToast() {
    if (!els.savedToast) return;
    els.savedToast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.savedToast.classList.add('hidden');
      toastTimer = null;
    }, 1100);
  }

  function saveSettings(patch) {
    settings = { ...settings, ...patch };
    if (api && api.storage && api.storage.local) {
      callAsync(api.storage.local, 'set', settings).catch(() => {});
    }
    showSavedToast();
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

  function createSvgIcon(kind) {
    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');

    const addPath = (tag, attrs) => {
      const el = document.createElementNS(svgNs, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      svg.appendChild(el);
    };

    if (kind === 'external') {
      svg.setAttribute('width', '12');
      svg.setAttribute('height', '12');
      addPath('path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' });
      addPath('polyline', { points: '15 3 21 3 21 9' });
      addPath('line', { x1: 10, y1: 14, x2: 21, y2: 3 });
    } else if (kind === 'remove') {
      addPath('line', { x1: 18, y1: 6, x2: 6, y2: 18 });
      addPath('line', { x1: 6, y1: 6, x2: 18, y2: 18 });
    } else if (kind === 'sliders') {
      addPath('line', { x1: 4, y1: 21, x2: 4, y2: 14 });
      addPath('line', { x1: 4, y1: 10, x2: 4, y2: 3 });
      addPath('line', { x1: 12, y1: 21, x2: 12, y2: 12 });
      addPath('line', { x1: 12, y1: 8, x2: 12, y2: 3 });
      addPath('line', { x1: 20, y1: 21, x2: 20, y2: 16 });
      addPath('line', { x1: 20, y1: 12, x2: 20, y2: 3 });
      addPath('line', { x1: 1, y1: 14, x2: 7, y2: 14 });
      addPath('line', { x1: 9, y1: 8, x2: 15, y2: 8 });
      addPath('line', { x1: 17, y1: 16, x2: 23, y2: 16 });
    }
    return svg;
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

  function resolveTheme(rawTheme) {
    if (rawTheme === 'auto') {
      return colorSchemeQuery && colorSchemeQuery.matches ? 'dark' : 'light';
    }
    return rawTheme === 'light' ? 'light' : 'dark';
  }

  function applyPalette() {
    const palette = VALID_PALETTES.includes(settings.palette) ? settings.palette : 'ink';
    document.documentElement.setAttribute('data-palette', palette);
    els.paletteBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.paletteOpt === palette ? 'true' : 'false');
    });
  }

  function applyTheme() {
    const rawTheme = settings.theme === 'auto' || settings.theme === 'light' ? settings.theme : 'dark';
    const resolved = resolveTheme(rawTheme);
    document.documentElement.setAttribute('data-theme', resolved);
    document.body.setAttribute('data-theme', resolved);
    if (els.themeIconSun && els.themeIconMoon) {
      els.themeIconSun.classList.toggle('hidden', resolved === 'light');
      els.themeIconMoon.classList.toggle('hidden', resolved !== 'light');
    }
    els.themeSelect.value = rawTheme;
    applyPalette();
  }

  function renderAlgoPreview() {
    const dict = I18N[getLang()];
    const activeCfg =
      matchedCurrentSite && settings.siteConfigs && settings.siteConfigs[matchedCurrentSite.id]
        ? settings.siteConfigs[matchedCurrentSite.id]
        : {};
    const algo = activeCfg.algorithm || settings.algorithm || 'smart';

    els.algoRadios.forEach((r) => {
      r.checked = r.value === (settings.algorithm || 'smart');
    });

    if (settings.algorithm === 'auto') {
      els.algoHint.textContent = dict.algoHintAuto;
    } else if (settings.algorithm === 'full') {
      els.algoHint.textContent = dict.algoHintFull;
    } else {
      els.algoHint.textContent = dict.algoHintSmart;
    }

    if (algo === 'full') {
      els.previewMixed.setAttribute('dir', 'rtl');
      els.previewMixed.style.textAlign = 'right';
      els.previewEnglish.setAttribute('dir', 'rtl');
      els.previewEnglish.style.textAlign = 'right';
    } else {
      els.previewMixed.setAttribute('dir', 'rtl');
      els.previewMixed.style.textAlign = 'right';
      els.previewEnglish.setAttribute('dir', 'ltr');
      els.previewEnglish.style.textAlign = 'left';
    }
  }

  function renderHeroCard() {
    const dict = I18N[getLang()];
    matchedCurrentSite = matchSiteByHostname(currentHostname, settings.customSites);
    const cleanHost = currentHostname ? currentHostname.replace(/^www\./, '') : '';

    els.heroDot.classList.remove('dot--on', 'dot--warn');

    if (!cleanHost) {
      els.heroSiteName.textContent = dict.appName;
      els.heroStatusText.textContent = dict.globalSettings;
      els.heroSupportedControls.classList.add('hidden');
      els.addSiteCtaWrap.classList.add('hidden');
      els.heroAlgoBlock.classList.remove('hidden');
      els.thisSiteOverrideRow.classList.add('hidden');
      return;
    }

    els.heroSiteName.textContent = cleanHost;

    if (matchedCurrentSite) {
      const siteOn = Boolean(settings.enabled) && isSiteEnabled(matchedCurrentSite);
      const algoKey =
        settings.algorithm === 'auto'
          ? dict.algorithmAuto
          : settings.algorithm === 'full'
          ? dict.algorithmFull
          : dict.algorithmSmart;

      if (siteOn) {
        els.heroDot.classList.add('dot--on');
        els.heroStatusText.textContent = `${dict.siteActive} · ${algoKey}`;
      } else {
        els.heroStatusText.textContent = dict.sitePaused;
      }

      els.currentSiteToggle.checked = isSiteEnabled(matchedCurrentSite);
      els.heroSiteConfigBtn.classList.toggle('is-customized', hasCustomSiteConfig(matchedCurrentSite.id));
      els.heroSupportedControls.classList.remove('hidden');
      els.addSiteCtaWrap.classList.add('hidden');
      els.heroAlgoBlock.classList.remove('hidden');
      els.thisSiteOverrideRow.classList.remove('hidden');
    } else {
      els.heroDot.classList.add('dot--warn');
      els.heroStatusText.textContent = dict.siteNotListed;
      els.heroSupportedControls.classList.add('hidden');
      els.rtlDetectedBadge.classList.toggle('hidden', !pageHasRtl);
      els.addSiteCtaWrap.classList.remove('hidden');
      els.heroAlgoBlock.classList.toggle('hidden', !settings.autoDetectAllSites);
      els.thisSiteOverrideRow.classList.add('hidden');
    }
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

    if (list.length === 0) {
      els.sitesEmptyState.classList.remove('hidden');
      if (currentHostname && !matchedCurrentSite) {
        els.emptyAddHost.textContent = currentHostname.replace(/^www\./, '');
        els.emptyAddCurrentBtn.classList.remove('hidden');
      } else {
        els.emptyAddCurrentBtn.classList.add('hidden');
      }
      return;
    }

    els.sitesEmptyState.classList.add('hidden');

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
      row.className = 'row';

      const avatar = document.createElement('div');
      avatar.className = 'row__avatar';
      avatar.textContent = site.name.slice(0, 2).toUpperCase();

      const info = document.createElement('div');
      info.className = 'row__info';

      const nameLine = document.createElement('div');
      nameLine.className = 'row__name-line';

      const name = document.createElement('span');
      name.className = 'row__name';
      name.textContent = site.name;

      const link = document.createElement('a');
      link.className = 'row__link';
      link.href = site.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.title = site.url;
      link.appendChild(createSvgIcon('external'));

      nameLine.append(name, link);

      const hostSub = document.createElement('span');
      hostSub.className = 'row__host';
      hostSub.textContent = (site.hosts && site.hosts[0]) || '';

      info.append(nameLine, hostSub);

      const actions = document.createElement('div');
      actions.className = 'row__actions';

      if (site.category === 'custom') {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'icon-btn';
        removeBtn.title = dict.removeSite;
        removeBtn.appendChild(createSvgIcon('remove'));
        removeBtn.addEventListener('click', () => removeCustomSite(site.id));
        actions.appendChild(removeBtn);
      }

      const gearBtn = document.createElement('button');
      gearBtn.type = 'button';
      gearBtn.className = 'icon-btn' + (hasCustomSiteConfig(site.id) ? ' is-customized' : '');
      gearBtn.title = dict.siteSettingsBtn || '';
      gearBtn.appendChild(createSvgIcon('sliders'));
      gearBtn.addEventListener('click', () => openSiteConfigSubview(site));

      const switchLabel = document.createElement('label');
      switchLabel.className = 'switch';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.setAttribute('role', 'switch');
      checkbox.checked = isSiteEnabled(site);
      checkbox.addEventListener('change', () => {
        const nextStates = { ...(settings.siteStates || {}), [site.id]: checkbox.checked };
        saveSettings({ siteStates: nextStates });
        renderHeroCard();
        renderSitesList();
      });

      const track = document.createElement('span');
      track.className = 'switch__track';

      switchLabel.append(checkbox, track);
      actions.append(gearBtn, switchLabel);
      row.append(avatar, info, actions);
      els.sitesList.appendChild(row);
    });
  }

  function switchTab(tabKey) {
    activeTab = tabKey;
    els.tabBtns.forEach((btn) => {
      const selected = btn.dataset.tab === tabKey;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
    Object.keys(els.panels).forEach((key) => {
      els.panels[key].classList.toggle('hidden', key !== tabKey);
    });
  }

  function openSubview(title, activeBodyEl) {
    els.moreMenu.classList.add('hidden');
    els.menuBtn.setAttribute('aria-expanded', 'false');
    els.subviewTitle.textContent = title;
    [els.siteConfigBody, els.reportBody, els.aboutBody].forEach((b) => {
      b.classList.toggle('hidden', b !== activeBodyEl);
    });
    els.subview.classList.add('is-open');
    els.subview.setAttribute('aria-hidden', 'false');
  }

  function closeSubview() {
    editingSiteId = null;
    els.subview.classList.remove('is-open');
    els.subview.setAttribute('aria-hidden', 'true');
  }

  function openSiteConfigSubview(site) {
    const dict = I18N[getLang()];
    editingSiteId = site.id;
    const cfg = (settings.siteConfigs && settings.siteConfigs[site.id]) || {};
    els.siteAlgoSelect.value = cfg.algorithm || '';
    els.siteFontSelect.value = cfg.fontFamily || '';
    const size = cfg.fontSize !== undefined ? cfg.fontSize : settings.fontSize || 100;
    els.siteFontSizeRange.value = size;
    els.siteFontSizeVal.textContent = cfg.fontSize !== undefined ? `${size}%` : dict.useGlobalDefault;
    openSubview(`${dict.siteSettingsTitle} ${site.name}`, els.siteConfigBody);
  }

  function openReportSubview() {
    const dict = I18N[getLang()];
    els.diagnosticsBox.value = [
      `Extension: RightFlow v${getManifestVersion()}`,
      `Host: ${currentHostname || 'N/A'}`,
      `Algorithm: ${settings.algorithm}`,
      `AutoAnywhere: ${Boolean(settings.autoDetectAllSites)}`,
      `Font: ${settings.fontFamily} (${settings.fontSize}%)`,
      `Browser: ${navigator.userAgent}`
    ].join('\n');
    els.previewWrapper.classList.add('hidden');
    openSubview(dict.reportBug, els.reportBody);
  }

  function openAboutSubview() {
    const dict = I18N[getLang()];
    openSubview(dict.aboutTitle, els.aboutBody);
  }

  function addCurrentSite() {
    if (!currentHostname) return;
    const cleanHost = currentHostname.replace(/^www\./, '');
    if (matchSiteByHostname(currentHostname, settings.customSites)) return;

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
    renderHeroCard();
    renderSitesList();
  }

  function removeCustomSite(siteId) {
    const nextCustom = (settings.customSites || []).filter((s) => s.id !== siteId);
    const nextStates = { ...(settings.siteStates || {}) };
    const nextConfigs = { ...(settings.siteConfigs || {}) };
    delete nextStates[siteId];
    delete nextConfigs[siteId];
    saveSettings({ customSites: nextCustom, siteStates: nextStates, siteConfigs: nextConfigs });
    renderHeroCard();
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
    renderHeroCard();
    renderAlgoPreview();
    renderSitesList();
  }

  function syncUI() {
    els.masterToggle.checked = Boolean(settings.enabled);
    els.disabledBanner.classList.toggle('hidden', Boolean(settings.enabled));
    els.autoDetectAllToggle.checked = Boolean(settings.autoDetectAllSites);
    els.reverseArrowsToggle.checked = Boolean(settings.reverseArrows);
    els.protectCodeToggle.checked = Boolean(settings.protectCodeBlocks);
    els.fontSelect.value = settings.fontFamily || 'vazirmatn';
    els.fontSizeRange.value = settings.fontSize || 100;
    els.fontSizeValue.textContent = `${settings.fontSize || 100}%`;
    els.pinCurrentToggle.checked = Boolean(settings.showCurrentSiteFirst);

    applyTheme();
    applyLocalization();
    renderHeroCard();
    renderAlgoPreview();
    renderSitesList();
  }

  function bindEvents() {
    els.tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    els.menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = els.moreMenu.classList.contains('hidden');
      els.moreMenu.classList.toggle('hidden', !willOpen);
      els.menuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
      if (!els.moreMenu.contains(e.target) && e.target !== els.menuBtn) {
        els.moreMenu.classList.add('hidden');
        els.menuBtn.setAttribute('aria-expanded', 'false');
      }
    });

    els.subviewBackBtn.addEventListener('click', closeSubview);
    els.reportBtn.addEventListener('click', openReportSubview);
    els.aboutBtn.addEventListener('click', openAboutSubview);
    els.footerReportBtn.addEventListener('click', openReportSubview);
    els.footerAboutBtn.addEventListener('click', openAboutSubview);

    els.masterToggle.addEventListener('change', () => {
      saveSettings({ enabled: els.masterToggle.checked });
      els.disabledBanner.classList.toggle('hidden', els.masterToggle.checked);
      renderHeroCard();
    });

    els.currentSiteToggle.addEventListener('change', () => {
      if (!matchedCurrentSite) return;
      const nextStates = { ...(settings.siteStates || {}), [matchedCurrentSite.id]: els.currentSiteToggle.checked };
      saveSettings({ siteStates: nextStates });
      renderHeroCard();
      renderSitesList();
    });

    els.heroSiteConfigBtn.addEventListener('click', () => {
      if (matchedCurrentSite) openSiteConfigSubview(matchedCurrentSite);
    });

    els.openThisSiteOverrideBtn.addEventListener('click', () => {
      if (matchedCurrentSite) openSiteConfigSubview(matchedCurrentSite);
    });

    els.addCurrentSiteBtn.addEventListener('click', addCurrentSite);
    els.emptyAddCurrentBtn.addEventListener('click', addCurrentSite);

    els.algoRadios.forEach((radio) => {
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        saveSettings({ algorithm: radio.value });
        renderHeroCard();
        renderAlgoPreview();
      });
    });

    els.langBtn.addEventListener('click', () => {
      const idx = LANG_ORDER.indexOf(getLang());
      const nextLang = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
      saveSettings({ language: nextLang });
      applyLocalization();
      renderHeroCard();
      renderAlgoPreview();
      renderSitesList();
    });

    els.themeBtn.addEventListener('click', () => {
      const currentResolved = resolveTheme(settings.theme);
      const nextTheme = currentResolved === 'dark' ? 'light' : 'dark';
      saveSettings({ theme: nextTheme });
      applyTheme();
    });

    els.themeSelect.addEventListener('change', () => {
      saveSettings({ theme: els.themeSelect.value });
      applyTheme();
    });

    els.paletteBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const pal = btn.dataset.paletteOpt;
        if (!VALID_PALETTES.includes(pal)) return;
        saveSettings({ palette: pal });
        applyPalette();
      });
    });

    if (colorSchemeQuery && colorSchemeQuery.addEventListener) {
      colorSchemeQuery.addEventListener('change', () => {
        if (settings.theme === 'auto') applyTheme();
      });
    }

    els.autoDetectAllToggle.addEventListener('change', () => {
      saveSettings({ autoDetectAllSites: els.autoDetectAllToggle.checked });
      renderHeroCard();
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
      renderHeroCard();
      renderAlgoPreview();
      renderSitesList();
      closeSubview();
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
          } catch (_) {}
        }
      }
    } catch (_) {}

    try {
      const items = await callAsync(api.storage.local, 'get', DEFAULT_SETTINGS);
      settings = { ...DEFAULT_SETTINGS, ...(items || {}) };
    } catch (_) {}

    syncUI();

    if (currentTabId && currentHostname && !matchSiteByHostname(currentHostname, settings.customSites)) {
      try {
        const res = await callAsync(api.tabs, 'sendMessage', currentTabId, { type: 'AI_RTL_CHECK_PAGE' });
        if (res && res.hasRtl) {
          pageHasRtl = true;
          renderHeroCard();
        }
      } catch (_) {}
    }
  }

  init();
})();
