(function (root) {
  'use strict';

  function hasNativeBrowserNamespace() {
    return typeof browser !== 'undefined' && Boolean(browser && browser.runtime);
  }

  function getNamespace() {
    return hasNativeBrowserNamespace() ? browser : chrome;
  }

  /**
   * Call a WebExtension async method safely across Firefox (native Promise browser.*)
   * and Chromium (callback-bridged chrome.* that always consumes runtime.lastError).
   */
  function callAsync(targetObj, methodName, ...args) {
    if (!targetObj || typeof targetObj[methodName] !== 'function') {
      return Promise.resolve(undefined);
    }

    if (hasNativeBrowserNamespace()) {
      try {
        return Promise.resolve(targetObj[methodName](...args));
      } catch (err) {
        return Promise.reject(err);
      }
    }

    return new Promise((resolve, reject) => {
      let settled = false;
      try {
        const maybePromise = targetObj[methodName](...args, (result) => {
          if (settled) return;
          settled = true;
          const lastErr = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.lastError;
          if (lastErr) {
            reject(new Error(lastErr.message || String(lastErr)));
          } else {
            resolve(result);
          }
        });

        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then(
            (res) => {
              if (!settled) {
                settled = true;
                resolve(res);
              }
            },
            (err) => {
              if (!settled) {
                settled = true;
                reject(err);
              }
            }
          );
        }
      } catch (err) {
        if (!settled) {
          settled = true;
          reject(err);
        }
      }
    });
  }

  function getManifestVersion(fallback = '1.1.2') {
    try {
      const api = getNamespace();
      if (api && api.runtime && typeof api.runtime.getManifest === 'function') {
        const m = api.runtime.getManifest();
        if (m && m.version) return String(m.version);
      }
    } catch (_) {}
    return fallback;
  }

  function getRuntimeURL(path) {
    try {
      const api = getNamespace();
      if (api && api.runtime && typeof api.runtime.getURL === 'function') {
        return api.runtime.getURL(path);
      }
    } catch (_) {}
    return path;
  }

  root.AI_RTL_API = {
    getNamespace,
    hasNativeBrowserNamespace,
    callAsync,
    getManifestVersion,
    getRuntimeURL
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
