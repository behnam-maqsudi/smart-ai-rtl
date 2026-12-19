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
    'pre, code, [data-code-block="true"], .katex, .MathJax, .math-inline, .math-block, [data-math], [data-d-component="math"], .cm-editor, .monaco-editor, svg';
  const PLAINTEXT_LANG_RE = /\blanguage-(?:plaintext|text|txt|plain)\b/i;
  const CODE_LANG_RE = /\blanguage-([a-z0-9_+-]+)\b/i;
  const PLAINTEXT_LABEL_RE = /^(?:plain\s*text|plaintext|text|txt)$/i;

  function createEngine() {
    let observer = null;
    let pendingRoots = new Set();
    let pendingEditors = new Set();
    let flushTimer = null;
    let isInternalMutating = false;
    const baseFontSizes = new WeakMap();
    let activeOptions = {
      mode: 'smart',
      reverseArrows: true,
      protectCodeBlocks: true,
      useCustomFont: false,
      useFontScale: false,
      fontScale: 1,
      blockSelector: BASE_BLOCK_SELECTOR,
      protectedSelector: BASE_PROTECTED_SELECTOR,
      editableSelector: '[contenteditable="true"]'
    };

    const detector = () => root.AIRTL.detector;
    const editorRtl = () => root.AIRTL.editorRtl;

    function hasScaleableBlockChild(el) {
      for (let i = 0; i < el.children.length; i++) {
        const child = el.children[i];
        if (BLOCK_TAGS.has(child.tagName)) return true;
        if (child.classList && child.classList.contains('whitespace-pre-wrap')) return true;
      }
      return false;
    }

    function applyFontScale(el) {
      if (!activeOptions.useFontScale || activeOptions.fontScale === 1) return;
      if (!el || el.nodeType !== 1) return;
      if (el.closest && el.closest('nav, aside, button, [contenteditable="true"]')) return;
      if (el.parentElement && el.parentElement.closest && el.parentElement.closest('[data-ai-rtl-scaled="true"]')) {
        return;
      }
      if (isInsideProtectedBlock(el)) return;
      if (hasScaleableBlockChild(el)) return;

      const nestedScaled = el.querySelectorAll('[data-ai-rtl-scaled="true"]');
      for (let i = 0; i < nestedScaled.length; i++) {
        removeFontScale(nestedScaled[i]);
      }

      let base = baseFontSizes.get(el);
      if (!base) {
        const computed = parseFloat(getComputedStyle(el).fontSize);
        if (!Number.isFinite(computed) || computed <= 0) return;
        base = computed;
        baseFontSizes.set(el, base);
      }
      const targetPx = Math.round(base * activeOptions.fontScale * 100) / 100;
      el.style.setProperty('--ai-rtl-item-fs', `${targetPx}px`);
      if (el.getAttribute('data-ai-rtl-scaled') !== 'true') {
        el.setAttribute('data-ai-rtl-scaled', 'true');
      }
    }

    function removeFontScale(el) {
      if (!el || el.nodeType !== 1) return;
      if (el.hasAttribute('data-ai-rtl-scaled')) {
        el.removeAttribute('data-ai-rtl-scaled');
      }
      el.style.removeProperty('--ai-rtl-item-fs');
    }

    function isInsideProtectedBlock(el) {
      if (!el || !el.closest) return false;
      return Boolean(el.closest(activeOptions.protectedSelector));
    }

    function hasBlockChild(el) {
      if (
        el.tagName === 'LI' ||
        el.tagName === 'BLOCKQUOTE' ||
        el.tagName === 'TD' ||
        el.tagName === 'TH'
      ) {
        return false;
      }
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
      if (el.children.length === 0) return false;
      if (
        el.querySelector &&
        el.querySelector('p, div, h1, h2, h3, h4, h5, h6, ul, ol, li, blockquote, pre, table')
      ) {
        return false;
      }
      if (!el.textContent || el.textContent.trim().length === 0) return false;
      if (isBlockLikeDisplay(el) && !hasBlockLikeChild(el)) {
        return true;
      }
      return false;
    }

    function hasNonPlaintextCodeHeader(pre) {
      const checkRoot = pre.parentElement && !pre.parentElement.matches('main, article, section, body')
        ? pre.parentElement
        : pre;
      const candidates = checkRoot.querySelectorAll('div, span');
      for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        if (el === pre || pre.contains(el) && el.querySelector('code, pre')) continue;
        if (el.closest && el.closest('code')) continue;
        if (el.children.length > 0) continue;
        const label = (el.textContent || '').trim();
        if (!label || label.length > 24) continue;
        if (/^(?:copy|copied|wrap|run|edit)$/i.test(label)) continue;
        if (PLAINTEXT_LABEL_RE.test(label)) return false;
        if (/^[a-z0-9_+#.-]+$/i.test(label)) return true;
      }
      return false;
    }

    function processPreBlock(pre) {
      if (!pre || pre.nodeType !== 1) return;
      if (!activeOptions.protectCodeBlocks) {
        pre.removeAttribute('data-ai-rtl-plaintext');
        return;
      }
      const det = detector();
      const codeEl = pre.querySelector('code') || pre;
      const cls = `${pre.className || ''} ${codeEl.className || ''}`;
      const langMatch = CODE_LANG_RE.exec(cls);
      const isPlaintextLang = PLAINTEXT_LANG_RE.test(cls);
      const hasHighlightTokens = Boolean(
        codeEl.querySelector(
          '[class*="hljs"], [class*="token"], [class*="syntax-"], [class*="shiki"], [class*="prism"], span[style*="color"]'
        )
      );
      const isPlaintext =
        isPlaintextLang || (!langMatch && !hasHighlightTokens && !hasNonPlaintextCodeHeader(pre));

      if (isPlaintext && det.hasRtlChar(codeEl.textContent || '')) {
        if (pre.getAttribute('data-ai-rtl-plaintext') !== 'true') {
          pre.setAttribute('data-ai-rtl-plaintext', 'true');
        }
      } else if (pre.hasAttribute('data-ai-rtl-plaintext')) {
        pre.removeAttribute('data-ai-rtl-plaintext');
      }
    }

    function splitMixedLinesIfNeeded(el) {
      if (!el) return false;
      if (el.isContentEditable || el.closest('[contenteditable="true"], textarea, input') || isInsideProtectedBlock(el)) {
        return false;
      }
      for (let i = 0; i < el.children.length; i++) {
        if (BLOCK_TAGS.has(el.children[i].tagName)) return false;
      }
      const raw = el.textContent || '';
      if (!raw.includes('\n') && !el.querySelector('br')) return false;

      const det = detector();
      const lines = [''];
      for (let i = 0; i < el.childNodes.length; i++) {
        const child = el.childNodes[i];
        if (child.nodeType === 3) {
          const parts = (child.nodeValue || '').split('\n');
          for (let p = 0; p < parts.length; p++) {
            if (p > 0) lines.push('');
            lines[lines.length - 1] += parts[p];
          }
        } else if (child.nodeType === 1) {
          if (child.tagName === 'BR') {
            lines.push('');
          } else if (!det.SKIP_TAGS.has(child.tagName)) {
            const subParts = (child.textContent || '').split('\n');
            for (let p = 0; p < subParts.length; p++) {
              if (p > 0) lines.push('');
              if (subParts[p]) lines[lines.length - 1] += ' ' + subParts[p];
            }
          }
        }
      }
      let hasRtlLine = false;
      let hasPureLtrLine = false;
      let rtlLinesCount = 0;
      let ltrLinesCount = 0;

      for (let i = 0; i < lines.length; i++) {
        const dir = det.detectDirection(lines[i]);
        if (dir === 'rtl') {
          hasRtlLine = true;
          rtlLinesCount++;
        } else if (dir === 'ltr') {
          hasPureLtrLine = true;
          ltrLinesCount++;
        }
      }

      if (!hasRtlLine || !hasPureLtrLine) {
        if (el.hasAttribute('data-ai-rtl-mixed-lines')) {
          el.removeAttribute('data-ai-rtl-mixed-lines');
        }
        return false;
      }

      const blockFallbackDir =
        det.detectDirection(det.getDirectTextWithoutCode(el)) ||
        (rtlLinesCount >= ltrLinesCount ? 'rtl' : 'ltr');

      if (el.getAttribute('data-ai-rtl-mixed-lines') !== blockFallbackDir) {
        el.setAttribute('data-ai-rtl-mixed-lines', blockFallbackDir);
      }
      if (blockFallbackDir === 'rtl') {
        if (activeOptions.reverseArrows) {
          det.reverseArrowsInElement(el, isInsideProtectedBlock);
        }
        applyFontScale(el);
      } else {
        det.restoreArrowsInElement(el);
        removeFontScale(el);
      }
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

      // In sidebar navigation lists (e.g. Claude/ChatGPT), keep <li> UI row order intact and let inner <a>/<span> handle direction
      if (el.tagName === 'LI' && el.closest && el.closest('nav, aside')) {
        return;
      }

      if (activeOptions.mode === 'auto') {
        if (!el.hasAttribute('dir')) {
          el.setAttribute('dir', 'auto');
          el.setAttribute('data-ai-rtl-added-dir', 'true');
        }
        if (activeOptions.useFontScale && det.hasRtlChar(det.getDirectTextWithoutCode(el))) {
          applyFontScale(el);
        }
        return;
      }

      if (activeOptions.mode === 'full') {
        if (activeOptions.useFontScale && det.hasRtlChar(det.getDirectTextWithoutCode(el))) {
          applyFontScale(el);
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

      let dir = det.detectDirection(text);
      if (el.tagName === 'TEXTAREA') {
        const hasRtl = dir === 'rtl' || det.hasRtlChar(text);
        if (hasRtl) {
          if (el.getAttribute('data-ai-rtl-has-rtl') !== 'true') {
            el.setAttribute('data-ai-rtl-has-rtl', 'true');
          }
        } else if (el.hasAttribute('data-ai-rtl-has-rtl')) {
          el.removeAttribute('data-ai-rtl-has-rtl');
        }
      }
      if (!dir && (el.tagName === 'TD' || el.tagName === 'P')) {
        const cell = el.tagName === 'TD' ? el : el.closest && el.closest('td');
        const row = cell && cell.parentElement;
        const table = cell && cell.closest && cell.closest('table');
        if (cell && row && table && typeof cell.cellIndex === 'number' && cell.cellIndex >= 0) {
          const headerRow = table.querySelector('thead tr') || table.querySelector('tr');
          const headerCell = headerRow && headerRow.children && headerRow.children[cell.cellIndex];
          if (headerCell && headerCell !== cell) {
            dir =
              headerCell.getAttribute('data-ai-rtl') ||
              det.detectDirection(det.getDirectTextWithoutCode(headerCell));
          }
        }
      }
      const inEditable = Boolean(el.isContentEditable || editableAncestor);

      if (dir === 'rtl') {
        if (el.getAttribute('data-ai-rtl') !== 'rtl') {
          el.setAttribute('data-ai-rtl', 'rtl');
        }
        const navAncestor = el.closest && el.closest('nav, aside');
        if (
          navAncestor &&
          navAncestor.getAttribute('dir') !== 'rtl' &&
          document.documentElement.getAttribute('dir') !== 'rtl'
        ) {
          el.setAttribute('data-ai-rtl-keep-align', 'true');
        } else if (el.hasAttribute('data-ai-rtl-keep-align')) {
          el.removeAttribute('data-ai-rtl-keep-align');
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
        applyFontScale(el);
      } else if (dir === 'ltr') {
        if (el.getAttribute('data-ai-rtl') !== 'ltr') {
          el.setAttribute('data-ai-rtl', 'ltr');
        }
        el.removeAttribute('data-ai-rtl-keep-align');
        removeFontScale(el);
        if (el.getAttribute('dir') === 'auto') {
          el.setAttribute('data-ai-rtl-orig-dir', 'auto');
          el.setAttribute('dir', 'ltr');
        }
        if (!inEditable) {
          det.restoreArrowsInElement(el);
        }
      } else {
        if (el.hasAttribute('data-ai-rtl')) {
          el.removeAttribute('data-ai-rtl');
        }
        el.removeAttribute('data-ai-rtl-keep-align');
        removeFontScale(el);
        if (el.hasAttribute('data-ai-rtl-orig-dir')) {
          el.setAttribute('dir', el.getAttribute('data-ai-rtl-orig-dir'));
          el.removeAttribute('data-ai-rtl-orig-dir');
        }
        if (!inEditable) {
          det.restoreArrowsInElement(el);
        }
      }
    }

    function syncEditors(targetEditor, targetNode) {
      editorRtl().updateEditableChildStyles({
        hasBlockChildFn: hasBlockChild,
        useCustomFont: activeOptions.useCustomFont,
        useFontScale: activeOptions.useFontScale,
        editableSelector: activeOptions.editableSelector,
        targetEditor,
        targetNode
      });
    }

    function processSubtree(rootEl) {
      if (!rootEl || rootEl.nodeType !== 1) return;

      if (rootEl.closest) {
        const editableAncestor = rootEl.closest('[contenteditable="true"]');
        if (editableAncestor && editableAncestor !== rootEl && hasBlockChild(editableAncestor)) {
          syncEditors(editableAncestor, rootEl);
          return;
        }
        if (isInsideProtectedBlock(rootEl)) {
          if (rootEl.tagName === 'PRE') {
            processPreBlock(rootEl);
          } else {
            const preA = rootEl.closest('pre');
            if (preA) {
              processPreBlock(preA);
            } else {
              const innerPres = rootEl.querySelectorAll('pre');
              for (let i = 0; i < innerPres.length; i++) {
                processPreBlock(innerPres[i]);
              }
            }
          }
          return;
        }
      }

      if (rootEl.tagName === 'PRE') {
        processPreBlock(rootEl);
        return;
      }

      const pres = rootEl.querySelectorAll('pre');
      for (let i = 0; i < pres.length; i++) {
        processPreBlock(pres[i]);
      }

      if (rootEl.matches) {
        if (rootEl.matches(INPUT_SELECTOR)) {
          if (hasBlockChild(rootEl)) {
            syncEditors(rootEl);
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
      if (sawBlockEditable) {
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
      pendingEditors.clear();
    }

    function deduplicateRoots(roots) {
      const set = new Set(roots);
      return roots.filter((candidate) => {
        if (!candidate || !candidate.isConnected) return false;
        for (let p = candidate.parentElement; p; p = p.parentElement) {
          if (set.has(p)) return false;
        }
        return true;
      });
    }

    function startObserver() {
      stopObserver();
      if (!document.body) return;

      observer = new MutationObserver((mutations) => {
        if (isInternalMutating) return;

        for (let i = 0; i < mutations.length; i++) {
          const m = mutations[i];
          const targetEl =
            m.target && m.target.nodeType === 1 ? m.target : m.target && m.target.parentElement;
          const edAncestor =
            targetEl && targetEl.closest && targetEl.closest('[contenteditable="true"]');
          if (edAncestor && hasBlockChild(edAncestor)) {
            pendingEditors.add(edAncestor);
            continue;
          }

          if (m.type === 'childList') {
            for (let j = 0; j < m.addedNodes.length; j++) {
              const n = m.addedNodes[j];
              if (n.nodeType === 1) {
                if (n.classList && n.classList.contains('ai-rtl-line')) continue;
                if (n.hasAttribute && n.hasAttribute('data-ai-rtl-empty-br')) continue;
                pendingRoots.add(n);
              } else if (n.nodeType === 3 && m.target && m.target.nodeType === 1) {
                pendingRoots.add(m.target);
              }
            }
          } else if (m.type === 'characterData' && m.target.parentElement) {
            pendingRoots.add(m.target.parentElement);
          }
        }

        if ((pendingRoots.size > 0 || pendingEditors.size > 0) && !flushTimer) {
          flushTimer = setTimeout(() => {
            const editors = Array.from(pendingEditors);
            const rawRoots = Array.from(pendingRoots);
            pendingEditors.clear();
            pendingRoots.clear();
            flushTimer = null;

            for (let i = 0; i < editors.length; i++) {
              if (document.contains(editors[i])) {
                syncEditors(editors[i]);
              }
            }

            const roots = deduplicateRoots(rawRoots);
            for (let i = 0; i < roots.length; i++) {
              processSubtree(roots[i]);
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
        syncEditors(ed, target);
      } else if (target.nodeType === 1) {
        processElement(target);
      }
    }

    function clearAll() {
      stopObserver();
      const det = detector();
      if (det && det.restoreArrowsInElement && document.body) {
        det.restoreArrowsInElement(document.body);
      }

      const html = document.documentElement;
      html.removeAttribute('data-ai-rtl-full');
      html.removeAttribute('data-ai-rtl-force-ltr');
      html.removeAttribute('data-ai-rtl-protect-code');
      html.removeAttribute('data-ai-rtl-custom-font');
      html.removeAttribute('data-ai-rtl-font-scale');
      html.style.removeProperty('--ai-rtl-font');
      html.style.removeProperty('--ai-rtl-font-size');

      editorRtl().clearEditableStyles();

      isInternalMutating = true;
      try {
        const lineContainers = document.querySelectorAll('[data-ai-rtl-lines]');
        for (let i = 0; i < lineContainers.length; i++) {
          const container = lineContainers[i];
          const lineSpans = container.querySelectorAll(':scope > .ai-rtl-line');
          if (lineSpans.length > 0) {
            const frag = document.createDocumentFragment();
            for (let j = 0; j < lineSpans.length; j++) {
              const span = lineSpans[j];
              const sep = span.getAttribute('data-ai-rtl-sep');
              if (sep === 'nl') {
                frag.appendChild(document.createTextNode('\n'));
              } else if (sep === 'br') {
                frag.appendChild(document.createElement('br'));
              }
              while (span.firstChild) {
                const child = span.firstChild;
                if (child.nodeType === 1 && child.hasAttribute('data-ai-rtl-empty-br')) {
                  span.removeChild(child);
                } else {
                  frag.appendChild(child);
                }
              }
            }
            container.replaceChildren(frag);
            container.normalize();
          }
          container.removeAttribute('data-ai-rtl-lines');
          if (container.hasAttribute('data-ai-rtl-orig-dir')) {
            container.setAttribute('dir', container.getAttribute('data-ai-rtl-orig-dir'));
            container.removeAttribute('data-ai-rtl-orig-dir');
          }
        }
      } finally {
        if (observer) observer.takeRecords();
        isInternalMutating = false;
      }

      const plaintextPres = document.querySelectorAll('pre[data-ai-rtl-plaintext]');
      for (let i = 0; i < plaintextPres.length; i++) {
        plaintextPres[i].removeAttribute('data-ai-rtl-plaintext');
      }

      const addedDirEls = document.querySelectorAll('[data-ai-rtl-added-dir]');
      for (let i = 0; i < addedDirEls.length; i++) {
        addedDirEls[i].removeAttribute('dir');
        addedDirEls[i].removeAttribute('data-ai-rtl-added-dir');
      }

      const marked = document.querySelectorAll('[data-ai-rtl], [data-ai-rtl-has-rtl], [data-ai-rtl-scaled], [data-ai-rtl-mixed-lines]');
      for (let i = 0; i < marked.length; i++) {
        marked[i].removeAttribute('data-ai-rtl');
        marked[i].removeAttribute('data-ai-rtl-has-rtl');
        marked[i].removeAttribute('data-ai-rtl-add-border');
        marked[i].removeAttribute('data-ai-rtl-keep-align');
        marked[i].removeAttribute('data-ai-rtl-scaled');
        marked[i].removeAttribute('data-ai-rtl-mixed-lines');
        marked[i].style.removeProperty('--ai-rtl-item-fs');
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
        protectCodeBlocks: options && options.protectCodeBlocks !== undefined ? Boolean(options.protectCodeBlocks) : true,
        useCustomFont: Boolean(options && options.useCustomFont),
        useFontScale: Boolean(options && options.useFontScale),
        fontScale: (options && options.fontScale) || 1,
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
