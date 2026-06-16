const DID_KEY = "__ym_device_id__";
const DID_COOKIE = "ym_did";
const DID_IDB_STORE = "ym_device";
const DID_IDB_DB = "church_mgmt";

function generateDeviceId(): string {
  const fingerprint = [
    typeof navigator === "undefined" ? "server" : navigator.language,
    typeof screen === "undefined" ? "0x0" : `${screen.width}x${screen.height}`,
    typeof screen === "undefined" ? 0 : screen.colorDepth,
    new Date().getTimezoneOffset(),
    typeof navigator === "undefined" ? 0 : navigator.hardwareConcurrency ?? 0,
  ].join("|");

  const encoded = btoa(unescape(encodeURIComponent(fingerprint)));
  const hash = encoded.replace(/=/g, "").slice(0, 12);

  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const random = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const timestamp = Date.now().toString(36).slice(-6);

  return `ym_${timestamp}_${random}_${hash}`;
}

function getCookieDid(): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${DID_COOKIE}=([^;]+)`));
  return match ? match[1] : null;
}

function setCookieDid(deviceId: string): void {
  const maxAge = 5 * 365 * 24 * 3600;
  document.cookie = `${DID_COOKIE}=${deviceId};max-age=${maxAge};path=/;SameSite=Lax`;
}

async function getIdbDid(): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DID_IDB_DB, 1);
      request.onupgradeneeded = (event) => {
        (event.target as IDBOpenDBRequest).result.createObjectStore(DID_IDB_STORE, {
          keyPath: "k",
        });
      };
      request.onsuccess = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        const tx = db.transaction(DID_IDB_STORE, "readonly");
        const get = tx.objectStore(DID_IDB_STORE).get(DID_KEY);
        get.onsuccess = () => resolve(get.result?.v ?? null);
        get.onerror = () => resolve(null);
      };
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function setIdbDid(deviceId: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DID_IDB_DB, 1);
      request.onupgradeneeded = (event) => {
        (event.target as IDBOpenDBRequest).result.createObjectStore(DID_IDB_STORE, {
          keyPath: "k",
        });
      };
      request.onsuccess = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        const tx = db.transaction(DID_IDB_STORE, "readwrite");
        tx.objectStore(DID_IDB_STORE).put({ k: DID_KEY, v: deviceId });
        tx.oncomplete = () => resolve();
      };
      request.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getDeviceId(): Promise<string> {
  let deviceId: string | null = null;

  try {
    deviceId = localStorage.getItem(DID_KEY);
  } catch {}

  if (!deviceId) {
    deviceId = getCookieDid();
  }

  if (!deviceId) {
    deviceId = await getIdbDid();
  }

  if (!deviceId) {
    deviceId = generateDeviceId();
  }

  try {
    localStorage.setItem(DID_KEY, deviceId);
  } catch {}

  setCookieDid(deviceId);
  await setIdbDid(deviceId);

  return deviceId;
}
