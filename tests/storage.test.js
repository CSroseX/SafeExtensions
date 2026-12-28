// Updates from v1.1.0 while its service worker still has the database open
import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';

import { getAllScans } from '../libs/storage.js';

test('reloads when old code blocks the database update, and keeps the saved scans', async () => {
  const old = await new Promise((resolve) => {
    const request = indexedDB.open('privacy_guardian_db', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('scans', { keyPath: 'extensionId' }).put({ extensionId: 'a' });
    };
    request.onsuccess = () => resolve(request.result);
  });

  let reloads = 0;
  globalThis.chrome = {
    runtime: {
      reload: () => {
        reloads++;
        old.close(); // Chrome stops the old service worker
      }
    }
  };

  assert.deepEqual(await getAllScans(), [{ extensionId: 'a' }]);
  assert.equal(reloads, 1);
});
