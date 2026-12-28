# Manual Test Plan — SafeExtensions

## Scope
- Validate scanning, access facts, and actions using the provided safe/risky test extensions.
- Verify UI stats, details view, and action buttons.
- Capture defects and follow-up items.

## Environments
- Browser: Chrome 114+ (required for `management` permission)
- Profile: fresh profile recommended; enable developer mode to load unpacked extensions.

## Test Artifacts
Make two folders, each with one `manifest.json`:

- Safe extension: `{"manifest_version": 3, "name": "Safe Test Extension", "version": "1.0"}`
- Risky extension: `{"manifest_version": 3, "name": "Risky Test Extension", "version": "1.0", "permissions": ["cookies", "webRequest", "tabs"], "host_permissions": ["*://*/*"]}`

## Test Cases
| ID | Area | Steps | Expected | Status |
| --- | --- | --- | --- | --- |
| TC-01 | Install safe extension | Load unpacked safe extension | Installs without errors | Simulated 2026-12-28 |
| TC-02 | Install risky extension | Load unpacked risky extension | Installs without errors | Simulated 2026-12-28 |
| TC-03 | Initial scan | Open popup, click Scan, click each row | Risky test extension shows "Can read and change data on all sites"; safe one shows "No special access" | Simulated 2026-12-28 |
| TC-04 | Stats counters | Check All, On, Off and All sites, then click each one | Counts match the installed extensions, or the matches while searching, and don't change with the filter | Simulated 2026-12-28 |
| TC-05 | Disable risky | Switch risky off, then on again | Changes at once with no confirmation; the row and the On and Off counts update | Simulated 2026-12-28 |
| TC-06 | Uninstall risky | Click Uninstall on risky | Extension removed after Chrome confirmation | Passed in Chrome 2026-12-28 |
| TC-07 | View details | Open each row and click View Details | Details window opens with facts, version and permissions | Simulated 2026-12-28 |
| TC-08 | Export report | Click Export report | A CSV file with one row per extension downloads | Simulated 2026-12-28 |
| TC-09 | Turn all off | Note what is on, click Turn all off, restart Chrome, click Restore | The same extensions are on as before | Simulated 2026-12-28 |
| TC-10 | Escape key | Open View Details or Disclaimer in the real popup, press Escape | Only the window closes; the popup stays open | Passed in Chrome 2026-12-28 |
| TC-11 | Desktop notifications | Open the bell, tick "A desktop notification" and block it, then tick it again and allow it | Blocked: the box is off. Allowed: the box is on, also after reopening the popup | Passed in Chrome 2026-12-28 |
| TC-12 | Mute | Mute an extension in its row, reopen the popup | The button says "Unmute alerts" | Simulated 2026-12-28 |
| TC-13 | Search | Open the popup and type part of a name without clicking, switch the match off and on, then press Escape twice | Only matches show; the switch works and the search stays; the first Escape clears the text, the second closes the popup | Simulated 2026-12-28 |
| TC-14 | Instant list | With about 30 extensions, close and reopen the popup | The list is there at once, with no empty screen first | Simulated 2026-12-28 |
| TC-15 | Groups | Click Groups, add a group of three extensions with an emoji, click its button above the list, turn it off and on there, restart Chrome, edit it, then delete it | The list shows only those three, and only they switch; the group is still there after the restart; deleting it doesn't change the extensions | Simulated 2026-12-28 |
| TC-16 | Reported list | Open the bell and read the last line | It says when the list was updated, and links to its source | Simulated 2026-12-28 |
| TC-17 | Keyboard | Without the mouse, use Tab, Enter, Space and Escape in the list and in every window | Everything can be reached, the focus is always visible and stays inside an open window, and closing it returns to where you were | Simulated 2026-12-28 |
| TC-18 | Update from 1.1.0 | Install 1.1.0, finish the tour, switch one extension off, then update | No tour, no alerts and no errors; the same extension is off. The popup may close once | Simulated 2026-12-28 |

"Simulated" means a script passed these steps in Chromium. It still has to pass in stable Chrome.

## Edge Cases
- No other extensions installed: the list shows only SafeExtensions.
- Extensions locked by an administrator: skipped by Turn all off, with a message.

## Execution Notes
- Run in Chrome with developer mode on, then update the Status column.
- Log new problems as GitHub issues.
