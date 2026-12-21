import type { FieldSchema } from "@/services/formTemplate.types";

/**
 * Phần chưa lưu của trình soạn biểu mẫu v3, giữ trong trình duyệt (IndexedDB: file Word có thể vài MB) để không mất
 * khi phiên hết hạn, đóng tab hoặc trình duyệt lỗi. Mỗi người dùng và biểu mẫu một bản nháp ("new" cho biểu mẫu
 * chưa lưu); bị xóa khi biểu mẫu được lưu hoặc người dùng bỏ đi.
 */
export interface TemplateDraft {
  key: string;
  savedAt: number;
  templateId: string | null;
  /** phiên bản bản nháp bắt đầu từ đó (biểu mẫu đã mở), để cảnh báo khi đã có người lưu phiên bản khác */
  baseVersionId: string | null;
  name: string;
  innovationRoundId: string | null;
  templateType: string;
  targetAudience: string;
  fields: FieldSchema[];
  /** văn bản đang sửa (kể cả content control) */
  compiled: Blob;
  original: Blob;
  originalName: string;
  originalSha256: string | null;
}

const DB = "kltn-drafts";
const STORE = "template-v3";
/** bản nháp cũ hơn mức này bị bỏ */
export const DRAFT_TTL_MS = 14 * 24 * 60 * 60_000;

/** Khóa bản nháp theo người dùng và biểu mẫu ("new" cho biểu mẫu chưa lưu). */
export const draftKey = (userId: string | null | undefined, templateId: string | null | undefined) =>
  `${userId || "anon"}:${templateId || "new"}`;

let opening: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await db()).transaction(STORE, mode);
  const req = op(tx.objectStore(STORE));
  return new Promise<T>((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Kho bản nháp của trình soạn v3 trong IndexedDB (đọc, ghi, xóa). */
export const draftStore = {
  async get(key: string): Promise<TemplateDraft | null> {
    const draft = (await run("readonly", (s) => s.get(key))) as TemplateDraft | undefined;
    if (!draft) return null;
    if (Date.now() - draft.savedAt > DRAFT_TTL_MS) {
      await draftStore.remove(key);
      return null;
    }
    return draft;
  },
  async put(draft: TemplateDraft): Promise<void> {
    await run("readwrite", (s) => s.put(draft));
  },
  async remove(key: string): Promise<void> {
    await run("readwrite", (s) => s.delete(key));
  },
};
