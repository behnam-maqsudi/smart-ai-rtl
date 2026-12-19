(function () {
  'use strict';

  const { getNamespace, callAsync } = globalThis.AI_RTL_API;
  const api = getNamespace();
  const config = globalThis.AI_RTL_CONFIG || {
    DEFAULT_SETTINGS: {
      enabled: true,
      autoDetectAllSites: false,
      algorithm: 'smart',
      reverseArrows: true,
      protectCodeBlocks: true,
      fontFamily: 'vazirmatn',
      fontSize: 100,
      siteStates: {},
      siteConfigs: {},
      customSites: []
    },
    matchSiteByHostname: () => null
  };

  const { detector, fontLoader, domRtl } = globalThis.AIRTL;
  const engine = domRtl.createEngine();

  let currentSettings = { ...config.DEFAULT_SETTINGS };
  let activeMode = 'off';

  function resolveEffectiveConfig(settings) {
    const hostname = window.location.hostname.toLowerCase();
    const matchedSite = config.matchSiteByHostname(hostname, settings.customSites, window.location.href);
    const siteCfg =
      matchedSite && settings.siteConfigs && settings.siteConfigs[matchedSite.id]
        ? settings.siteConfigs[matchedSite.id]
        : {};

    const effective = {
      algorithm: siteCfg.algorithm || settings.algorithm || 'smart',
      fontFamily: siteCfg.fontFamily || settings.fontFamily || 'vazirmatn',
      fontSize: siteCfg.fontSize !== undefined ? Number(siteCfg.fontSize) : Number(settings.fontSize || 100)
    };

    if (!settings.enabled) {
      return { mode: 'off', site: matchedSite, effective };
    }

    if (matchedSite) {
      const siteStates = settings.siteStates || {};
      const isSiteEnabled =
        Object.prototype.hasOwnProperty.call(siteStates, matchedSite.id)
          ? Boolean(siteStates[matchedSite.id])
          : Boolean(matchedSite.defaultEnabled);
      return {
        mode: isSiteEnabled ? effective.algorithm : 'off',
        site: matchedSite,
        effective
      };
    }

    if (settings.autoDetectAllSites) {
      return { mode: effective.algorithm, site: null, effective };
    }

    return { mode: 'off', site: null, effective };
  }

  function applySettings(settings) {
    currentSettings = { ...config.DEFAULT_SETTINGS, ...settings };
    const { mode, site, effective } = resolveEffectiveConfig(currentSettings);
    activeMode = mode;
    const html = document.documentElement;

    engine.clearAll();

    if (mode === 'off') return;

    if (currentSettings.protectCodeBlocks) {
      html.setAttribute('data-ai-rtl-protect-code', 'true');
    }

    const useCustomFont = Boolean(effective.fontFamily && effective.fontFamily !== 'inherit');
    if (useCustomFont) {
      if (effective.fontFamily === 'vazirmatn') {
        fontLoader.ensureVazirmatnLoaded();
      }
      html.setAttribute('data-ai-rtl-custom-font', 'true');
      html.style.setProperty('--ai-rtl-font', fontLoader.getFontStack(effective.fontFamily));
    }

    const useFontScale = Boolean(effective.fontSize && effective.fontSize !== 100);
    const fontScale = useFontScale ? effective.fontSize / 100 : 1;
    if (useFontScale) {
      html.setAttribute('data-ai-rtl-font-scale', 'true');
      html.style.setProperty('--ai-rtl-font-size', `${effective.fontSize}%`);
    }

    if (mode === 'full') {
      html.setAttribute('data-ai-rtl-full', 'true');
      if (currentSettings.reverseArrows && document.body) {
        detector.reverseArrowsInElement(document.body, engine.isInsideProtectedBlock);
      }
      if (useFontScale) {
        engine.start({
          mode: 'full',
          site,
          reverseArrows: false,
          protectCodeBlocks: Boolean(currentSettings.protectCodeBlocks),
          useCustomFont,
          useFontScale,
          fontScale
        });
      }
      return;
    }

    engine.start({
      mode,
      site,
      reverseArrows: Boolean(currentSettings.reverseArrows),
      protectCodeBlocks: Boolean(currentSettings.protectCodeBlocks),
      useCustomFont,
      useFontScale,
      fontScale
    });
  }

  function pageHasRtlContent() {
    if (!document.body) return false;
    const text = (document.body.innerText || '').slice(0, 6000);
    return detector.hasRtlChar(text);
  }

  function handleInputEvent(e) {
    if (activeMode !== 'smart' && activeMode !== 'auto') return;
    const target = e.target;
    if (target && target.tagName === 'INPUT' && !/^(text|search)$/i.test(target.type || 'text')) {
      return;
    }
    engine.handleInput(target);
  }

  async function loadAndApplySettings() {
    try {
      const items = await callAsync(api.storage.local, 'get', config.DEFAULT_SETTINGS);
      applySettings(items || config.DEFAULT_SETTINGS);
    } catch (_) {
      applySettings(config.DEFAULT_SETTINGS);
    }
  }

  const RELEVANT_PAGE_KEYS = new Set([
    'enabled',
    'autoDetectAllSites',
    'algorithm',
    'reverseArrows',
    'protectCodeBlocks',
    'fontFamily',
    'fontSize',
    'siteStates',
    'siteConfigs',
    'customSites'
  ]);

  function init() {
    document.addEventListener('input', handleInputEvent, true);

    if (api.runtime && api.runtime.onMessage) {
      api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'AI_RTL_CHECK_PAGE') {
          sendResponse({ hasRtl: pageHasRtlContent() });
        }
      });
    }

    loadAndApplySettings();

    if (typeof navigation !== 'undefined' && navigation.addEventListener) {
      navigation.addEventListener('navigatesuccess', loadAndApplySettings);
    }
    window.addEventListener('popstate', loadAndApplySettings);

    if (api.storage && api.storage.onChanged) {
      api.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        if (!changes || !Object.keys(changes).some((k) => RELEVANT_PAGE_KEYS.has(k))) {
          return;
        }
        loadAndApplySettings();
      });
    }
  }

  init();
})();
