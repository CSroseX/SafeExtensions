# Changelog

## [Unreleased]

## [2.0.0] - 2026-12-29
The first Chrome Web Store release since 1.1.0. It includes everything from 1.2.0 to 1.3.2 below.

### Changed
- The full name is now "SafeExtensions: Extension Manager & Permission Checker", with a new short description

## [1.3.2] - 2026-12-29
### Changed
- New README with images, install steps and what SafeExtensions can't tell you

## [1.3.1] - 2026-12-29
### Changed
- New first-run tour in five steps: the list, opening an extension, what it can do, groups and the bell. You click the extension yourself, and each step shows its number

## [1.3.0] - 2026-12-28
### Added
- The logo and name at the top open the SafeExtensions website
- A banner above the list while there are unread alerts
- Extensions without an icon show their first letter

### Changed
- New look for the popup and its windows
- Sorted by access, the list has a title for the extensions that can access all sites, instead of a label on each row
- The details window shows the version under the name, and permissions side by side

## [1.2.3] - 2026-12-28
### Changed
- While a window or the first-run tour is open, the keyboard stays inside it. Closing it returns to where you were
- Escape also ends the first-run tour
- Messages have darker colors, so they are easier to read
- The daily job for the list of reported extensions tries again when a download fails

### Fixed
- The popup could stay empty after updating from 1.1.0, if Chrome kept the old version running. It now restarts itself once
- Screen readers name the close buttons of the details and disclaimer windows

## [1.2.2] - 2026-12-28
### Added
- An alert when security researchers reported one of your extensions as malware or spyware, with a link to the report
- Reported extensions show first in the list, with a "Reported" label
- The list of reported extensions is downloaded once a day and compared on your device. Nothing about your extensions is sent

## [1.2.1] - 2026-12-28
### Added
- Groups switch several extensions on or off together. Each one can have its own emoji, and a button above the list that shows only its extensions
- A search box finds extensions by name, together with the filters and sort
- "Turn all off" switches off every other extension, and "Restore" switches the same ones back on, even after a browser restart
- A bell shows an alert when an update gives an extension more access, or when its homepage moves to another site
- Each extension has a history of what changed and when
- Alerts can also show as a number on the toolbar icon (on by default) or a desktop notification (off by default)
- Alerts can be muted for each extension
- Changes made while Chrome was closed are found at the next start

### Changed
- The popup shows the saved list straight away, then scans and refreshes it

### Fixed
- An alert count could come back for a moment just after the alerts were read
- If the first scan fails, the popup says so instead of "No extensions installed"
- Escape closes the details and disclaimer windows
- The background worker no longer logs an error when the popup is closed
- Saved results are kept if storage fills up
- The privacy policy uses the right product name
- Removed "Automatic daily rescans" from the 1.0.0 notes, because it never existed

## [1.2.0] - 2026-12-27
### Changed
- Replaced the 0-10 score and grades with plain facts, such as "Can read and change data on all sites"
- The popup shows a compact list that opens each extension on click, with buttons to filter by on, off or access to all sites
- Switching an extension on or off is immediate, with no confirmation
- The CSV report lists facts instead of scores

### Fixed
- Site access through content scripts is now found
- Permissions such as `debugger`, `proxy`, `nativeMessaging`, `cookies` and `management` are now always shown
- Access to `facebook.com` or `linkedin.com` is no longer reported as a tracker
- Sites are matched by their whole domain, so `myfacebook.com` no longer counts as Facebook
- Extensions updated from Microsoft's Edge store are no longer flagged
- The counts at the top of the popup no longer change with the filter
- The confirmation for switching an extension off could block the whole popup
- The popup fits Chrome's 600px height limit, with one scroll area
- SafeExtensions can no longer switch itself off
- Each switch has its own screen reader label
- The CSV report handles names with quotes, or that a spreadsheet would run as a formula

### Removed
- The "recently installed" and CSP checks, which could never run because Chrome doesn't share that data
- The unused `risk-patterns.json` and `safe-developers.json`

### Added
- A one-time message explaining why Chrome shows "disabled by another extension"
- Unit tests for the access rules, using data recorded from Chromium

## [1.1.0] - 2026-03-09
### Security (Critical Fixes)
- **Fixed DOM XSS vulnerability**: Replaced all `innerHTML` rendering with safe `createElement` + `textContent` APIs across popup components and modal
- **Removed production debug logging**: Eliminated all `console.log` and `console.debug` from runtime code paths
- **Added external link hardening**: Implemented `rel="noopener noreferrer"` on all `target="_blank"` links to prevent reverse-tabnabbing

### Fixed
- Fixed manifest icon dimension mismatch (regenerated 16x16, 48x48, 128x128 pixel-perfect assets)
- Removed unused high-privilege permissions: `alarms` and `notifications` from manifest
- Improved async error handling: Added `chrome.runtime.lastError` checks and user-facing error toasts
- Implemented IndexedDB quota recovery: Clear stale scans and retry on quota exceeded
- Removed dead code: Deleted unused `background/listeners.js` module

### Improved
- Consolidated grade mapping to single source of truth in `libs/utils.js` (letter grades: A+/A/B/C/F)
- Enhanced documentation accuracy: Updated README with manifest permissions, onboarding tour, and disclaimer modal features
- Removed personal email exposure from public-facing docs (README, Privacy Policy, Code of Conduct, issue templates)
- Updated PROJECT_DETAILS.md to reflect latest architecture and features

### Added
- Added `homepage_url` to manifest for Chrome Web Store metadata completeness
- Populated data files with starter datasets:
  - `risk-patterns.json`: Suspicious URLs, keywords, and dangerous permissions
  - `safe-developers.json`: Trusted developers and verified publishers (for future use)

### Documentation
- Updated README with complete feature list and manifest permissions disclosure
- Fixed branding inconsistency (SafeExtension → SafeExtensions)
- Aligned Privacy Policy with actual manifest permissions
- Created comprehensive version management release guide

---

## [1.0.0] - 2025-01-XX
### Added
- Initial release
- Extension scanning and risk analysis
- Privacy scoring (0-10 scale)
- One-click disable/uninstall
- Export reports (CSV)

### Security
- 100% local processing
- Zero data collection
- Open-source code
