const DATABASE = "renli-meirilian";
const STORE = "progress";
const KEY = "current";
const FALLBACK = "renli-meirilian-progress-v1";
let connection;
let queue = Promise.resolve();

function open() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("IndexedDB unavailable"));
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("IndexedDB blocked"));
    });
  }
  return connection;
}

async function readDatabase(key = KEY) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function loadLibrary() {
  return readDatabase("personal-library");
}

export function loadRecentPapers() {
  return readDatabase("recent-papers-v1");
}

async function saveLibraryRecord(key, snapshot) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put(snapshot, key);
    transaction.oncomplete = resolve;
    transaction.onabort = transaction.onerror = () => reject(transaction.error);
  });
}

export function saveLibrary(snapshot) {
  return saveLibraryRecord("personal-library", snapshot);
}

export async function saveRecentPaper(id, questions) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    const key = "recent-papers-v1";
    const request = store.get(key);
    request.onsuccess = () => store.put({ ...request.result, [id]: questions }, key);
    transaction.oncomplete = resolve;
    transaction.onabort = transaction.onerror = () => reject(transaction.error);
  });
}

function readFallback() {
  try { return JSON.parse(localStorage.getItem(FALLBACK) || "null"); }
  catch { return null; }
}

export async function loadProgress() {
  const fallback = readFallback();
  const stored = await readDatabase().catch(() => null);
  if (!stored || (fallback?.updatedAt || 0) > (stored.updatedAt || 0)) return fallback;
  return stored;
}

export function saveProgress(data) {
  const snapshot = JSON.parse(JSON.stringify(data));
  // Keep a synchronous backup if Safari closes before the IndexedDB write commits.
  let backedUp = false;
  try {
    localStorage.setItem(FALLBACK, JSON.stringify(snapshot));
    backedUp = true;
  } catch { /* IndexedDB can still save this snapshot. */ }
  queue = queue.catch(() => {}).then(async () => {
    const db = await open();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(snapshot, KEY);
      tx.oncomplete = resolve;
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  });
  return queue.catch((error) => { if (!backedUp) throw error; });
}
