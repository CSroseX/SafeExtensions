const DB_NAME = 'privacy_guardian_db';
const SCANS = 'scans';
const CHANGES = 'changes';
const DB_VERSION = 2;

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SCANS)) {
        db.createObjectStore(SCANS, { keyPath: 'extensionId' });
      }
      if (!db.objectStoreNames.contains(CHANGES)) {
        db.createObjectStore(CHANGES, { keyPath: 'id', autoIncrement: true })
          .createIndex('extensionId', 'extensionId');
      }
    };

    // Restarts SafeExtensions if its old version still has the database open
    request.onblocked = () => chrome.runtime.reload();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Runs `action` in one transaction and returns its result
async function transact(stores, mode, action) {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      const request = action(tx);
      tx.oncomplete = () => resolve(request?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } finally {
    db.close();
  }
}

// Calls `action` with a cursor for each record
function eachRecord(source, range, action) {
  source.openCursor(range).onsuccess = ({ target }) => {
    if (!target.result) return;
    action(target.result);
    target.result.continue();
  };
}

// Saves a scan and its changes together
export async function saveScan(scan, changes = []) {
  await transact([SCANS, CHANGES], 'readwrite', (tx) => {
    tx.objectStore(SCANS).put(scan);
    changes.forEach(change => tx.objectStore(CHANGES).add(change));
  });
}

export function getAllScans() {
  return transact(SCANS, 'readonly', tx => tx.objectStore(SCANS).getAll());
}

// Deletes an extension's scan and history
export async function deleteScan(extensionId) {
  await transact([SCANS, CHANGES], 'readwrite', (tx) => {
    tx.objectStore(SCANS).delete(extensionId);
    eachRecord(tx.objectStore(CHANGES).index('extensionId'), extensionId, cursor => cursor.delete());
  });
}

// Returns all changes, newest first
export async function getChanges() {
  const changes = await transact(CHANGES, 'readonly', tx => tx.objectStore(CHANGES).getAll());
  return changes.reverse();
}

export async function markChangesRead(ids) {
  await transact(CHANGES, 'readwrite', (tx) => {
    eachRecord(tx.objectStore(CHANGES), null, (cursor) => {
      if (ids.includes(cursor.value.id)) cursor.update({ ...cursor.value, read: true });
    });
  });
}
