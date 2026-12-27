import { scanExtensions } from './scanner.js';
import { forgetRestore } from '../libs/disable-all.js';
import { removeFromGroups } from '../libs/groups.js';

// Initial scan on install
chrome.runtime.onInstalled.addListener(async () => {
  try {
    await scanExtensions();
  } catch (error) {
    console.error('Initial scan failed:', error);
  }
});

// Extensions can change while Chrome is closed
chrome.runtime.onStartup.addListener(async () => {
  try {
    await scanExtensions();
  } catch (error) {
    console.error('Startup scan failed:', error);
  }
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
      });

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
    // Rejects when the popup is closed, which is normal
    chrome.runtime.sendMessage({ action: 'extension-state-changed' }).catch(() => {});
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
