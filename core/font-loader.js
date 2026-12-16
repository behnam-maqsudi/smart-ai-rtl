(function (root) {
  'use strict';

  const extApi = root.AI_RTL_API;
  const api = extApi ? extApi.getNamespace() : (typeof browser !== 'undefined' ? browser : chrome);
  let vazirmatnPromise = null;

  /**
   * Load bundled Vazirmatn woff2 files via FontFace ArrayBuffer so strict site CSP
   * (e.g. font-src 'none' or restricted CDN policies) cannot block the font.
   */
  function ensureVazirmatnLoaded() {
    if (vazirmatnPromise) return vazirmatnPromise;
    if (typeof FontFace === 'undefined' || !api.runtime || !api.runtime.getURL) {
      vazirmatnPromise = Promise.resolve();
      return vazirmatnPromise;
    }

    const loadWeight = async (file, weight) => {
      try {
        const res = await fetch(api.runtime.getURL(file));
        if (!res.ok) return;
        const buf = await res.arrayBuffer();
        const face = new FontFace('Vazirmatn', buf, { weight, style: 'normal', display: 'swap' });
        await face.load();
        document.fonts.add(face);
      } catch (_) {
        // Gracefully fall back to system-ui stack
      }
    };

    vazirmatnPromise = Promise.all([
      loadWeight('fonts/Vazirmatn-Regular.woff2', '400'),
      loadWeight('fonts/Vazirmatn-Bold.woff2', '700')
    ]);
    return vazirmatnPromise;
  }

  function getFontStack(fontKey) {
    switch (fontKey) {
      case 'vazirmatn':
        return '"Vazirmatn", system-ui, -apple-system, "Segoe UI", "Tahoma", sans-serif';
      case 'tahoma':
        return '"Tahoma", system-ui, sans-serif';
      case 'system-persian':
      default:
        return 'system-ui, -apple-system, "Segoe UI", "Tahoma", sans-serif';
    }
  }

  const ns = (root.AIRTL = root.AIRTL || {});
  ns.fontLoader = {
    ensureVazirmatnLoaded,
    getFontStack
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
