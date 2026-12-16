(function (root) {
  'use strict';

  const BASE_BLOCK_SELECTOR =
    'p, h1, h2, h3, h4, h5, h6, li, blockquote, td, th, dt, dd, summary, figcaption, .whitespace-pre-wrap, [data-thread-title]';
  const BLOCK_TAGS = new Set([
    'P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
    'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'TABLE',
    'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'NAV', 'ASIDE', 'MAIN', 'FORM', 'FIELDSET'
  ]);
  const LEAF_SELECTOR = 'div, span, a';
  const INPUT_SELECTOR = 'textarea, input[type="text"], input[type="search"], [contenteditable="true"]';
  const BASE_PROTECTED_SELECTOR =
    'pre, code, [data-code-block="true"], .katex, .MathJax, [data-d-component="math"], .cm-editor, .monaco-editor, svg';

  const origLineChildrenMap = new WeakMap();

  function createEngine() {
    let observer = null;
    let pendingRoots = new Set();
    let flushTimer = null;
    let activeOptions = {
      mode: 'smart',
      reverseArrows: true,
      useCustomFont: false,
      blockSelector: BASE_BLOCK_SELECTOR,
      protectedSelector: BASE_PROTECTED_SELECTOR,
      editableSelector: '[contenteditable="true"]'
    };

    const detector = () => root.AIRTL.detector;
    const editorRtl = () => root.AIRTL.editorRtl;

    function isInsideProtectedBlock(el) {
      if (!el || !el.closest) return false;
      return Boolean(el.closest(activeOptions.protectedSelector));
    }

    function hasBlockChild(el) {
      if (el.tagName === 'LI' || el.tagName === 'BLOCKQUOTE') return false;
      for (let i = 0; i < el.children.length; i++) {
        const child = el.children[i];
        if (BLOCK_TAGS.has(child.tagName)) return true;
        if (child.classList && child.classList.contains('whitespace-pre-wrap')) return true;
      }
      return false;
    }

    function hasDirectNonEmptyText(el) {
      for (let i = 0; i < el.childNodes.length; i++) {
        const n = el.childNodes[i];
        if (n.nodeType === 3 && n.nodeValue && n.nodeValue.trim().length > 0) {
          return true;
        }
      }
      return false;
    }

    function isBlockLikeDisplay(el) {
      const cs = getComputedStyle(el);
      return cs.display === 'block' || cs.display === 'flex' || cs.display === 'grid' || cs.display === 'list-item';
    }

    function hasBlockLikeChild(el) {
      for (let i = 0; i < el.children.length; i++) {
        const child = el.children[i];
        if (BLOCK_TAGS.has(child.tagName) || isBlockLikeDisplay(child)) return true;
      }
      return false;
    }

    function isLeafTextContainer(el) {
      if (hasBlockChild(el)) return false;
      if (hasDirectNonEmptyText(el)) return true;
      if (isBlockLikeDisplay(el) && !hasBlockLikeChild(el) && el.textContent && el.textContent.trim().length > 0) {
        return true;
      }
      return false;
    }

    function splitMixedLinesIfNeeded(el) {
      if (!el || el.hasAttribute('data-ai-rtl-lines')) return false;
      if (el.isContentEditable || el.closest('[contenteditable="true"], textarea, input') || isInsideProtectedBlock(el)) {
        return false;
      }
      for (let i = 0; i < el.children.length; i++) {
        if (BLOCK_TAGS.has(el.children[i].tagName)) return false;
      }
      const raw = el.textContent || '';
      if (!raw.includes('\n')) return false;

      const det = detector();
      const lines = [{ nodes: [], text: '' }];
      const pushNewLine = () => lines.push({ nodes: [], text: '' });

      for (let i = 0; i < el.childNodes.length; i++) {
        const child = el.childNodes[i];
        if (child.nodeType === 3) {
          const parts = (child.nodeValue || '').split('\n');
          for (let p = 0; p < parts.length; p++) {
            if (p > 0) pushNewLine();
            if (parts[p].length > 0) {
              const cur = lines[lines.length - 1];
              cur.nodes.push(document.createTextNode(parts[p]));
              cur.text += parts[p];
            }
          }
        } else if (child.nodeType === 1) {
          if (child.tagName === 'BR') {
            pushNewLine();
          } else {
            const cur = lines[lines.length - 1];
            cur.nodes.push(child.cloneNode(true));
            if (!det.SKIP_TAGS.has(child.tagName)) {
              cur.text += ' ' + (child.textContent || '');
            }
          }
        }
      }

      let hasRtlLine = false;
      let hasPureLtrLine = false;
      for (let i = 0; i < lines.length; i++) {
        const dir = det.detectDirection(lines[i].text);
        if (dir === 'rtl') hasRtlLine = true;
        else if (dir === 'ltr') hasPureLtrLine = true;
        if (hasRtlLine && hasPureLtrLine) break;
      }

      if (!hasRtlLine || !hasPureLtrLine) return false;

      origLineChildrenMap.set(
        el,
        Array.from(el.childNodes).map((n) => n.cloneNode(true))
      );
      el.setAttribute('data-ai-rtl-lines', 'true');
      const frag = document.createDocumentFragment();

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const span = document.createElement('span');
        span.className = 'ai-rtl-line';
        const dir = det.detectDirection(line.text) || 'ltr';
        span.setAttribute('data-ai-rtl', dir);
        span.setAttribute('dir', dir);
        if (line.nodes.length === 0) {
          span.appendChild(document.createElement('br'));
        } else {
          for (let j = 0; j < line.nodes.length; j++) {
            span.appendChild(line.nodes[j]);
          }
          if (dir === 'rtl' && activeOptions.reverseArrows) {
            det.reverseArrowsInElement(span, isInsideProtectedBlock);
          }
        }
        frag.appendChild(span);
      }

      el.replaceChildren(frag);
      return true;
    }

    function processElement(el) {
      const det = detector();
      if (!el || el.nodeType !== 1) return;
      if (el.hasAttribute('data-ai-rtl-ui') || (el.closest && el.closest('[data-ai-rtl-ui]'))) return;
      if (det.SKIP_TAGS.has(el.tagName) || isInsideProtectedBlock(el)) return;
      if (el.classList && el.classList.contains('ai-rtl-line')) return;

      const editableAncestor = el.closest && el.closest('[contenteditable="true"]');
      if (editableAncestor && editableAncestor !== el && hasBlockChild(editableAncestor)) {
        return;
      }

      // In sidebar navigation lists (e.g. Claude), keep <li> UI row order intact and let inner <a>/<span> align text
      if (el.tagName === 'LI' && el.closest && el.closest('nav, aside')) {
        return;
      }

      if (activeOptions.mode === 'auto') {
        if (!el.hasAttribute('dir')) {
          el.setAttribute('dir', 'auto');
        }
        return;
      }

      if (splitMixedLinesIfNeeded(el)) {
        if (el.getAttribute('dir') === 'auto') {
          el.setAttribute('data-ai-rtl-orig-dir', 'auto');
          el.removeAttribute('dir');
        }
        el.removeAttribute('data-ai-rtl');
        return;
      }
      if (el.hasAttribute('data-ai-rtl-lines')) return;

      const text =
        el.tagName === 'TEXTAREA' || el.tagName === 'INPUT'
          ? el.value
          : det.getDirectTextWithoutCode(el);

      const dir = det.detectDirection(text);
      const inEditable = Boolean(el.isContentEditable || editableAncestor);

      if (dir === 'rtl') {
        if (el.getAttribute('data-ai-rtl') !== 'rtl') {
          el.setAttribute('data-ai-rtl', 'rtl');
        }
        if (el.tagName === 'BLOCKQUOTE') {
          const hasPseudoBar = getComputedStyle(el, '::before').content !== 'none';
          const hasLeftBorder = parseFloat(getComputedStyle(el).borderLeftWidth) > 0;
          if (!hasPseudoBar && hasLeftBorder) {
            el.setAttribute('data-ai-rtl-add-border', 'true');
          }
        }
        if (el.getAttribute('dir') === 'auto') {
          el.setAttribute('data-ai-rtl-orig-dir', 'auto');
          el.setAttribute('dir', 'rtl');
        }
        if (!inEditable && activeOptions.reverseArrows) {
          det.reverseArrowsInElement(el, isInsideProtectedBlock);
        }
      } else if (dir === 'ltr') {
        if (el.getAttribute('data-ai-rtl') !== 'ltr') {
          el.setAttribute('data-ai-rtl', 'ltr');
        }
        if (el.getAttribute('dir') === 'auto') {
          el.setAttribute('data-ai-rtl-orig-dir', 'auto');
          el.setAttribute('dir', 'ltr');
        }
      } else {
        if (el.hasAttribute('data-ai-rtl')) {
          el.removeAttribute('data-ai-rtl');
        }
        if (el.hasAttribute('data-ai-rtl-orig-dir')) {
          el.setAttribute('dir', el.getAttribute('data-ai-rtl-orig-dir'));
          el.removeAttribute('data-ai-rtl-orig-dir');
        }
      }
    }

    function syncEditors() {
      editorRtl().updateEditableChildStyles({
        hasBlockChildFn: hasBlockChild,
        useCustomFont: activeOptions.useCustomFont,
        editableSelector: activeOptions.editableSelector
      });
    }

    function processSubtree(rootEl) {
      if (!rootEl || rootEl.nodeType !== 1) return;

      if (rootEl.matches) {
        if (rootEl.matches(INPUT_SELECTOR)) {
          if (hasBlockChild(rootEl)) {
            syncEditors();
          } else {
            processElement(rootEl);
          }
        } else if (rootEl.matches(activeOptions.blockSelector) && !hasBlockChild(rootEl)) {
          processElement(rootEl);
        } else if (rootEl.matches(LEAF_SELECTOR) && isLeafTextContainer(rootEl)) {
          processElement(rootEl);
        }
      }

      const inputs = rootEl.querySelectorAll(INPUT_SELECTOR);
      let sawBlockEditable = false;
      for (let i = 0; i < inputs.length; i++) {
        if (hasBlockChild(inputs[i])) {
          sawBlockEditable = true;
        } else {
          processElement(inputs[i]);
        }
      }
      if (sawBlockEditable || (rootEl.closest && rootEl.closest('[contenteditable="true"]'))) {
        syncEditors();
      }

      const blocks = rootEl.querySelectorAll(activeOptions.blockSelector);
      for (let i = 0; i < blocks.length; i++) {
        if (!hasBlockChild(blocks[i])) {
          processElement(blocks[i]);
        }
      }

      const leaves = rootEl.querySelectorAll(LEAF_SELECTOR);
      for (let i = 0; i < leaves.length; i++) {
        if (isLeafTextContainer(leaves[i])) {
          processElement(leaves[i]);
        }
      }
    }

    function stopObserver() {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      pendingRoots.clear();
    }

    function startObserver() {
      stopObserver();
      if (!document.body) return;

      observer = new MutationObserver((mutations) => {
        for (let i = 0; i < mutations.length; i++) {
          const m = mutations[i];
          if (m.type === 'childList') {
            for (let j = 0; j < m.addedNodes.length; j++) {
              const n = m.addedNodes[j];
              if (n.nodeType === 1) {
                pendingRoots.add(n);
              } else if (n.nodeType === 3 && m.target && m.target.nodeType === 1) {
                pendingRoots.add(m.target);
              }
            }
          } else if (m.type === 'characterData' && m.target.parentElement) {
            pendingRoots.add(m.target.parentElement);
          }
        }

        if (pendingRoots.size > 0 && !flushTimer) {
          flushTimer = setTimeout(() => {
            const roots = Array.from(pendingRoots);
            pendingRoots.clear();
            flushTimer = null;
            for (let i = 0; i < roots.length; i++) {
              if (document.contains(roots[i])) {
                processSubtree(roots[i]);
              }
            }
          }, 80);
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }

    function handleInput(target) {
      if (!target) return;
      const ed =
        target.nodeType === 1
          ? target.matches('[contenteditable="true"]')
            ? target
            : target.closest('[contenteditable="true"]')
          : target.parentElement && target.parentElement.closest('[contenteditable="true"]');

      if (ed && hasBlockChild(ed)) {
        syncEditors();
      } else if (target.nodeType === 1) {
        processElement(target);
      }
    }

    function clearAll() {
      stopObserver();
      const html = document.documentElement;
      html.removeAttribute('data-ai-rtl-full');
      html.removeAttribute('data-ai-rtl-force-ltr');
      html.removeAttribute('data-ai-rtl-protect-code');
      html.removeAttribute('data-ai-rtl-custom-font');
      html.removeAttribute('data-ai-rtl-font-scale');
      html.style.removeProperty('--ai-rtl-font');
      html.style.removeProperty('--ai-rtl-font-size');

      editorRtl().clearEditableStyles();

      const lineContainers = document.querySelectorAll('[data-ai-rtl-lines]');
      for (let i = 0; i < lineContainers.length; i++) {
        const container = lineContainers[i];
        const savedNodes = origLineChildrenMap.get(container);
        if (savedNodes) {
          container.replaceChildren(...savedNodes.map((n) => n.cloneNode(true)));
          origLineChildrenMap.delete(container);
        }
        container.removeAttribute('data-ai-rtl-lines');
        if (container.hasAttribute('data-ai-rtl-orig-dir')) {
          container.setAttribute('dir', container.getAttribute('data-ai-rtl-orig-dir'));
          container.removeAttribute('data-ai-rtl-orig-dir');
        }
      }

      const marked = document.querySelectorAll('[data-ai-rtl]');
      for (let i = 0; i < marked.length; i++) {
        marked[i].removeAttribute('data-ai-rtl');
        marked[i].removeAttribute('data-ai-rtl-add-border');
        if (marked[i].hasAttribute('data-ai-rtl-orig-dir')) {
          marked[i].setAttribute('dir', marked[i].getAttribute('data-ai-rtl-orig-dir'));
          marked[i].removeAttribute('data-ai-rtl-orig-dir');
        }
      }
    }

    function start(options) {
      const site = options && options.site;
      const extraBlocks = site && site.selectors && site.selectors.extraBlocks;
      const extraProtected = site && site.selectors && site.selectors.codeBlocks;
      const extraEditable = site && site.selectors && site.selectors.inputs;

      const extraEditables = (extraEditable || []).filter(
        (s) => s !== 'textarea' && s !== 'input' && !s.startsWith('input[')
      );

      activeOptions = {
        mode: (options && options.mode) || 'smart',
        reverseArrows: Boolean(options && options.reverseArrows),
        useCustomFont: Boolean(options && options.useCustomFont),
        blockSelector:
          extraBlocks && extraBlocks.length
            ? `${BASE_BLOCK_SELECTOR}, ${extraBlocks.join(', ')}`
            : BASE_BLOCK_SELECTOR,
        protectedSelector:
          extraProtected && extraProtected.length
            ? `${BASE_PROTECTED_SELECTOR}, ${extraProtected.join(', ')}`
            : BASE_PROTECTED_SELECTOR,
        editableSelector:
          extraEditables.length
            ? Array.from(new Set(['[contenteditable="true"]', ...extraEditables])).join(', ')
            : '[contenteditable="true"]'
      };

      if (document.body) {
        processSubtree(document.body);
        startObserver();
      }
    }

    return {
      start,
      clearAll,
      handleInput,
      isInsideProtectedBlock
    };
  }

  const ns = (root.AIRTL = root.AIRTL || {});
  ns.domRtl = {
    createEngine,
    BASE_BLOCK_SELECTOR,
    BASE_PROTECTED_SELECTOR,
    BLOCK_TAGS
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
