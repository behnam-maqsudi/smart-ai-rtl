(function (root) {
  'use strict';

  // Exclude Arabic-Indic (\u0660-\u0669) and Persian (\u06F0-\u06F9) digits from strong RTL letters
  // so numbered English lines like "۲) Hello" stay LTR, while pure Persian-digit lines like "۸)" align RTL.
  const RTL_CHAR_RE = /[\u0600-\u065F\u066A-\u06EF\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0590-\u05FF]/;
  const RTL_DIGIT_RE = /[\u0660-\u0669\u06F0-\u06F9]/;
  const LATIN_CHAR_RE = /[A-Za-z]/;
  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'CANVAS',
    'VIDEO', 'AUDIO', 'CODE', 'PRE', 'KBD', 'SAMP', 'BUTTON'
  ]);
  const DETECT_SCAN_LIMIT = 512;

  const ARROW_MAP = {
    '→': '←',
    '←': '→',
    '➔': '⬅',
    '⬅': '➔',
    '⇒': '⇐',
    '⇐': '⇒',
    '⟶': '⟵',
    '⟵': '⟶',
    '↳': '↲',
    '↲': '↳'
  };
  const ARROW_RE = /[→←➔⬅⇒⇐⟶⟵↳↲]/g;
  const swappedTextNodes = new WeakMap();
  const originalArrowTextMap = new WeakMap();
  const flippedArrowNodes = new Set();

  function isRtlCode(code) {
    if ((code >= 0x0660 && code <= 0x0669) || (code >= 0x06f0 && code <= 0x06f9)) {
      return false;
    }
    return (
      (code >= 0x0600 && code <= 0x06ff) ||
      (code >= 0x0750 && code <= 0x077f) ||
      (code >= 0x08a0 && code <= 0x08ff) ||
      (code >= 0xfb50 && code <= 0xfdff) ||
      (code >= 0xfe70 && code <= 0xfeff) ||
      (code >= 0x0590 && code <= 0x05ff)
    );
  }

  /**
   * Detect direction for a text snippet:
   * - 'rtl' if RTL characters appear and either come first or make up >= 45% of strong directional characters
   * - 'ltr' if Latin letters exist and RTL does not qualify
   * - null if empty or neutral (numbers/punctuation only)
   */
  function detectDirection(text) {
    if (!text) return null;
    const rawTrimmed = text.trim();
    if (!rawTrimmed) return null;

    // Strip markup-like <tag ...> tokens only when '<' is present (capped to avoid regex backtracking)
    const sample =
      rawTrimmed.indexOf('<') !== -1
        ? rawTrimmed.slice(0, 2048).replace(/<[^>]+>/g, ' ').trim() || rawTrimmed
        : rawTrimmed;

    const scanLen = sample.length < DETECT_SCAN_LIMIT ? sample.length : DETECT_SCAN_LIMIT;
    let firstRtl = -1;
    let firstLatin = -1;
    let rtlCount = 0;
    let latinCount = 0;
    let rtlWords = 0;
    let inRtlWord = false;

    for (let i = 0; i < scanLen; i++) {
      const code = sample.charCodeAt(i);
      if (isRtlCode(code)) {
        if (firstRtl === -1) firstRtl = i;
        rtlCount++;
        if (!inRtlWord) {
          inRtlWord = true;
          rtlWords++;
        }
      } else {
        if (code <= 32) inRtlWord = false;
        if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
          if (firstLatin === -1) firstLatin = i;
          latinCount++;
        }
      }
    }

    if (firstRtl === -1 && firstLatin === -1 && rawTrimmed.length > scanLen) {
      const rest = sample.length > scanLen && rawTrimmed.length <= 2048 ? sample : rawTrimmed;
      if (RTL_CHAR_RE.test(rest)) return 'rtl';
      if (LATIN_CHAR_RE.test(rest)) return 'ltr';
      return RTL_DIGIT_RE.test(rest) ? 'rtl' : null;
    }

    if (firstRtl === -1) {
      if (firstLatin !== -1) return 'ltr';
      return RTL_DIGIT_RE.test(sample) ? 'rtl' : null;
    }
    if (firstLatin === -1 || firstRtl < firstLatin) return 'rtl';

    const rtlRatio = rtlCount / (rtlCount + latinCount);
    return rtlRatio >= 0.45 || (rtlWords >= 2 && rtlRatio >= 0.25) ? 'rtl' : 'ltr';
  }

  function hasRtlChar(text) {
    return Boolean(text && RTL_CHAR_RE.test(text));
  }

  function isSkippedInlineEl(el) {
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (
      el.classList &&
      (el.classList.contains('katex') ||
        el.classList.contains('MathJax') ||
        el.classList.contains('math-inline') ||
        el.classList.contains('math-block'))
    ) {
      return true;
    }
    if (
      el.hasAttribute &&
      (el.hasAttribute('data-code-block') ||
        el.hasAttribute('data-math') ||
        el.getAttribute('data-d-component') === 'math')
    ) {
      return true;
    }
    return false;
  }

  function getDirectTextWithoutCode(el) {
    let text = '';
    for (let i = 0; i < el.childNodes.length; i++) {
      const child = el.childNodes[i];
      if (child.nodeType === 3) {
        text += child.nodeValue;
      } else if (child.nodeType === 1 && !isSkippedInlineEl(child)) {
        text += child.childNodes.length > 0 ? ' ' + getDirectTextWithoutCode(child) : '';
      }
    }
    return text;
  }

  function reverseArrowsInElement(el, isProtectedFn) {
    if (!el) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || node.nodeValue.search(ARROW_RE) === -1) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent || SKIP_TAGS.has(parent.tagName) || (isProtectedFn && isProtectedFn(parent))) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let node;
    while ((node = walker.nextNode())) {
      if (swappedTextNodes.get(node) === node.nodeValue) continue;
      const original = node.nodeValue;
      const updated = original.replace(ARROW_RE, (m) => ARROW_MAP[m] || m);
      if (updated !== original) {
        originalArrowTextMap.set(node, original);
        swappedTextNodes.set(node, updated);
        flippedArrowNodes.add(node);
        node.nodeValue = updated;
      }
    }
  }

  function restoreArrowsInElement(el) {
    if (flippedArrowNodes.size === 0) return;
    for (const node of Array.from(flippedArrowNodes)) {
      if (!node.isConnected) {
        flippedArrowNodes.delete(node);
        continue;
      }
      if (el && !el.contains(node)) continue;
      if (swappedTextNodes.get(node) === node.nodeValue && originalArrowTextMap.has(node)) {
        node.nodeValue = originalArrowTextMap.get(node);
      }
      originalArrowTextMap.delete(node);
      swappedTextNodes.delete(node);
      flippedArrowNodes.delete(node);
    }
  }

  const ns = (root.AIRTL = root.AIRTL || {});
  ns.detector = {
    RTL_CHAR_RE,
    SKIP_TAGS,
    detectDirection,
    hasRtlChar,
    getDirectTextWithoutCode,
    reverseArrowsInElement,
    restoreArrowsInElement
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
