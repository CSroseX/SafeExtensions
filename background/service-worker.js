import { scanExtensions } from './scanner.js';
import { forgetRestore } from '../libs/disable-all.js';
import { removeFromGroups } from '../libs/groups.js';
import { refreshReportedList } from '../libs/reported-list.js';

// Downloads the reported list if it is due, and scans again if it is new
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

// Tells an open popup to load the list again
function notifyPopup() {
  chrome.runtime.sendMessage({ action: 'extension-state-changed' }).catch(() => {});
}

// Scans when SafeExtensions is installed or updated
chrome.runtime.onInstalled.addListener(async () => {
  try {
    await scanExtensions();
  } catch (error) {
    console.error('Initial scan failed:', error);
  }
  await checkReportedList();
});

// Scans when Chrome starts
chrome.runtime.onStartup.addListener(async () => {
  try {
    await scanExtensions();
  } catch (error) {
    console.error('Startup scan failed:', error);
  }
  await checkReportedList();
});

// Scans when the popup asks, and answers with the counts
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

    return true; // Keeps the channel open for the answer
  }
});

// Scans once, 500 ms after the last change to an extension
let stateChangeTimeout;
const scheduleScan = () => {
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
  scheduleScan();
});

chrome.management.onDisabled.addListener(scheduleScan);

chrome.management.onInstalled.addListener(scheduleScan);

chrome.management.onUninstalled.addListener(async (id) => {
  await forgetRestore(id);
  await removeFromGroups(id);
  scheduleScan();
});
