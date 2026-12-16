(function (root) {
  'use strict';

  const editableIds = new WeakMap();
  let editableCounter = 0;
  let editorStyleSheet = null;

  /**
   * Apply per-paragraph RTL/LTR rules inside block-based contenteditable editors
   * (ProseMirror, Tiptap, Lexical, Quill) using adoptedStyleSheets so we never
   * mutate child <p>/<div> attributes or trigger editor DOMObserver rebuild loops.
   */
  function updateEditableChildStyles(options) {
    const detector = root.AIRTL && root.AIRTL.detector;
    if (!detector) return;

    const hasBlockChildFn = options && options.hasBlockChildFn;
    const useCustomFont = Boolean(options && options.useCustomFont);
    const editableSelector = (options && options.editableSelector) || '[contenteditable="true"]';
    const editors = document.querySelectorAll(editableSelector);
    const rules = [];

    for (let i = 0; i < editors.length; i++) {
      const ed = editors[i];
      if (!hasBlockChildFn || !hasBlockChildFn(ed)) continue;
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

      const children = ed.children;
      for (let j = 0; j < children.length; j++) {
        const child = children[j];
        const dir = detector.detectDirection(child.textContent || '');
        if (dir === 'rtl') {
          rules.push(
            `[data-ai-rtl-ce-id="${ceId}"] > :nth-child(${j + 1}) { direction: rtl !important; text-align: right !important; unicode-bidi: isolate !important;${useCustomFont ? ' font-family: var(--ai-rtl-font) !important;' : ''} }`
          );
        } else {
          // Empty lines (e.g. right after Enter) and English lines stay LTR/left-aligned until Persian is typed
          rules.push(
            `[data-ai-rtl-ce-id="${ceId}"] > :nth-child(${j + 1}) { direction: ltr !important; text-align: left !important; unicode-bidi: isolate !important; }`
          );
        }
      }
    }

    try {
      if (!editorStyleSheet && typeof CSSStyleSheet !== 'undefined' && 'adoptedStyleSheets' in document) {
        editorStyleSheet = new CSSStyleSheet();
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, editorStyleSheet];
      }
      if (editorStyleSheet) {
        editorStyleSheet.replaceSync(rules.join('\n'));
      }
    } catch (_) {
      // Ignore if adoptedStyleSheets is restricted in this context
    }
  }

  function clearEditableStyles() {
    if (editorStyleSheet) {
      try {
        editorStyleSheet.replaceSync('');
      } catch (_) {}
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
