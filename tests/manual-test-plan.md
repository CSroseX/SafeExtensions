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
| TC-01 | Install safe extension | Load unpacked safe extension | Installs without errors | Not run |
| TC-02 | Install risky extension | Load unpacked risky extension | Installs; warns about broad permissions | Not run |
| TC-03 | Initial scan | Open popup → Scan | Risky test extension shows "Can read and change data on all sites"; safe one shows "No special access" | Not run |
| TC-04 | Stats counters | Check All, On, Off and All sites, then click each one | Counts match the installed extensions, or the matches while searching, and don't change with the filter | Not run |
| TC-05 | Disable risky | Switch risky off, then on again | Changes at once with no confirmation; the row and the On and Off counts update | Not run |
| TC-06 | Uninstall risky | Click Uninstall on risky | Extension removed after Chrome confirmation | Not run |
| TC-07 | View details | Click View details on each | Details window opens with facts, version and permissions | Not run |
| TC-08 | Export report | Click Export report | A CSV file with one row per extension downloads | Not run |
| TC-09 | Turn all off | Note what is on, click Turn all off, restart Chrome, click Restore | The same extensions are on as before | Not run |
| TC-10 | Escape key | Open View Details or Disclaimer in the real popup, press Escape | Only the window closes; the popup stays open | Not run |
| TC-11 | Desktop notifications | Open the bell, tick "A desktop notification" and block it, then tick it again and allow it | Blocked: the box is off. Allowed: the box is on, also after reopening the popup | Not run |
| TC-12 | Mute | Mute an extension in its row, reopen the popup | The button says "Unmute alerts" | Not run |
| TC-13 | Search | Open the popup and type part of a name without clicking, switch the match off and on, then press Escape twice | Only matches show; the switch works and the search stays; the first Escape clears the text, the second closes the popup | Not run |
| TC-14 | Instant list | With about 30 extensions, close and reopen the popup | The list is there at once, with no empty screen first | Not run |
| TC-15 | Groups | Click Groups, add a group of three extensions with an emoji, click its button above the list, turn it off and on there, restart Chrome, edit it, then delete it | The list shows only those three, and only they switch; the group is still there after the restart; deleting it doesn't change the extensions | Not run |
| TC-16 | Reported list | Open the bell and read the last line | It says when the list was updated, and links to its source | Not run |

## Edge Cases
- Zero extensions installed: list shows friendly empty state.
- Extensions locked by an administrator: skipped by Turn all off, with a message.

## Execution Notes
- Run in Chrome with developer mode on, then update the Status column.
- Log new problems below or as GitHub issues.

## Defect Log
- TBD — populate after running tests in Chrome.
