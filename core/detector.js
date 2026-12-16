(function (root) {
  'use strict';

  const RTL_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0590-\u05FF]/;
  const LATIN_CHAR_RE = /[A-Za-z]/;
  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'CANVAS',
    'VIDEO', 'AUDIO', 'CODE', 'PRE', 'KBD', 'SAMP', 'BUTTON'
  ]);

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

  /**
   * Detect direction for a text snippet:
   * - 'rtl' if any Persian/Arabic/Hebrew character appears anywhere
   * - 'ltr' if Latin letters exist without RTL characters
   * - null if empty or neutral (numbers/punctuation only)
   */
  function detectDirection(text) {
    if (!text) return null;
    const trimmed = text.trim();
    if (!trimmed) return null;
    if (RTL_CHAR_RE.test(trimmed)) return 'rtl';
    if (LATIN_CHAR_RE.test(trimmed)) return 'ltr';
    return null;
  }

  function hasRtlChar(text) {
    return Boolean(text && RTL_CHAR_RE.test(text));
  }

  function getDirectTextWithoutCode(el) {
    let text = '';
    for (let i = 0; i < el.childNodes.length; i++) {
      const child = el.childNodes[i];
      if (child.nodeType === 3) {
        text += child.nodeValue;
      } else if (child.nodeType === 1 && !SKIP_TAGS.has(child.tagName)) {
        text += ' ' + (child.textContent || '');
      }
    }
    return text;
  }

  function reverseArrowsInElement(el, isProtectedFn) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !ARROW_RE.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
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
      const updated = node.nodeValue.replace(ARROW_RE, (m) => ARROW_MAP[m] || m);
      swappedTextNodes.set(node, updated);
      if (updated !== node.nodeValue) {
        node.nodeValue = updated;
      }
    }
  }

  const ns = (root.AIRTL = root.AIRTL || {});
  ns.detector = {
    RTL_CHAR_RE,
    SKIP_TAGS,
    detectDirection,
    hasRtlChar,
    getDirectTextWithoutCode,
    reverseArrowsInElement
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
