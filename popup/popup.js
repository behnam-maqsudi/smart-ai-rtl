(function () {
  'use strict';

  const { getNamespace, hasNativeBrowserNamespace, callAsync, getManifestVersion, getRuntimeURL } =
    globalThis.AI_RTL_API;
  const api = getNamespace();
  const { DEFAULT_SETTINGS, getAllSites, matchSiteByHostname } = globalThis.AI_RTL_CONFIG;
  const I18N = globalThis.AI_RTL_I18N;
  const LANG_ORDER = ['fa', 'ar', 'en'];
  const VALID_PALETTES = ['ink', 'term', 'sage', 'feroze', 'graphite'];
  const REPORT_ENDPOINT = 'https://rightflow-report.benam-maqsudi.workers.dev/v1/report';
  const GITHUB_REPO = 'behnam-maqsudi/smart-ai-rtl';
  const colorSchemeQuery =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  let settings = { ...DEFAULT_SETTINGS };
  let currentHostname = '';
  let currentOrigin = '';
  let currentTabUrl = '';
  let currentTabId = null;
  let matchedCurrentSite = null;
  let pageHasRtl = false;
  let editingSiteId = null;
  let activeTab = 'sites';
  let toastTimer = null;
  let shotBlob = null;
  let shotObjectUrl = null;
  let rawShotDataUrl = null;
  const redactHistory = [];

  const els = {
    masterPowerBtn: document.getElementById('masterPowerBtn'),
    turnOnBtn: document.getElementById('turnOnBtn'),
    versionBadge: document.getElementById('versionBadge'),
    savedToast: document.getElementById('savedToast'),
    disabledBanner: document.getElementById('disabledBanner'),
    langBtn: document.getElementById('langBtn'),
    langLabel: document.getElementById('langLabel'),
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
      sites: document.getElementById('panelSites'),
      settings: document.getElementById('panelSettings')
    },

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
    themeRadios: Array.from(document.querySelectorAll('input[name="themeMode"]')),
    paletteBtns: Array.from(document.querySelectorAll('.palette-pill[data-palette-opt]')),
    protectCodeToggle: document.getElementById('protectCodeToggle'),
    reverseArrowsToggle: document.getElementById('reverseArrowsToggle'),
    autoDetectAllToggle: document.getElementById('autoDetectAllToggle'),
    autoDetectAllHint: document.getElementById('autoDetectAllHint'),

    subview: document.getElementById('subview'),
    subviewBody: document.querySelector('.subview__body'),
    subviewBackBtn: document.getElementById('subviewBackBtn'),
    subviewTitle: document.getElementById('subviewTitle'),
    siteConfigBody: document.getElementById('siteConfigBody'),
    siteAlgoSelect: document.getElementById('siteAlgoSelect'),
    siteFontSelect: document.getElementById('siteFontSelect'),
    siteFontSizeRange: document.getElementById('siteFontSizeRange'),
    siteFontSizeVal: document.getElementById('siteFontSizeVal'),
    sitePinToggle: document.getElementById('sitePinToggle'),
    resetSiteConfigBtn: document.getElementById('resetSiteConfigBtn'),
    reportBody: document.getElementById('reportBody'),
    rpCategory: document.getElementById('rpCategory'),
    rpNote: document.getElementById('rpNote'),
    rpCount: document.getElementById('rpCount'),
    rpContactToggle: document.getElementById('rpContactToggle'),
    rpContact: document.getElementById('rpContact'),
    rpWebsite: document.getElementById('rpWebsite'),
    rpAttach: document.getElementById('rpAttach'),
    rpThumbBtn: document.getElementById('rpThumbBtn'),
    rpShotPh: document.getElementById('rpShotPh'),
    rpShotImg: document.getElementById('rpShotImg'),
    rpShotTitle: document.getElementById('rpShotTitle'),
    rpShotSub: document.getElementById('rpShotSub'),
    rpShotBadge: document.getElementById('rpShotBadge'),
    rpShot: document.getElementById('rpShot'),
    rpRedactBtn: document.getElementById('rpRedactBtn'),
    rpShotRemove: document.getElementById('rpShotRemove'),
    diagnosticsBox: document.getElementById('diagnosticsBox'),
    capturePreviewBtn: document.getElementById('capturePreviewBtn'),
    rpSend: document.getElementById('rpSend'),
    copyDiagBtn: document.getElementById('copyDiagBtn'),
    rpGithub: document.getElementById('rpGithub'),
    rpStatus: document.getElementById('rpStatus'),
    rpEditor: document.getElementById('rpEditor'),
    rpCanvasWrap: document.getElementById('rpCanvasWrap'),
    rpCanvas: document.getElementById('rpCanvas'),
    rpZoomToggle: document.getElementById('rpZoomToggle'),
    rpUndo: document.getElementById('rpUndo'),
    rpEditCancel: document.getElementById('rpEditCancel'),
    rpEditDone: document.getElementById('rpEditDone'),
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

    document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria-label');
      if (dict[key]) el.setAttribute('aria-label', dict[key]);
    });

    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      if (dict[key]) el.setAttribute('title', dict[key]);
    });

    if (shotBlob) {
      if (els.rpShotTitle && dict.rpShotReady) els.rpShotTitle.textContent = dict.rpShotReady;
      if (els.rpSend && !els.rpSend.disabled && dict.sendWithShot) {
        els.rpSend.textContent = dict.sendWithShot;
      }
    }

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
    const rawTheme = settings.theme === 'dark' || settings.theme === 'light' ? settings.theme : 'auto';
    const resolved = resolveTheme(rawTheme);
    document.documentElement.setAttribute('data-theme', resolved);
    document.body.setAttribute('data-theme', resolved);
    els.themeRadios.forEach((r) => {
      r.checked = r.value === rawTheme;
    });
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
    matchedCurrentSite = matchSiteByHostname(currentHostname, settings.customSites, currentTabUrl);
    const cleanHost = currentHostname ? currentHostname.replace(/^www\./, '') : '';

    els.heroDot.classList.remove('dot--on', 'dot--warn');

    if (!cleanHost) {
      els.heroSiteName.textContent = dict.appName;
      els.heroStatusText.textContent = dict.globalSettings;
      els.heroSupportedControls.classList.add('hidden');
      els.addSiteCtaWrap.classList.add('hidden');
      els.heroAlgoBlock.classList.remove('hidden');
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
    } else {
      els.heroDot.classList.add('dot--warn');
      els.heroStatusText.textContent = dict.siteNotListed;
      els.heroSupportedControls.classList.add('hidden');
      els.rtlDetectedBadge.classList.toggle('hidden', !pageHasRtl);
      els.addSiteCtaWrap.classList.remove('hidden');
      els.heroAlgoBlock.classList.toggle('hidden', !settings.autoDetectAllSites);
    }
  }

  function isSitePinned(siteId) {
    return Array.isArray(settings.pinnedSites) && settings.pinnedSites.includes(siteId);
  }

  function togglePinSite(siteId) {
    const current = Array.isArray(settings.pinnedSites) ? settings.pinnedSites : [];
    const nextPinned = current.includes(siteId)
      ? current.filter((id) => id !== siteId)
      : [siteId, ...current];
    saveSettings({ pinnedSites: nextPinned });
    renderSitesList();
  }

  function syncMasterPowerUI() {
    const isEnabled = Boolean(settings.enabled);
    if (els.masterPowerBtn) {
      els.masterPowerBtn.setAttribute('aria-pressed', isEnabled ? 'true' : 'false');
      els.masterPowerBtn.classList.toggle('is-on', isEnabled);
      els.masterPowerBtn.classList.toggle('is-off', !isEnabled);
    }
    if (els.disabledBanner) {
      els.disabledBanner.classList.toggle('hidden', isEnabled);
    }
    if (els.heroCard) {
      els.heroCard.classList.toggle('is-paused', !isEnabled);
      els.heroCard.inert = !isEnabled;
    }
  }

  function syncAllSitesHint() {
    const dict = I18N[getLang()];
    const allOn = Boolean(settings.autoDetectAllSites);
    if (els.autoDetectAllHint) {
      els.autoDetectAllHint.textContent = allOn ? dict.allSitesActiveHint : dict.autoDetectWarning;
      els.autoDetectAllHint.classList.toggle('is-warning', !allOn);
    }
    if (els.sitesList) {
      els.sitesList.classList.toggle('is-all-sites', allOn);
    }
  }

  function renderSitesList() {
    const dict = I18N[getLang()];
    const query = (els.siteSearch.value || '').trim().toLowerCase();
    const allSites = getAllSites(settings.customSites);

    const activeTotal = allSites.filter(isSiteEnabled).length;
    els.totalCount.textContent = String(allSites.length);
    els.activeCount.textContent = String(activeTotal);
    syncAllSitesHint();

    let list = allSites.filter(
      (s) =>
        !query ||
        s.name.toLowerCase().includes(query) ||
        (s.hosts || []).some((h) => h.toLowerCase().includes(query))
    );

    list = [...list].sort((a, b) => {
      const aCur = matchedCurrentSite && a.id === matchedCurrentSite.id ? 1 : 0;
      const bCur = matchedCurrentSite && b.id === matchedCurrentSite.id ? 1 : 0;
      if (aCur !== bCur) return bCur - aCur;
      const aPin = isSitePinned(a.id) ? 1 : 0;
      const bPin = isSitePinned(b.id) ? 1 : 0;
      if (aPin !== bPin) return bPin - aPin;
      return 0;
    });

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
      const pinned = isSitePinned(site.id);
      if (!isCurrent && !pinned && !renderedCategories.has(site.category)) {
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
      if (isCurrent && dict.thisSiteBadge) {
        const badge = document.createElement('span');
        badge.className = 'this-site-pill';
        badge.textContent = dict.thisSiteBadge;
        nameLine.appendChild(badge);
      }

      const hostSub = document.createElement('span');
      hostSub.className = 'row__host';
      hostSub.textContent = (site.hosts && site.hosts[0]) || '';

      info.append(nameLine, hostSub);

      const actions = document.createElement('div');
      actions.className = 'row__actions';

      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'pin-btn' + (pinned ? ' is-pinned' : '');
      pinBtn.textContent = pinned ? '★' : '☆';
      pinBtn.title = pinned ? dict.unpinSiteBtn : dict.pinSiteBtn;
      pinBtn.setAttribute('aria-pressed', pinned ? 'true' : 'false');
      pinBtn.addEventListener('click', () => togglePinSite(site.id));
      actions.appendChild(pinBtn);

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

  function switchTab(tabKey, persist = true) {
    const resolved = els.panels[tabKey] ? tabKey : 'sites';
    activeTab = resolved;
    els.tabBtns.forEach((btn) => {
      const selected = btn.dataset.tab === resolved;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
    Object.keys(els.panels).forEach((key) => {
      els.panels[key].classList.toggle('hidden', key !== resolved);
    });
    if (persist && settings.lastActiveTab !== resolved) {
      saveSettings({ lastActiveTab: resolved });
    }
  }

  function openSubview(title, activeBodyEl) {
    els.moreMenu.classList.add('hidden');
    els.menuBtn.setAttribute('aria-expanded', 'false');
    els.subviewTitle.textContent = title;
    if (els.subviewBody) {
      els.subviewBody.classList.toggle('is-flush', activeBodyEl === els.reportBody);
    }
    [els.siteConfigBody, els.reportBody, els.aboutBody].forEach((b) => {
      b.classList.toggle('hidden', b !== activeBodyEl);
    });
    els.subview.classList.add('is-open');
    els.subview.setAttribute('aria-hidden', 'false');
  }

  function closeRedactEditor() {
    if (els.rpEditor) els.rpEditor.hidden = true;
    document.documentElement.classList.remove('is-editing-shot');
    if (els.rpCanvasWrap) els.rpCanvasWrap.classList.remove('is-zoomed');
    if (els.rpZoomToggle) {
      els.rpZoomToggle.setAttribute('aria-pressed', 'false');
      els.rpZoomToggle.textContent = '2×';
    }
  }

  function closeSubview() {
    editingSiteId = null;
    closeRedactEditor();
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
    if (els.sitePinToggle) {
      els.sitePinToggle.checked = isSitePinned(site.id);
    }
    openSubview(`${dict.siteSettingsTitle} ${site.name}`, els.siteConfigBody);
  }

  function buildDiagnosticsText() {
    return [
      `Extension: RightFlow v${getManifestVersion()}`,
      `Host: ${currentHostname || 'N/A'}`,
      `Algorithm: ${settings.algorithm}`,
      `AutoAnywhere: ${Boolean(settings.autoDetectAllSites)}`,
      `Font: ${settings.fontFamily} (${settings.fontSize}%)`,
      `Browser: ${navigator.userAgent}`
    ].join('\n');
  }

  function refreshDiagnosticsBox() {
    if (els.diagnosticsBox) {
      els.diagnosticsBox.textContent = buildDiagnosticsText();
    }
  }

  function setReportStatus(msg, kind = 'info') {
    if (!els.rpStatus) return;
    if (!msg) {
      els.rpStatus.textContent = '';
      delete els.rpStatus.dataset.kind;
      return;
    }
    els.rpStatus.textContent = msg;
    els.rpStatus.dataset.kind = kind;
  }

  function showShotPreview(blob) {
    const dict = I18N[getLang()];
    if (shotObjectUrl) URL.revokeObjectURL(shotObjectUrl);
    shotBlob = blob;
    shotObjectUrl = URL.createObjectURL(blob);

    if (els.rpShotImg) {
      els.rpShotImg.src = shotObjectUrl;
      els.rpShotImg.hidden = false;
    }
    if (els.rpShotPh) els.rpShotPh.hidden = true;
    if (els.rpAttach) els.rpAttach.classList.add('attach--has-shot');
    if (els.rpShot) els.rpShot.checked = true;
    if (els.rpShotBadge) els.rpShotBadge.hidden = false;
    if (els.rpShotTitle) els.rpShotTitle.textContent = dict.rpShotReady || dict.capturePreview;
    if (els.rpShotSub) els.rpShotSub.hidden = true;
    if (els.capturePreviewBtn) els.capturePreviewBtn.hidden = true;
    if (els.rpRedactBtn) els.rpRedactBtn.hidden = false;
    if (els.rpShotRemove) els.rpShotRemove.hidden = false;
    if (els.rpSend && !els.rpSend.disabled && dict.sendWithShot) {
      els.rpSend.textContent = dict.sendWithShot;
    }
  }

  function clearShotPreview() {
    const dict = I18N[getLang()];
    if (shotObjectUrl) {
      URL.revokeObjectURL(shotObjectUrl);
      shotObjectUrl = null;
    }
    shotBlob = null;
    rawShotDataUrl = null;
    redactHistory.length = 0;

    if (els.rpShotImg) {
      els.rpShotImg.removeAttribute('src');
      els.rpShotImg.hidden = true;
    }
    if (els.rpShotPh) els.rpShotPh.hidden = false;
    if (els.rpAttach) els.rpAttach.classList.remove('attach--has-shot');
    if (els.rpShot) els.rpShot.checked = false;
    if (els.rpShotBadge) els.rpShotBadge.hidden = true;
    if (els.rpShotSub) els.rpShotSub.hidden = false;
    if (els.rpShotTitle) els.rpShotTitle.textContent = dict.rpShotInvite || '';
    if (els.capturePreviewBtn) els.capturePreviewBtn.hidden = false;
    if (els.rpRedactBtn) els.rpRedactBtn.hidden = true;
    if (els.rpShotRemove) els.rpShotRemove.hidden = true;
    closeRedactEditor();
    if (els.rpSend && !els.rpSend.disabled) {
      els.rpSend.textContent = dict.sendReport;
    }
  }

  async function compressScreenshot(dataUrl, maxWidth = 1280, targetBytes = 350000) {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = dataUrl;
    });

    const scale = Math.min(1, maxWidth / Math.max(1, img.width));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let quality = 0.82;
    let blob = null;
    do {
      blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      quality -= 0.1;
    } while (blob && blob.size > targetBytes && quality > 0.3);

    return blob;
  }

  async function captureTabScreenshot() {
    if (!api.tabs || !api.tabs.captureVisibleTab) return false;
    try {
      const dataUrl = await callAsync(api.tabs, 'captureVisibleTab', null, { format: 'png' });
      if (!dataUrl) return false;
      const blob = await compressScreenshot(dataUrl);
      if (!blob) return false;

      rawShotDataUrl = dataUrl;
      showShotPreview(blob);
      return true;
    } catch (_) {
      return false;
    }
  }

  async function openRedactEditor() {
    if (!rawShotDataUrl || !els.rpCanvas || !els.rpEditor) return;
    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = rawShotDataUrl;
      });
      const scale = Math.min(1, 1280 / Math.max(1, img.width));
      const canvas = els.rpCanvas;
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      redactHistory.length = 0;
      redactHistory.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (els.rpCanvasWrap) els.rpCanvasWrap.classList.remove('is-zoomed');
      if (els.rpZoomToggle) {
        els.rpZoomToggle.setAttribute('aria-pressed', 'false');
        els.rpZoomToggle.textContent = '2×';
      }
      document.documentElement.classList.add('is-editing-shot');
      els.rpEditor.hidden = false;
    } catch (_) {}
  }

  async function ensureDataConsent({ withShot, hasContact }) {
    if (!hasNativeBrowserNamespace() || !api.permissions || !api.permissions.request) {
      return true;
    }
    const types = ['technicalAndInteraction'];
    if (currentHostname) {
      types.push('browsingActivity');
    }
    if (withShot) {
      types.push('websiteContent');
    }
    if (hasContact) {
      types.push('personallyIdentifyingInfo');
    }
    try {
      const granted = await callAsync(api.permissions, 'contains', { data_collection: types });
      if (granted) return true;
      return Boolean(await callAsync(api.permissions, 'request', { data_collection: types }));
    } catch (_) {
      return false;
    }
  }

  async function sendBugReport() {
    const dict = I18N[getLang()];
    const note = els.rpNote ? els.rpNote.value.trim() : '';
    const contact = els.rpContact ? els.rpContact.value.trim() : '';
    const diagnostics = els.diagnosticsBox ? els.diagnosticsBox.textContent.trim() : '';
    if (note.length < 3 && !diagnostics) {
      setReportStatus(dict.reportEmptyError, 'error');
      return;
    }

    const withShot = Boolean(els.rpShot && els.rpShot.checked && shotBlob);
    if (!(await ensureDataConsent({ withShot, hasContact: Boolean(contact) }))) {
      setReportStatus(dict.reportConsentDenied, 'error');
      return;
    }

    els.copyDiagBtn.classList.remove('is-highlighted');
    els.rpGithub.classList.remove('is-highlighted');
    els.rpSend.disabled = true;
    els.rpSend.textContent = dict.sendingReport;
    setReportStatus('');

    const formData = new FormData();
    formData.set('note', note);
    formData.set('contact', contact);
    formData.set('category', els.rpCategory ? els.rpCategory.value : 'other');
    formData.set('lang', getLang());
    formData.set('version', getManifestVersion());
    formData.set('diagnostics', diagnostics);
    formData.set('website', els.rpWebsite ? els.rpWebsite.value : '');
    if (withShot) {
      formData.set('screenshot', shotBlob, 'screenshot.jpg');
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(REPORT_ENDPOINT, {
        method: 'POST',
        body: formData,
        signal: ctrl.signal
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.ok) {
        const sentText = (dict.reportSentMsg || 'Report sent ({id})').replace('{id}', data.id);
        setReportStatus(sentText, 'success');
        if (els.rpNote) els.rpNote.value = '';
        if (els.rpCount) els.rpCount.textContent = '0/500';
        clearShotPreview();
      } else if (res.status === 429) {
        setReportStatus(dict.reportRateLimited, 'error');
      } else if (res.status === 413) {
        setReportStatus(dict.reportTooLarge, 'error');
      } else {
        throw new Error(`http_${res.status}`);
      }
    } catch (_) {
      setReportStatus(dict.reportSendFailed, 'error');
      els.copyDiagBtn.classList.add('is-highlighted');
      els.rpGithub.classList.add('is-highlighted');
    } finally {
      clearTimeout(timer);
      els.rpSend.disabled = false;
      const curDict = I18N[getLang()];
      els.rpSend.textContent =
        shotBlob && curDict.sendWithShot ? curDict.sendWithShot : curDict.sendReport;
    }
  }

  async function openGithubFallback() {
    const category = els.rpCategory ? els.rpCategory.value : 'other';
    const note = els.rpNote ? els.rpNote.value.trim() : '';
    const diagnostics = els.diagnosticsBox ? els.diagnosticsBox.textContent.trim() : '';
    const title = `[Bug] ${category}${currentHostname ? ` (${currentHostname})` : ''}`;
    const body = `${note ? note + '\n\n' : ''}---\n\`\`\`\n${diagnostics}\n\`\`\``.slice(0, 5500);
    const url = `https://github.com/${GITHUB_REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    if (api.tabs) {
      try {
        await callAsync(api.tabs, 'create', { url });
      } catch (_) {}
    }
  }

  function openReportSubview() {
    const dict = I18N[getLang()];
    refreshDiagnosticsBox();
    setReportStatus('');
    els.copyDiagBtn.classList.remove('is-highlighted');
    els.rpGithub.classList.remove('is-highlighted');
    if (els.rpCount && els.rpNote) {
      els.rpCount.textContent = `${els.rpNote.value.length}/500`;
    }
    openSubview(dict.reportBug, els.reportBody);
  }

  function openAboutSubview() {
    const dict = I18N[getLang()];
    openSubview(dict.aboutTitle, els.aboutBody);
  }

  function addCurrentSite() {
    if (!currentHostname) return;
    const cleanHost = currentHostname.replace(/^www\./, '');
    if (matchSiteByHostname(currentHostname, settings.customSites, currentTabUrl)) return;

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
    syncMasterPowerUI();
    els.autoDetectAllToggle.checked = Boolean(settings.autoDetectAllSites);
    els.reverseArrowsToggle.checked = Boolean(settings.reverseArrows);
    els.protectCodeToggle.checked = Boolean(settings.protectCodeBlocks);
    els.fontSelect.value = settings.fontFamily || 'vazirmatn';
    els.fontSizeRange.value = settings.fontSize || 100;
    els.fontSizeValue.textContent = `${settings.fontSize || 100}%`;

    switchTab(settings.lastActiveTab || 'sites', false);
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

    const setMasterEnabled = (next) => {
      saveSettings({ enabled: Boolean(next) });
      syncMasterPowerUI();
      renderHeroCard();
    };

    if (els.masterPowerBtn) {
      els.masterPowerBtn.addEventListener('click', () => setMasterEnabled(!settings.enabled));
    }

    if (els.turnOnBtn) {
      els.turnOnBtn.addEventListener('click', () => setMasterEnabled(true));
    }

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

    els.themeRadios.forEach((radio) => {
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        saveSettings({ theme: radio.value });
        applyTheme();
      });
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
      syncAllSitesHint();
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

    if (els.sitePinToggle) {
      els.sitePinToggle.addEventListener('change', () => {
        if (!editingSiteId) return;
        const current = Array.isArray(settings.pinnedSites) ? settings.pinnedSites : [];
        const wantPin = els.sitePinToggle.checked;
        const nextPinned = wantPin
          ? (current.includes(editingSiteId) ? current : [editingSiteId, ...current])
          : current.filter((id) => id !== editingSiteId);
        saveSettings({ pinnedSites: nextPinned });
        renderSitesList();
      });
    }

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

    if (els.rpContactToggle && els.rpContact) {
      els.rpContactToggle.addEventListener('click', () => {
        const willOpen = els.rpContact.hidden;
        els.rpContact.hidden = !willOpen;
        els.rpContactToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        if (willOpen) els.rpContact.focus();
      });
    }

    els.capturePreviewBtn.addEventListener('click', () => {
      captureTabScreenshot();
    });

    if (els.rpThumbBtn) {
      els.rpThumbBtn.addEventListener('click', () => {
        if (rawShotDataUrl) {
          openRedactEditor();
        } else {
          captureTabScreenshot();
        }
      });
    }

    if (els.rpRedactBtn) {
      els.rpRedactBtn.addEventListener('click', openRedactEditor);
    }

    if (els.rpCanvas) {
      let dragStart = null;
      const toCanvasPoint = (e) => {
        const rect = els.rpCanvas.getBoundingClientRect();
        const scaleX = els.rpCanvas.width / Math.max(1, rect.width);
        const scaleY = els.rpCanvas.height / Math.max(1, rect.height);
        return {
          x: (e.clientX - rect.left) * scaleX,
          y: (e.clientY - rect.top) * scaleY
        };
      };

      els.rpCanvas.addEventListener('pointerdown', (e) => {
        els.rpCanvas.setPointerCapture(e.pointerId);
        dragStart = toCanvasPoint(e);
      });

      els.rpCanvas.addEventListener('pointermove', (e) => {
        if (!dragStart || redactHistory.length === 0) return;
        const ctx = els.rpCanvas.getContext('2d');
        const pt = toCanvasPoint(e);
        const rx = Math.min(dragStart.x, pt.x);
        const ry = Math.min(dragStart.y, pt.y);
        const rw = Math.abs(pt.x - dragStart.x);
        const rh = Math.abs(pt.y - dragStart.y);
        ctx.putImageData(redactHistory[redactHistory.length - 1], 0, 0);
        ctx.fillStyle = '#000000';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.restore();
      });

      const finishDraw = (e) => {
        if (!dragStart) return;
        const ctx = els.rpCanvas.getContext('2d');
        let committed = false;
        if (e && typeof e.clientX === 'number' && redactHistory.length > 0) {
          const pt = toCanvasPoint(e);
          const rx = Math.min(dragStart.x, pt.x);
          const ry = Math.min(dragStart.y, pt.y);
          const rw = Math.abs(pt.x - dragStart.x);
          const rh = Math.abs(pt.y - dragStart.y);
          ctx.putImageData(redactHistory[redactHistory.length - 1], 0, 0);
          if (rw > 2 && rh > 2) {
            ctx.fillStyle = '#000000';
            ctx.fillRect(rx, ry, rw, rh);
            committed = true;
          }
        }
        dragStart = null;
        if (committed) {
          redactHistory.push(ctx.getImageData(0, 0, els.rpCanvas.width, els.rpCanvas.height));
        }
      };

      els.rpCanvas.addEventListener('pointerup', finishDraw);
      els.rpCanvas.addEventListener('pointercancel', () => finishDraw(null));
    }

    if (els.rpZoomToggle && els.rpCanvasWrap) {
      els.rpZoomToggle.addEventListener('click', () => {
        const zoomed = els.rpCanvasWrap.classList.toggle('is-zoomed');
        els.rpZoomToggle.setAttribute('aria-pressed', zoomed ? 'true' : 'false');
        els.rpZoomToggle.textContent = zoomed ? '1×' : '2×';
      });
    }

    if (els.rpUndo) {
      els.rpUndo.addEventListener('click', () => {
        if (redactHistory.length > 1 && els.rpCanvas) {
          redactHistory.pop();
          els.rpCanvas.getContext('2d').putImageData(redactHistory[redactHistory.length - 1], 0, 0);
        }
      });
    }

    if (els.rpEditCancel && els.rpEditor) {
      els.rpEditCancel.addEventListener('click', closeRedactEditor);
    }

    if (els.rpEditDone && els.rpCanvas && els.rpEditor) {
      els.rpEditDone.addEventListener('click', async () => {
        try {
          const redactedDataUrl = els.rpCanvas.toDataURL('image/png');
          const blob = await compressScreenshot(redactedDataUrl);
          if (blob) {
            rawShotDataUrl = redactedDataUrl;
            showShotPreview(blob);
          }
        } catch (_) {}
        closeRedactEditor();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && els.rpEditor && !els.rpEditor.hidden) {
        closeRedactEditor();
      }
    });

    if (els.rpShot) {
      els.rpShot.addEventListener('change', async () => {
        if (els.rpShot.checked && !shotBlob) {
          const captured = await captureTabScreenshot();
          if (!captured) els.rpShot.checked = false;
        }
      });
    }

    if (els.rpShotRemove) {
      els.rpShotRemove.addEventListener('click', clearShotPreview);
    }

    if (els.rpNote && els.rpCount) {
      els.rpNote.addEventListener('input', () => {
        els.rpCount.textContent = `${els.rpNote.value.length}/500`;
      });
    }

    if (els.rpSend) {
      els.rpSend.addEventListener('click', sendBugReport);
    }

    if (els.rpGithub) {
      els.rpGithub.addEventListener('click', (e) => {
        e.preventDefault();
        openGithubFallback();
      });
    }

    els.copyDiagBtn.addEventListener('click', () => {
      const dict = I18N[getLang()];
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(els.diagnosticsBox.textContent)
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
    applyTheme();
    bindEvents();

    try {
      const tabs = await callAsync(api.tabs, 'query', { active: true, currentWindow: true });
      if (tabs && tabs[0]) {
        currentTabId = tabs[0].id;
          if (tabs[0].url) {
          currentTabUrl = tabs[0].url;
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

    if (
      currentTabId &&
      currentHostname &&
      !matchSiteByHostname(currentHostname, settings.customSites, currentTabUrl)
    ) {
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
