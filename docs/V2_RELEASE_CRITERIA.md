# v2 Release Criteria

**Status:** Agreed 2026-12-27

v2 ships when every **Must** item below passes. Each one is written so that two people checking it would reach the same answer.

## What v2 is

An extension manager people use daily that also guards them.

It is for people with 10 or more extensions who aren't security experts.

## Out of scope

- Malware scanning or reading other extensions' code. Chrome gives extensions no way to do this.
- Themes for tabs and tab groups
- Accounts, sync between devices, and team features
- Reporting who publishes an extension. Chrome does not share this with extensions.
- Browsers other than Chrome

## 1. Tell the truth about access

| ID | Must | How we check |
|---|---|---|
| A1 | Site access is found however an extension gets it, including through content scripts | Google Translate shows "Can read and change data on all sites" |
| A2 | Each extension shows plain facts instead of a 0-10 score | No score or letter grade remains in the popup, details or CSV export |
| A3 | Broad access alone is never called "risky" or "unsafe" | Bitwarden, LastPass and uBlock Origin Lite carry no danger label |
| A4 | Every rule we advertise can fire on a real extension | Each rule has a test using data in the shape Chrome really returns |
| A5 | A tracker match needs the actual tracker domain | Access to `facebook.com` alone is not reported as a tracker |
| A6 | SafeExtensions lists its own access like any other extension | It appears with "Can manage your extensions" |

## 2. Guard: report changes that matter

Chrome already disables an extension when an update adds a permission that triggers a warning. v2 adds value on the changes Chrome makes silently, and by keeping a history.

| Change | What the user sees |
|---|---|
| Matches the known-bad list | Alert |
| Gains access to more sites, or a new Chrome permission warning | Alert |
| Gains a sensitive permission that Chrome doesn't warn about, such as `cookies` or `webRequest` | Alert |
| Homepage moves to a different site | Alert, worded as "may have a new owner" |
| Version or name change only, or access removed | History only |

| ID | Must | How we check |
|---|---|---|
| G1 | Changes are detected while Chrome is open and after a restart | Automated test for both |
| G2 | Changes are detected in a real packed-extension update, including one Chrome disables | Manual test with Google's Extension Update Testing Tool |
| G3 | An alert says what changed, in one sentence, with before and after | Review of every alert text |
| G4 | One update causes at most one alert | Automated test |
| G5 | Installing v2 or updating from v1 causes no alerts about existing extensions | Automated test |
| G6 | Users can mute alerts for one extension | Manual test |
| G7 | The known-bad list is checked on the device, and a failed download keeps the last good copy | Automated test with the network off |
| G8 | The interface never claims to detect malicious code | Review of all text |

## 3. Manager: useful every day

| ID | Must | How we check |
|---|---|---|
| M1 | Any extension can be found by name and switched on or off from the popup | Manual test with 30 extensions |
| M2 | Users can create groups and switch a whole group on or off | Manual test |
| M3 | "Disable all" can be undone, restoring exactly what was on before, even after a browser restart | Automated test |
| M4 | SafeExtensions never disables itself, and extensions locked by an administrator are skipped with an explanation | Automated test |
| M5 | The list appears within 300 ms with 30 extensions, without waiting for a scan | Timed in Chrome |

## 4. Privacy and permissions

| ID | Must | How we check |
|---|---|---|
| P1 | No user data leaves the device, extension IDs included | Network log of a full session shows only the list download |
| P2 | Updating from v1 doesn't trigger a new permission warning, which would disable the extension for existing users | Compare warnings for the v1 and v2 manifests |
| P3 | Desktop notifications are optional and requested only when the user asks for them | `notifications` is not a required permission |
| P4 | Privacy policy, README and store disclosures match what v2 does before it is submitted | Line-by-line review |

## 5. Quality

| ID | Must | How we check |
|---|---|---|
| Q1 | Risk rules, change detection and restore have automated tests that run in CI | CI passes |
| Q2 | `npm run lint`, `npm test` and `npm run validate` all pass | CI passes |
| Q3 | The popup fits Chrome's 600px height limit, with only the list scrolling | Manual test |
| Q4 | At least four extensions are visible without scrolling | Manual test |
| Q5 | Everything works by keyboard, and text meets WCAG AA contrast | Manual test and contrast checker |
| Q6 | Updating from v1.1.0 loses no settings and shows no errors | Manual test |
| Q7 | The manual test plan covers v2 and passes in stable Chrome | Completed plan |

## 6. Store page

| ID | Must | How we check |
|---|---|---|
| S1 | The first image shows one benefit, readable at thumbnail size | Maintainer review |
| S2 | Images use made-up extensions only | Maintainer review |
| S3 | Every claim matches a criterion above that passed | Line-by-line review |

## What the prototype showed (2026-12-27 and 28)

A small test extension saved a snapshot of each installed extension and compared it after a change. It ran in Chromium with a throwaway target extension.

| Case | Result |
|---|---|
| Permissions added without a Chrome warning, browser open | Detected |
| Access widened to all sites through a content script, browser open | Detected, through Chrome's warning text only |
| The same two changes made while the browser was closed | Detected at next start |
| Only the code changed | Seen only as a new version number |
| A real packed-extension update, both a quiet one and one that Chrome switches off | Detected (2026-12-28) |

The first four cases reloaded an unpacked extension. The last one used Google's Extension Update Testing Tool, so G2 passes. One real update can fire up to three events, which is why G4 needs its own test.

A purely malicious code change therefore looks like any other update. This is why G8 exists.

## Known-bad list

The known-bad list holds extensions that public security research reported as malware or spyware, each with a link to the report. A daily job builds it from a public database. Users can't send reports through SafeExtensions in v2.

A listed extension alerts even right after installing or updating SafeExtensions, which is the one exception to G5.
