# Privacy Policy — RightFlow

**Last updated:** December 18, 2026

RightFlow is a privacy-first browser extension that formats bidirectional (RTL/LTR) text locally in your browser.

## 1. Local Processing (Zero Automatic Telemetry)
- All text detection, direction alignment, and font styling happen **100% locally** inside your browser.
- RightFlow does **not** collect browsing history, page contents, keystrokes, analytics, or telemetry in the background.
- Your extension settings (`enabled`, `algorithm`, `fontFamily`, `siteStates`, `customSites`) are stored locally on your device via `browser.storage.local` / `chrome.storage.local`.

## 2. Optional User-Initiated Bug Reports
Data leaves your device **only** when you open **Report Issue** and explicitly click **Send Report** (or **Or open on GitHub**):
- **Technical details (required for report):** extension version, selected algorithm, font setting, and browser User-Agent.
- **Site domain (optional, opt-out):** only the active tab's hostname (e.g. `example.com`), never the full URL or query parameters.
- **Issue description & optional contact:** whatever text and optional email/Telegram handle you choose to type.
- **Tab screenshot (optional, opt-in):** off by default; captured and previewed locally only when you enable/capture it, so you can inspect and remove it before sending.

## 3. How Reports Are Transmitted & Retained
- Reports are sent over HTTPS to a dedicated Cloudflare Worker endpoint (`rightflow-report.benam-maqsudi.workers.dev`) and delivered solely to the maintainer's private bug-triage group on Telegram.
- Report data is used **strictly** to diagnose and fix bugs or reply to you if you provided contact info.
- We **never** sell, rent, share with third-party advertisers, or use any data for tracking or profiling.
- Submitted bug reports (including any attached screenshots) are deleted after the issue is resolved or within **90 days** at most.

## 4. Contact
To request deletion of a report or ask privacy questions, please open an issue at:
https://github.com/behnam-maqsudi/smart-ai-rtl/issues
