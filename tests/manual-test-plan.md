# Manual Test Plan — SafeExtensions

## Scope
- Validate scanning, access facts, and actions using the provided safe/risky test extensions.
- Verify UI stats, details view, and action buttons.
- Capture defects and follow-up items.

## Environments
- Browser: Chrome 114+ (required for `management` permission)
- Profile: fresh profile recommended; enable developer mode to load unpacked extensions.

## Test Artifacts
- Safe extension: tests/test-extensions/safe-extension/manifest.json
- Risky extension: tests/test-extensions/risky-extension/manifest.json

## Test Cases
| ID | Area | Steps | Expected | Status |
| --- | --- | --- | --- | --- |
| TC-01 | Install safe extension | Load unpacked safe extension | Installs without errors | Not run (Chrome not available here) |
| TC-02 | Install risky extension | Load unpacked risky extension | Installs; warns about broad permissions | Not run |
| TC-03 | Initial scan | Open popup → Scan | Risky test extension shows "Can read and change data on all sites"; safe one shows "No special access" | Not run |
| TC-04 | Stats counters | Check All, On, Off and All sites, then click each one | Counts match the installed extensions and don't change with the filter | Not run |
| TC-05 | Disable risky | Switch risky off, then on again | Changes at once with no confirmation; the row and the On and Off counts update | Not run |
| TC-06 | Uninstall risky | Click Uninstall on risky | Extension removed after Chrome confirmation | Not run |
| TC-07 | View details | Click View details on each | Details modal opens with permissions/risks | Not run (modal missing in HTML) |
| TC-08 | Export report | Click Export report | CSV download (feature missing) | Not run (not implemented) |
| TC-09 | Turn all off | Note what is on, click Turn all off, restart Chrome, click Restore | The same extensions are on as before | Not run |
| TC-10 | Escape key | Open View Details or Disclaimer in the real popup, press Escape | Only the window closes; the popup stays open | Not run |
| TC-11 | Desktop notifications | Open the bell, tick "A desktop notification" and block it, then tick it again and allow it | Blocked: the box is off. Allowed: the box is on, also after reopening the popup | Not run |
| TC-12 | Mute | Mute an extension in its row, reopen the popup | The button says "Unmute alerts" | Not run |

## Edge Cases
- Zero extensions installed: list shows friendly empty state.
- Permission denied/system extensions: shows user-friendly error.
- IndexedDB corruption: recovers by recreating DB.

## Known Bugs / Gaps (pre-test)
- listeners.js uses non-existent management events; rescan triggers may be unreliable.
- popup.js expects a details modal element that is not present in popup.html.
- Export report button not implemented (alerts only).
- Data files empty (tracker-domains.json, risk-patterns.json, safe-developers.json) → limited risk detection.
- Inline onclick handlers in cards (XSS risk if data not sanitized).

## Execution Notes
- Tests not executed in this environment (Chrome not available). Run manually in Chrome with developer mode enabled.
- After execution, update the Status column and log any new defects below.

## Defect Log
- TBD — populate after running tests in Chrome.
