import { scanExtensions } from './scanner.js';
import { forgetRestore } from '../libs/disable-all.js';
import { removeFromGroups } from '../libs/groups.js';
import { refreshReportedList } from '../libs/reported-list.js';

// Scans again only if there is a new list
async function checkReportedList() {
  if (!await refreshReportedList()) return;
  try {
    await scanExtensions();
  } catch (error) {
    console.error('Scan with the new reported list failed:', error);
    return;
  }
  notifyPopup();
}

// Rejects when the popup is closed, which is normal
function notifyPopup() {
  chrome.runtime.sendMessage({ action: 'extension-state-changed' }).catch(() => {});
}

// Initial scan on install
chrome.runtime.onInstalled.addListener(async () => {
  try {
    await scanExtensions();
  } catch (error) {
    console.error('Initial scan failed:', error);
  }
  await checkReportedList();
});

// Extensions can change while Chrome is closed
chrome.runtime.onStartup.addListener(async () => {
  try {
    await scanExtensions();
  } catch (error) {
    console.error('Startup scan failed:', error);
  }
  await checkReportedList();
});

// Handle rescan requests from popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'rescan') {
    scanExtensions()
      .then((result) => {
        sendResponse({ success: true, ...result });
      })
      .catch((error) => {
        console.error('Rescan failed:', error);
        sendResponse({ success: false, error: error.message });
      })
      .then(checkReportedList);

    return true; // Keep message channel open for async response
  }
});

// Debounced state change handler to avoid rapid double rescans
let stateChangeTimeout;
const debounceScanAndNotify = (_label) => {
  clearTimeout(stateChangeTimeout);
  stateChangeTimeout = setTimeout(async () => {
    try {
      await scanExtensions();
    } catch (error) {
      console.error('Debounced rescan failed:', error);
      return;
    }
    notifyPopup();
    await checkReportedList();
  }, 500);
};

chrome.management.onEnabled.addListener(async (info) => {
  await forgetRestore(info.id);
  debounceScanAndNotify('onEnabled');
});

chrome.management.onDisabled.addListener(async (_info) => {
  debounceScanAndNotify('onDisabled');
});

chrome.management.onInstalled.addListener(async (_info) => {
  debounceScanAndNotify('onInstalled');
});

chrome.management.onUninstalled.addListener(async (id) => {
  await forgetRestore(id);
  await removeFromGroups(id);
  debounceScanAndNotify('onUninstalled');
});
