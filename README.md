<div align="center">

<img src="assets/icons/icon-128.png" alt="" width="80">

# SafeExtensions: Extension Manager & Permission Checker

See what your Chrome extensions can do, switch them on or off, and get an alert when an update gives one more access.

[**Chrome Web Store**](https://chromewebstore.google.com/detail/safeextensions/pbomdifncmbjkkimlpeeodnjojdjembo) · [Website](https://safe-extensions.netlify.app/) · [User guide](docs/USER_GUIDE.md) · [Privacy policy](docs/PRIVACY_POLICY.md)

[![CI](https://github.com/CSroseX/SafeExtensions/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/CSroseX/SafeExtensions/actions/workflows/ci.yml)
[![License: MPL 2.0](https://img.shields.io/badge/License-MPL%202.0-1a5fd0.svg)](LICENSE)

<img src="docs/images/list.png" alt="The SafeExtensions popup lists every extension with an on/off switch, starting with those that can access all sites" width="820">

</div>

## What you can do

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/plain-facts.png" alt="An extension's details, such as: Can read and change data on all sites">
      <h3>Read plain facts</h3>
      See what each extension can access, in everyday words. There are no scores or grades.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/alerts.png" alt="An alert saying that an update lets an extension read and change bookmarks">
      <h3>Know when access grows</h3>
      Get an alert when an update gives an extension more access, or when its homepage moves to another site. Each extension keeps a history of changes.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/groups.png" alt="Three groups, Reading, Shopping and Work, each with buttons to turn it on or off">
      <h3>Switch groups together</h3>
      Make groups such as Work or Shopping, and turn each one on or off in one click.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/reported.png" alt="An extension labelled Reported, with a link to the report">
      <h3>Hear about reported extensions</h3>
      Get an alert when security researchers reported one of your extensions as malware or spyware, with a link to the report.
    </td>
  </tr>
</table>

You can also:

- **Turn all off**, then restore the same extensions, even after a browser restart
- **Search** by name, filter and sort
- **Uninstall** an extension from the list
- **Export** everything as a CSV file

## Install

**From the store:** open the [Chrome Web Store page](https://chromewebstore.google.com/detail/safeextensions/pbomdifncmbjkkimlpeeodnjojdjembo) and click "Add to Chrome".

> [!NOTE]
> The store still has version 1.1.0, which looks different and lacks most of the features above. They arrive there with version 2. To use them now, install from the source code.

**From the source code:** needs Chrome 114 or later.

1. [Download the code](https://github.com/CSroseX/SafeExtensions/archive/refs/heads/main.zip) and unzip it, or clone this repository.
2. Open `chrome://extensions` and switch on **Developer mode**.
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.

## Privacy

Nothing about you or your extensions leaves your device. There is no account, tracking or telemetry.

SafeExtensions makes one download, about once a day: a public list of reported extensions. The file is the same for everyone and is compared with your extensions on your device. The [privacy policy](docs/PRIVACY_POLICY.md) has the details.

| Permission | Why it's needed |
| --- | --- |
| `management` | List your extensions, switch them on or off, and uninstall them when you ask |
| `storage` | Save your settings and groups on your device |
| `notifications` (optional) | Show desktop alerts. Chrome asks you only if you switch them on |

## What it can't tell you

SafeExtensions shows what an extension **can** do, not what it does. It is not a malware scanner, because Chrome doesn't let extensions read each other's code. An extension without a report isn't proven safe.

Broad access isn't a bad sign by itself. Ad blockers and password managers need it to work.

## Development

It is plain JavaScript with no build step and no runtime dependencies.

```bash
npm ci
npm run lint
npm test
npm run validate
```

- [How the code is organized](docs/PROJECT_DETAILS.md)
- [How access is described](docs/RISK_ANALYZER_DOCUMENTATION.md)
- [Changelog](docs/CHANGELOG.md)

## Contributing

Ideas, bug reports and pull requests are welcome. Start with the [contributing guide](docs/CONTRIBUTING.md), or [open an issue](https://github.com/CSroseX/SafeExtensions/issues).

## License

[Mozilla Public License 2.0](LICENSE)
