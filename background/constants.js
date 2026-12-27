// Host patterns that cover every site
export const ALL_SITES_PATTERNS = ['<all_urls>', '*://*/*', 'http://*/*', 'https://*/*'];

// What each permission lets an extension do, in the order facts are shown.
// "Sites it can access" matters: these permissions do nothing on other sites.
export const PERMISSION_FACTS = {
  debugger: {
    text: 'Can inspect and control any page',
    detail: 'Uses Chrome\'s debugger, which can read and change pages and their network traffic. Chrome shows a banner while it is in use.'
  },
  proxy: {
    text: 'Can route your web traffic through another server',
    detail: 'Controls Chrome\'s proxy settings. VPN extensions need this.'
  },
  nativeMessaging: {
    text: 'Can talk to other programs on your computer',
    detail: 'Only works with programs that were installed to accept messages from it.'
  },
  management: {
    text: 'Can manage your extensions',
    detail: 'Can list your extensions, switch them on or off, and ask to remove them.'
  },
  cookies: {
    text: 'Can read and change cookies on sites it can access',
    detail: 'Cookies keep you signed in to websites.'
  },
  webRequest: {
    text: 'Can see network requests on sites it can access'
  },
  webRequestBlocking: {
    text: 'Can block or change network requests on sites it can access'
  },
  webAuthenticationProxy: {
    text: 'Can handle security key and passkey requests',
    detail: 'Remote desktop extensions need this.'
  },
  userScripts: {
    text: 'Can run user scripts on sites it can access',
    detail: 'Works only if you have allowed user scripts for this extension.'
  },
  history: {
    text: 'Can read and change your browsing history'
  },
  tabs: {
    text: 'Can see which pages you visit'
  },
  webNavigation: {
    text: 'Can see which pages you visit'
  },
  declarativeNetRequestFeedback: {
    text: 'Can see which pages you visit'
  },
  topSites: {
    text: 'Can see your most visited sites'
  },
  desktopCapture: {
    text: 'Can ask to capture your screen',
    detail: 'Chrome asks you to choose a screen, window or tab each time.'
  },
  tabCapture: {
    text: 'Can record the picture and sound of a tab'
  },
  pageCapture: {
    text: 'Can save a full copy of a page'
  },
  clipboardRead: {
    text: 'Can read what you copy',
    detail: 'This includes passwords you copy.'
  },
  clipboardWrite: {
    text: 'Can change what you paste'
  },
  geolocation: {
    text: 'Can detect your location'
  },
  'identity.email': {
    text: 'Can see your email address'
  },
  bookmarks: {
    text: 'Can read and change your bookmarks'
  },
  downloads: {
    text: 'Can manage your downloads'
  },
  browsingData: {
    text: 'Can delete your browsing data',
    detail: 'Such as history, cookies and saved files.'
  },
  privacy: {
    text: 'Can change Chrome\'s privacy settings'
  },
  contentSettings: {
    text: 'Can change site settings, such as camera and location access'
  },
  declarativeNetRequest: {
    text: 'Can block content on any page',
    detail: 'Works by giving Chrome a list of rules, so the extension doesn\'t see the pages.'
  },
  declarativeNetRequestWithHostAccess: {
    text: 'Can block or redirect requests on sites it can access'
  }
};

// Chrome warns about these, but they reveal little. They are listed in the
// details view through Chrome's own warnings instead of as facts. The wording
// is for the change history.
export const MINOR_PERMISSIONS = {
  notifications: 'Can show notifications',
  favicon: 'Can read the icons of websites you visit',
  tabGroups: 'Can view and manage your tab groups',
  readingList: 'Can read and change your reading list'
};

// Sites where most people have a private account
export const ACCOUNT_SITES = [
  'accounts.google.com',
  'mail.google.com',
  'login.microsoftonline.com',
  'facebook.com',
  'instagram.com',
  'linkedin.com',
  'twitter.com',
  'x.com',
  'github.com',
  'paypal.com',
  'stripe.com'
];

// Homepages of extensions that don't set their own
export const STORE_PAGE_HOSTS = [
  'chromewebstore.google.com',
  'chrome.google.com',
  'microsoftedge.microsoft.com'
];

// Hosts that the Chrome Web Store and Microsoft's Edge store update from
export const STORE_UPDATE_HOSTS = [
  'clients2.google.com',
  'clients2.googleusercontent.com',
  'update.googleapis.com',
  'edge.microsoft.com'
];
