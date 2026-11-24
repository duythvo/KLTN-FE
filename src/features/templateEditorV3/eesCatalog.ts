import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { FieldSchema, FieldSigner, MarkerFieldType, SignerKind } from "@/services/formTemplate.types";
import { variableKey } from "@/lib/variableNames";

/**
 * "Dữ liệu thông minh" của biểu mẫu đánh giá viên chức / thi đua (backend: template/ees-data-catalog.json).
 * server: hệ thống tự lấy theo ngữ cảnh (đợt / đơn vị / người) · slots: trang của chức năng đó gửi kèm khi xuất.
 */
export interface CatalogParam { name: string; label: string; options: [string, string][] }
/** code: mã biến tiếng Việt viết tắt dùng trong Word (ho_ten, nam_hoc…); key: dữ liệu hệ thống. */
export interface CatalogColumn { key: string; label: string; type: MarkerFieldType; code?: string }
export interface CatalogEntry {
  key: string; label: string; group: string; type: MarkerFieldType; server?: boolean; slots?: string[];
  columns?: CatalogColumn[]; params?: CatalogParam[]; code?: string;
}
/** slots: các chức năng dùng biểu mẫu — giai đoạn và đối tượng (nhóm người dùng) của mẫu dùng cho chức năng đó. */
export interface DataCatalog { groups: { id: string; label: string }[]; slots: { code: string; name: string; stage?: string; audience?: string }[]; entries: CatalogEntry[] }
export const slotOf = (catalog: DataCatalog | undefined, templateType?: string | null) =>
  catalog?.slots.find((s) => "EES:" + s.code === (templateType ?? "").toUpperCase());

export const fetchDataCatalog = async () =>
  (await apiClient.get<{ result: DataCatalog }>("/api/ees/v1/form-templates/data-catalog")).data.result;

export function useDataCatalog(enabled = true) {
  // danh mục đổi theo phiên bản server: làm mới sau 5 phút / khi quay lại trang, không giữ mãi bản cũ
  return useQuery({ queryKey: ["ees-data-catalog"], queryFn: fetchDataCatalog, enabled, staleTime: 5 * 60_000 });
}

export const isListEntry = (e: CatalogEntry) => e.type === "table";
export const isSignatureEntry = (e: CatalogEntry) => e.type === "signature";

/** Data usable in a template of this function: what its page sends, then what the system computes. */
export function entriesFor(catalog: DataCatalog, slot?: string): CatalogEntry[] {
  return catalog.entries.filter((e) => e.server || (slot && e.slots?.includes(slot)));
}

/** "Dữ liệu của chức năng" first, then the system groups in catalog order. */
export function groupedEntries(catalog: DataCatalog, slot: string | undefined, query = "", filter?: (e: CatalogEntry) => boolean) {
  const q = variableKey(query.trim(), 20);
  const match = (e: CatalogEntry) => (!q || variableKey(e.label, 20).includes(q) || e.key.toLowerCase().includes(query.trim().toLowerCase()))
    && (!filter || filter(e));
  const usable = entriesFor(catalog, slot).filter(match);
  const own = slot ? usable.filter((e) => e.slots?.includes(slot)) : [];
  const out: { id: string; label: string; entries: CatalogEntry[] }[] = [];
  if (own.length) out.push({ id: "__slot", label: `Dữ liệu của chức năng (${catalog.slots.find((s) => s.code === slot)?.name ?? slot})`, entries: own });
  for (const g of catalog.groups) {
    const entries = usable.filter((e) => e.group === g.id && !own.includes(e));
    if (entries.length) out.push({ id: g.id, label: g.label, entries });
  }
  return out;
}

/** Default parameters: the first option of each (the user changes them in the panel). */
export function defaultParams(entry: CatalogEntry, signatureFields: string[] = []): Record<string, string> | undefined {
  if (!entry.params?.length) return undefined;
  return Object.fromEntries(entry.params.map((p) => [p.name, p.options[0]?.[0] ?? signatureFields[0] ?? ""]));
}

/** The variable a catalog entry becomes: system source, locked type; a list keeps the table's columns mapped by key. */
export function fieldFromEntry(entry: CatalogEntry, name: string, signatureFields: string[] = []): FieldSchema {
  const params = defaultParams(entry, signatureFields);
  const type: MarkerFieldType = isListEntry(entry) ? "table" : isSignatureEntry(entry) ? "signature" : entry.type === "textarea" ? "textarea" : "text";
  return {
    name, label: entry.label, type, required: false, confidence: 1,
    source: { kind: "system", key: entry.key, ...(params ? { params } : {}) },
    ...(type === "signature" ? { signature: { widthPt: 150 } } : {}),
    ...(isListEntry(entry) ? { columns: (entry.columns ?? []).map((c) => systemColumn(c)) } : {}),
  };
}

export const systemColumn = (c: CatalogColumn, name = c.code ?? c.key): FieldSchema =>
  ({ name, label: c.label, type: c.type === "textarea" ? "textarea" : "text", confidence: 1, source: { kind: "system", key: c.key } });

/** Best guess for a swept label: same words as an entry's label (e.g. "Họ và tên" → fullName). */
export function suggestEntry(text: string, entries: CatalogEntry[]): CatalogEntry | undefined {
  const k = variableKey(text, 12);
  if (!k) return undefined;
  return entries.find((e) => variableKey(e.label, 12) === k) ?? entries.find((e) => k.length >= 6 && variableKey(e.label, 12).startsWith(k));
}

// ------------------------------------------------------------------ người ký

export const SIGNER_KINDS: { value: SignerKind; label: string; needsRole?: boolean }[] = [
  { value: "CREATOR", label: "Người lập văn bản" },
  { value: "SUBJECT", label: "Người được đánh giá / đề nghị" },
  { value: "UNIT_ROLE", label: "Vai trò trong đơn vị", needsRole: true },
  { value: "SCHOOL_ROLE", label: "Vai trò cấp trường", needsRole: true },
  { value: "MEETING_SECRETARY", label: "Thư ký cuộc họp (hồ sơ thi đua)" },
  { value: "PARTY_SECRETARY", label: "Bí thư chi bộ của người được đánh giá" },
  { value: "PICK", label: "Người gửi chọn khi gửi ký" },
];

/** Roles offered for "Vai trò…" (any role name of the roles table is accepted by the server). */
export const SIGNER_ROLES: { value: string; label: string; scope: "unit" | "school" }[] = [
  { value: "TRUONG_KHOA", label: "Trưởng khoa", scope: "unit" },
  { value: "TRUONG_DON_VI", label: "Trưởng đơn vị", scope: "unit" },
  { value: "THU_KY", label: "Thư ký đơn vị", scope: "unit" },
  { value: "QUAN_TRI_VIEN_KHOA", label: "Quản trị viên khoa", scope: "unit" },
  { value: "BI_THU_CHI_BO", label: "Bí thư chi bộ", scope: "unit" },
  { value: "CHU_TICH_HD_TRUONG", label: "Hiệu trưởng (Chủ tịch HĐ trường)", scope: "school" },
  { value: "ADMIN_TCHC", label: "Phòng TC-HC", scope: "school" },
  { value: "TV_HOI_DONG_TRUONG", label: "Thành viên HĐ trường", scope: "school" },
];

export function signerLabel(s?: FieldSigner): string {
  if (!s) return "Chưa chọn người ký";
  const kind = SIGNER_KINDS.find((k) => k.value === s.kind)?.label ?? s.kind;
  const role = s.role ? SIGNER_ROLES.find((r) => r.value === s.role)?.label ?? s.role : "";
  return role ? `${role} (${kind.toLowerCase()})` : kind;
}
