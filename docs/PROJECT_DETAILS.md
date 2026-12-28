# SafeExtensions: Project Details

SafeExtensions is a Manifest V3 Chrome extension (Chrome 114 or later). It shows in plain facts what your other extensions can do, tells you when one gains access, and lets you manage them. It is plain JavaScript modules, with no build step and no runtime dependencies.

It is not a malware scanner. Chrome doesn't let extensions read each other's code.

## Permissions

| Permission | Why |
|---|---|
| `management` | List extensions, switch them on or off, and uninstall them when you ask |
| `storage` | Save settings and groups on your device |
| `notifications` (optional) | Desktop alerts, requested only when you switch them on |

## How it works

1. The service worker scans when SafeExtensions is installed or updated, when Chrome starts, when an extension changes, and when the popup asks.
2. The scanner lists the installed extensions, describes what each one can do, and compares it with the last saved scan.
3. The result and any change are saved together in IndexedDB.
4. An update that adds access, or a report of malware, creates an alert. Other changes go to the history only.
5. The popup reads the saved results and shows them.

Scans run one at a time, because one update makes Chrome send several events.

## Files

| Path | What it does |
|---|---|
| `background/service-worker.js` | Decides when to scan |
| `background/scanner.js` | Runs a scan and saves the results |
| `background/access-facts.js`, `background/constants.js` | Describe what an extension can do, and hold the wording |
| `background/changes.js` | Compares two scans of one extension |
| `libs/alerts.js` | Alert settings, muting, the toolbar number and desktop notifications |
| `libs/chrome-api.js` | Finds access that Chrome's extension list leaves out |
| `libs/disable-all.js` | "Turn all off" and "Restore" |
| `libs/groups.js` | Groups that switch on or off together |
| `libs/reported-list.js` | Downloads the list of reported extensions and checks extensions against it |
| `libs/storage.js` | Saves scans and changes in IndexedDB |
| `libs/text.js`, `libs/domains.js`, `libs/search.js`, `libs/csv.js`, `libs/tracker-db.js` | Sentences, site matching, search, the CSV report and the tracker list |
| `popup/popup.js`, `popup/components/` | The popup, its list and its details |
| `popup/groups-window.js`, `popup/windows.js` | The Groups window, and opening and closing every window |
| `data/tracker-domains.json` | Known tracking and analytics domains |
| `scripts/build-reported-list.js` | Builds the list of reported extensions, run daily by GitHub Actions and saved to the branch `reported-list` |
| `tests/` | Automated tests, recorded Chrome data and the manual test plan |

## What is stored

All of it stays on your device.

| Where | What |
|---|---|
| IndexedDB `privacy_guardian_db`, `scans` | The last scan of each extension |
| IndexedDB `privacy_guardian_db`, `changes` | The history of each extension, deleted when you uninstall it |
| Cache `reported-list` | The last downloaded list of reported extensions |
| `chrome.storage.local` | Groups, alert settings, muted extensions, what "Turn all off" switched off, when the list was downloaded, and which introductory messages you have seen |

## Security

- Names and other details from extensions are untrusted. They are shown as text, never as HTML.
- Links that open a new tab use `rel="noopener noreferrer"`.
- The only remote call downloads the public list of reported extensions (`libs/reported-list.js`), at most once a day. It sends nothing about the user's extensions. There is no telemetry and no minified code.

## Checks

```bash
npm ci
npm run lint
npm test
npm run validate
```

CI runs these on every pull request. Check the popup by hand with the [manual test plan](../tests/manual-test-plan.md).

## More

- [How SafeExtensions describes access](RISK_ANALYZER_DOCUMENTATION.md)
- [v2 release criteria](V2_RELEASE_CRITERIA.md)
- [Changelog](CHANGELOG.md)
- [Privacy policy](PRIVACY_POLICY.md)
- [Contributing](CONTRIBUTING.md)
