# SafeExtensions
[![JavaScript ES2021](https://img.shields.io/badge/JavaScript-ES2021-F7DF1E.svg?logo=javascript&logoColor=000)](https://developer.mozilla.org/docs/Web/JavaScript)
[![Chrome Extension MV3](https://img.shields.io/badge/Chrome%20Extension-MV3-4285F4.svg?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Privacy Local Only](https://img.shields.io/badge/Privacy-Local%20Only-0F766E.svg)](docs/PRIVACY_POLICY.md)
[![Security Risk Scanner](https://img.shields.io/badge/Security-Risk%20Scanner-111827.svg)](docs/RISK_ANALYZER_DOCUMENTATION.md)
[![IndexedDB Storage](https://img.shields.io/badge/IndexedDB-Storage-4B5563.svg)](https://developer.mozilla.org/docs/Web/API/IndexedDB_API)
[![HTML/CSS](https://img.shields.io/badge/HTML-CSS-E34F26.svg?logo=html5&logoColor=white)](https://developer.mozilla.org/docs/Web/HTML)


SafeExtensions shows what your installed Chrome extensions can do, in plain language. All analysis stays on-device with transparent, deterministic logic.

## Quick Start
1. Load unpacked: open chrome://extensions, enable Developer mode, choose this folder.
2. Click the toolbar icon to run a scan and see what each extension can do.
3. Disable or uninstall extensions directly from the popup.

## Feature Overview
| Feature | Description | Status |
| --- | --- | --- |
| Local scanning | Analyzes installed extensions without sending data out | ✅ |
| Plain facts | Says what each extension can do, such as "Can read and change data on all sites" | ✅ |
| Full site access | Includes access through content scripts, which Chrome's extension list leaves out | ✅ |
| Tracker checks | Shows access to known tracking and analytics domains | ✅ |
| Actions | Disable or uninstall from the popup | ✅ |
| Turn all off | Switch off every other extension, then restore the same ones | ✅ |
| Change alerts | Tells you when an update gives an extension more access, and keeps a history | ✅ |
| CSV export | Download scan summaries | ✅ |
| IndexedDB storage | Persists scan results locally | ✅ |
| Onboarding tour | Guided first-run walkthrough in popup | ✅ |
| Safety disclaimer | Built-in disclaimer modal on what the facts mean | ✅ |

## Manifest Permissions
- `management`: read installed extension metadata for local analysis
- `storage`: save scan results, change history and settings locally
- `notifications` (optional): show desktop notifications, only if you switch them on

## Future Work
- More fingerprinting and network heuristics
- Automated tests for the UI
- Store listing assets and release automation
- Optional TypeScript and linting/formatting configs

## What makes SafeExtensions safer than others?
- No telemetry: nothing is tracked or sent anywhere
- One download a day: a public list of reported extensions, compared on your device. Everything else works offline
- 100% local analysis & storage: all data stays on your device

## Contributing
Want to contribute? see [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) for guidelines focused on privacy-first, readable, auditable changes.

---
This project is licensed under the Mozilla Public License 2.0 (MPL-2.0). See [LICENSE](LICENSE).

Support: Open an issue at https://github.com/CSroseX/SafeExtensions/issues
