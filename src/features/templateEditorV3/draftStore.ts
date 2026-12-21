import type { FieldSchema } from "@/services/formTemplate.types";

/**
 * Unsaved work of the v3 template editor, kept in the browser (IndexedDB: the Word files can be several MB) so it
 * survives an expired session, a closed tab or a crash. One draft per user and template ("new" for a template not
 * saved yet); it is removed once the template is saved or the user discards it.
 */
export interface TemplateDraft {
  key: string;
  savedAt: number;
  templateId: string | null;
  /** version the draft started from (an opened template), to warn when someone saved another one since */
  baseVersionId: string | null;
  name: string;
  innovationRoundId: string | null;
  templateType: string;
  targetAudience: string;
  fields: FieldSchema[];
  /** the edited document (content controls included) */
  compiled: Blob;
  original: Blob;
  originalName: string;
  originalSha256: string | null;
}

const DB = "kltn-drafts";
const STORE = "template-v3";
/** drafts older than this are dropped */
export const DRAFT_TTL_MS = 14 * 24 * 60 * 60_000;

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
