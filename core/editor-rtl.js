(function (root) {
  'use strict';

  const editableIds = new WeakMap();
  const editorChildRulesMap = new WeakMap();
  const editorOptionsSigMap = new WeakMap();
  const activeEditors = new Set();
  let editableCounter = 0;
  let editorStyleSheet = null;
  let fallbackStyleEl = null;
  let lastStyleSheetCss = '';

  const NESTED_CONTAINER_TAGS = new Set(['UL', 'OL', 'BLOCKQUOTE']);

  function buildBlockRule(selector, dir, useCustomFont, useFontScale, isMixedMultiline) {
    if (!dir) return '';
    if (isMixedMultiline) {
      return `${selector} { direction: ${dir === 'rtl' ? 'rtl' : 'ltr'} !important; text-align: start !important; unicode-bidi: plaintext !important;${
        useCustomFont ? ' font-family: var(--ai-rtl-font) !important;' : ''
      }${useFontScale ? ' font-size: var(--ai-rtl-font-size, 100%) !important;' : ''} }`;
    }
    if (dir === 'rtl') {
      return `${selector} { direction: rtl !important; text-align: right !important; unicode-bidi: isolate !important;${
        useCustomFont ? ' font-family: var(--ai-rtl-font) !important;' : ''
      }${useFontScale ? ' font-size: var(--ai-rtl-font-size, 100%) !important;' : ''} }`;
    }
    return `${selector} { direction: ltr !important; text-align: left !important; unicode-bidi: isolate !important; }`;
  }

  function isMixedMultilineText(el, text, detector) {
    if (!text) return false;
    const hasBreak =
      text.indexOf('\n') !== -1 ||
      (el.childElementCount > 0 && Boolean(el.querySelector && el.querySelector('br')));
    return hasBreak && detector.hasRtlChar(text);
  }

  function buildChildRule(ceId, child, j, detector, useCustomFont, useFontScale) {
    if (NESTED_CONTAINER_TAGS.has(child.tagName) && child.children.length > 0) {
      const nested = [];
      let hasNestedRtl = false;
      for (let k = 0; k < child.children.length; k++) {
        const sub = child.children[k];
        const subText = detector.getDirectTextWithoutCode(sub);
        const subDir = detector.detectDirection(subText);
        if (subDir === 'rtl') hasNestedRtl = true;
        nested.push(
          buildBlockRule(
            `[data-ai-rtl-ce-id="${ceId}"] > :nth-child(${j + 1}) > :nth-child(${k + 1})`,
            subDir,
            useCustomFont,
            useFontScale,
            isMixedMultilineText(sub, subText, detector)
          )
        );
      }
      nested.push(
        `[data-ai-rtl-ce-id="${ceId}"] > :nth-child(${j + 1}) { direction: ${
          hasNestedRtl ? 'rtl' : 'ltr'
        } !important; }`
      );
      return nested.join('\n');
    }

    const text = detector.getDirectTextWithoutCode(child);
    const dir = detector.detectDirection(text);
    return buildBlockRule(
      `[data-ai-rtl-ce-id="${ceId}"] > :nth-child(${j + 1})`,
      dir,
      useCustomFont,
      useFontScale,
      isMixedMultilineText(child, text, detector)
    );
  }

  function findDirectChildForNode(ed, targetNode) {
    let cur = targetNode && targetNode !== ed ? targetNode : null;
    if (!cur && typeof document.getSelection === 'function') {
      const sel = document.getSelection();
      cur = sel && sel.anchorNode;
    }
    while (cur && cur !== ed) {
      if (cur.parentElement === ed) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  function syncFallbackStyleEl(cssText) {
    if (!fallbackStyleEl) {
      fallbackStyleEl = document.getElementById('ai-rtl-editor-style');
      if (!fallbackStyleEl) {
        fallbackStyleEl = document.createElement('style');
        fallbackStyleEl.id = 'ai-rtl-editor-style';
        fallbackStyleEl.setAttribute('data-ai-rtl-ui', 'true');
        (document.head || document.documentElement).appendChild(fallbackStyleEl);
      }
    }
    fallbackStyleEl.textContent = cssText;
  }

  function flushStyleSheet() {
    const chunks = [];
    for (const ed of Array.from(activeEditors)) {
      if (!ed.isConnected) {
        activeEditors.delete(ed);
        continue;
      }
      const rules = editorChildRulesMap.get(ed);
      if (rules && rules.length > 0) {
        const joined = rules.filter(Boolean).join('\n');
        if (joined) chunks.push(joined);
      }
    }
    const nextCss = chunks.join('\n');
    if (nextCss === lastStyleSheetCss) return;
    lastStyleSheetCss = nextCss;

    try {
      if (typeof CSSStyleSheet !== 'undefined' && 'adoptedStyleSheets' in document) {
        if (!editorStyleSheet) {
          editorStyleSheet = new CSSStyleSheet();
        }
        if (!document.adoptedStyleSheets.includes(editorStyleSheet)) {
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, editorStyleSheet];
        }
        editorStyleSheet.replaceSync(nextCss);
        return;
      }
    } catch (_) {
      // Fall back to a regular <style> element when adoptedStyleSheets is restricted (e.g. Firefox sandbox)
    }

    try {
      syncFallbackStyleEl(nextCss);
    } catch (_) {}
  }

  function syncSingleEditor(ed, options, detector) {
    const hasBlockChildFn = options && options.hasBlockChildFn;
    if (!ed || !hasBlockChildFn || !hasBlockChildFn(ed)) return false;

    const useCustomFont = Boolean(options && options.useCustomFont);
    const useFontScale = Boolean(options && options.useFontScale);
    const optSig = `${useCustomFont ? 1 : 0}:${useFontScale ? 1 : 0}`;

    if (ed.hasAttribute('data-ai-rtl')) {
      ed.removeAttribute('data-ai-rtl');
    }

    let ceId = editableIds.get(ed);
    if (!ceId) {
      ceId = `ce-${++editableCounter}`;
      editableIds.set(ed, ceId);
    }
    if (ed.getAttribute('data-ai-rtl-ce-id') !== ceId) {
      ed.setAttribute('data-ai-rtl-ce-id', ceId);
    }
    activeEditors.add(ed);

    const children = ed.children;
    const cachedRules = editorChildRulesMap.get(ed);
    if (
      options &&
      options.targetEditor === ed &&
      cachedRules &&
      editorOptionsSigMap.get(ed) === optSig &&
      cachedRules.length === children.length
    ) {
      const activeChild = findDirectChildForNode(ed, options.targetNode);
      if (activeChild) {
        const j = Array.prototype.indexOf.call(children, activeChild);
        if (j !== -1) {
          const nextRule = buildChildRule(ceId, activeChild, j, detector, useCustomFont, useFontScale);
          if (nextRule === cachedRules[j]) {
            return false;
          }
          cachedRules[j] = nextRule;
          return true;
        }
      }
    }

    const nextRules = new Array(children.length);
    for (let j = 0; j < children.length; j++) {
      nextRules[j] = buildChildRule(ceId, children[j], j, detector, useCustomFont, useFontScale);
    }
    editorChildRulesMap.set(ed, nextRules);
    editorOptionsSigMap.set(ed, optSig);
    return true;
  }

  /**
   * Apply per-paragraph RTL/LTR rules inside block-based contenteditable editors
   * (ProseMirror, Tiptap, Lexical, Quill) using adoptedStyleSheets so we never
   * mutate child <p>/<div> attributes or trigger editor DOMObserver rebuild loops.
   */
  function updateEditableChildStyles(options) {
    const detector = root.AIRTL && root.AIRTL.detector;
    if (!detector) return;

    if (options && options.targetEditor) {
      if (syncSingleEditor(options.targetEditor, options, detector)) {
        flushStyleSheet();
      }
      return;
    }

    const editableSelector = (options && options.editableSelector) || '[contenteditable="true"]';
    const editors = document.querySelectorAll(editableSelector);
    let changed = false;

    for (let i = 0; i < editors.length; i++) {
      if (syncSingleEditor(editors[i], options, detector)) {
        changed = true;
      }
    }

    if (changed) {
      flushStyleSheet();
    }
  }

  function clearEditableStyles() {
    activeEditors.clear();
    lastStyleSheetCss = '';
    if (editorStyleSheet) {
      try {
        editorStyleSheet.replaceSync('');
      } catch (_) {}
    }
    if (fallbackStyleEl) {
      fallbackStyleEl.remove();
      fallbackStyleEl = null;
    }
    const ceRoots = document.querySelectorAll('[data-ai-rtl-ce-id]');
    for (let i = 0; i < ceRoots.length; i++) {
      ceRoots[i].removeAttribute('data-ai-rtl-ce-id');
    }
  }

  const ns = (root.AIRTL = root.AIRTL || {});
  ns.editorRtl = {
    updateEditableChildStyles,
    clearEditableStyles
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
