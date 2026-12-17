# RightFlow

Smart automatic Right-to-Left (RTL) layout and typography browser extension for **Persian, Arabic, and RTL** languages across AI assistants and modern web apps — built for **Firefox** and **Chromium (Chrome / Edge)** with Manifest V3.

---

## Features

- **Smart Mixed-Sentence Detection (`core/detector.js`):** Automatically aligns paragraphs, headings, lists, blockquotes, tables, and chat bubbles containing any RTL characters (`rtl`), while keeping purely Latin paragraphs (`ltr`) and neutral numbers untouched.
- **Multi-Line User Bubble Splitting (`core/dom-rtl.js`):** Splits multi-line `.whitespace-pre-wrap` messages that mix English and RTL lines (preserving inline `<code>`, `<a>`, `<strong>`, `<br>`), so English lines stay left-aligned and RTL lines align right cleanly.
- **Code & Math Protection:** Keeps fenced code blocks (`pre`, `code`, `[data-code-block="true"]`, `code-block`), inline `<code>`, and math formulas (`.katex`, `.MathJax`) strictly LTR.
- **Zero-Flicker Rich Editor RTL (`core/editor-rtl.js`):** Handles ProseMirror (ChatGPT, Claude) and Quill (Gemini) editors via `adoptedStyleSheets` without mutating child DOM attributes or moving the caret. Empty lines after `Enter` and English lines stay LTR until RTL text is typed.
- **Bundled Vazirmatn Font (`core/font-loader.js`):** Loads bundled `Vazirmatn` `.woff2` weights via `FontFace` (`ArrayBuffer`) so strict `font-src` CSP policies never block Persian/Arabic typography.
- **1-Click Dynamic Site Addition + `Alt+Shift+R`:** Add any new website from the popup in one click (with automatic RTL content detection hint) or via right-click context menu / `Alt+Shift+R`.
- **Trilingual UI & Onboarding:** Full Persian (`fa`), Arabic (`ar`), and English (`en`) support in both the popup and interactive welcome sandbox (`welcome/welcome.html`).
- **Privacy-First:** Zero telemetry, zero external network requests (`data_collection_permissions: ["none"]`).

---

## Supported Platforms (22 Built-in + Custom Sites)

- **AI Assistants:** ChatGPT, Claude, Gemini, DeepSeek, Perplexity, Grok, Qwen Chat, Kimi Chat, Duck.ai, Z.ai, Microsoft Copilot, Poe, HuggingChat, Le Chat (Mistral), Google AI Studio, NotebookLM
- **Productivity & Dev:** Notion, GitHub
- **Messaging & Social:** Telegram Web, WhatsApp Web, X (Twitter), Reddit
- **Any Website:** One-click "Add to Smart RTL List" or optional "Auto-RTL anywhere on the web" toggle.

---

## Build & Local Development

### Run Build for Firefox & Chromium/Edge
```bash
node scripts/build.mjs
```
Outputs clean, store-ready builds in `dist/`:
- `dist/rightflow-firefox-v1.2.0.zip` (Firefox AMO)
- `dist/rightflow-chromium-v1.2.0.zip` (Chrome Web Store / Microsoft Edge Add-ons)

### Load Locally in Firefox
1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on...** and select `manifest.json` (or `dist/firefox/manifest.json`)

Or run with auto-reload using `web-ext`:
```bash
web-ext run --source-dir .
```

### Load Locally in Chrome / Edge
1. Open `chrome://extensions` (or `edge://extensions`)
2. Enable **Developer mode**
3. Click **Load unpacked** and select the project root (or `dist/chromium`)

---

## License

MIT — see [LICENSE](LICENSE).
