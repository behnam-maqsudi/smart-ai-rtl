# Privacy Policy — RightFlow

**Last updated:** December 19, 2026

RightFlow formats bidirectional (RTL/LTR) text locally inside your browser and never tracks your browsing.

## 1. Local Processing (Zero Automatic Telemetry)
- All text detection, direction alignment, and font styling run **100% locally** inside your browser.
- RightFlow never reads, transmits, or collects browsing history, page contents, keystrokes, analytics, or telemetry in the background.
- Your extension settings (`enabled`, `algorithm`, `fontFamily`, `siteStates`, `customSites`, `theme`, `palette`, `language`) are stored locally on your device via `browser.storage.local` / `chrome.storage.local`.

## 2. Optional User-Initiated Bug Reports
Data leaves your device **only** when you open **Report Issue** and explicitly click **Send Report** (or **GitHub**):
- **Technical details:** extension version, selected algorithm, font setting, and browser User-Agent (`technicalAndInteraction`).
- **Site domain:** the hostname of the active tab (e.g. `example.com`) is included in every report so the issue can be reproduced — never the full URL, path, or query parameters. You can review the exact text under "Inspect exact text" before sending. In Firefox, you are prompted to allow `browsingActivity` before anything is sent.
- **Issue description & optional contact:** any note you type, plus an optional email address or Telegram handle (`personallyIdentifyingInfo`) if you choose to leave one for a reply.
- **Tab screenshot (optional, opt-in):** off by default; captured and previewed locally (`websiteContent`) with built-in blackout redaction so you can obscure sensitive areas or remove the image before sending.
- **GitHub option:** clicking **GitHub** opens a pre-filled public issue form on GitHub in a new tab containing the hostname, technical details, and your note (never any screenshot). Nothing is posted until you submit it on GitHub, and submitted issues are public.

## 3. Service Providers, Retention & Limited Use
- Reports submitted via **Send Report** pass over HTTPS through Cloudflare Workers (`rightflow-report.benam-maqsudi.workers.dev`, which processes your IP address to deliver the request and enforce rate limits) and are stored in the maintainer's private bug-triage group on Telegram.
- Report data is used **strictly** to deliver, diagnose, and fix reported bugs or reply to you if you provided contact info.
- We **never** sell, rent, use for advertising/profiling, or share data with third parties except the infrastructure providers named above solely to deliver and triage your report.
- Use of information received from Google Chrome APIs adheres to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/limited-use), including the Limited Use requirements.
- Submitted bug reports (including any attached screenshots) are deleted from the private triage group after the issue is resolved or within **90 days** at most.

## 4. Contact
To request deletion of a report or ask privacy questions, please open an issue at:
https://github.com/behnam-maqsudi/smart-ai-rtl/issues
