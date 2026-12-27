# How SafeExtensions Describes Access

SafeExtensions lists what each extension **can** do, in plain facts. It gives no score, grade or verdict: a password manager and a harmful extension can hold the same permissions, so a number would mislead.

The rules are in `background/access-facts.js`, and the wording for each permission is in `background/constants.js`.

## Rules

| Fact | When it appears |
|---|---|
| Can read and change data on all sites | A host permission covers every site, or Chrome shows its "all sites" warning for the extension |
| Can read and change data on (sites) | It has host permissions for specific sites |
| Can access sites where you may have an account | Those sites include one from a short list, such as `facebook.com` or `github.com` |
| Can access tracking or analytics services | Those sites include a domain from `data/tracker-domains.json` |
| One fact per permission, such as "Can manage your extensions" | It has a permission listed in `PERMISSION_FACTS` |
| Chrome says: "(warning)" | Chrome warns about something that the permissions above don't explain |
| Gets updates from (host), not from an extension store | Its update address isn't the Chrome Web Store or Microsoft's Edge store |
| Checks for updates over an unencrypted connection | Its update address starts with `http://` |

Sites match on the whole domain and its subdomains, so `myfacebook.com` is not `facebook.com`. The account and tracker facts are left out when an extension can access all sites, because they would add nothing.

## Access through content scripts

An extension can reach sites through content scripts, and Chrome's extension list doesn't include those. Chrome's permission warnings do, so SafeExtensions:

1. asks Chrome which warnings apply to the extension
2. asks Chrome which warnings its listed permissions would cause on their own
3. shows whatever is left over

Both answers come from Chrome in the browser's language, so this works in every language.

## Limits

- It shows what an extension is able to do, not what it does.
- It can't read other extensions' code or detect malicious code.
- If a content script runs on many specific sites, Chrome says only "a number of websites" and doesn't name them.
- Some of Chrome's warnings are broader than you might expect. For example, Chrome gives the "all sites" warning for `proxy` and `tabCapture`.
- Chrome doesn't share an extension's install date, publisher or content security policy.
