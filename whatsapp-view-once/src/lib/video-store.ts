const DB_NAME = "hh-view-once";
const STORE = "videos";

interface StoredVideo {
  campaignId: string;
  name: string;
  type: string;
  blob: Blob;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "campaignId" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveCampaignVideo(campaignId: string, file: File): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put({
      campaignId,
      name: file.name,
      type: file.type,
      blob: file,
    } satisfies StoredVideo);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadCampaignVideo(
  campaignId: string,
): Promise<{ url: string; name: string } | null> {
  const db = await openDb();
  const record = await new Promise<StoredVideo | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(campaignId);
    request.onsuccess = () => resolve(request.result as StoredVideo | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  if (!record) return null;
  return { url: URL.createObjectURL(record.blob), name: record.name };
}
