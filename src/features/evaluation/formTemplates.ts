import { saveAs } from "file-saver";
import { apiClient } from "@/lib/axios";
import type { SourceContext } from "@/services/formTemplate.types";

/** Mẫu biểu Word cấu hình được (backend: /api/ees/v1/form-templates). */
export type FormTemplateCode = "MAU_01" | "MAU_02" | "MAU_03" | "MAU_06_CSTDCS"
  | "MAU_1_TO_TRINH" | "MAU_2_BIEN_BAN" | "MAU_4_TAP_THE_LDTT" | "MAU_5_TAP_THE_LDXS" | "MAU_07_DON_VI"
  | "QD_KHEN_THUONG" | "BIEN_BAN_HD_TRUONG";

export interface FormTemplateStatus {
  code: FormTemplateCode;
  name: string;
  /** Biến hệ thống điền khi xuất ({tenBien}). */
  variables: string[];
  /** true: đang dùng file TC-HC tải lên; false: mẫu mặc định đi kèm ứng dụng. */
  custom: boolean;
  /** Mẫu trình soạn V3 đang gắn — có thì xuất bằng V3 (ưu tiên hơn file {tenBien}). */
  v3TemplateId?: string | null;
  v3TemplateName?: string | null;
}

export interface V3Field { name: string; label?: string; type?: string; columns?: V3Field[] | null; source?: { kind: string; key?: string } | null }
export interface V3Option { id: string; name: string; version?: number; fields: V3Field[]; /** Loại mẫu EES:MAU_01… */ type?: string | null; audience?: string | null }
/** Mẫu bổ sung: người điền theo đối tượng của mẫu. */
export type SupplementOwner = "PERSON" | "PARTY" | "UNIT";
export interface SupplementItem {
  templateId: string; versionId: string; name: string; audience?: string | null;
  fields: import("@/services/formTemplate.types").FieldSchema[]; values: Record<string, unknown>; complete: boolean;
}
/** Mẫu V3 đợt đã ghim cho một chức năng. */
export interface PeriodTemplatePin { code: FormTemplateCode; templateId: string; versionId: string; templateName: string; versionNumber?: number | null }
export interface V3Check { code: FormTemplateCode; templateId: string; unknown: string[]; missing: string[]; wrongType: string[] }

export interface FormTemplateUploadResult {
  code: FormTemplateCode;
  found: string[];
  /** Biến mẫu mặc định có mà file mới thiếu (dữ liệu đó sẽ không xuất hiện). */
  missing: string[];
  /** Biến lạ hệ thống không điền (sẽ để trống). */
  unknown: string[];
}

/** Mẫu mặc định đi kèm ứng dụng (public/templates). */
export const DEFAULT_TEMPLATE_URL: Record<FormTemplateCode, string> = {
  MAU_01: "/templates/01.MauVienChuc_template.docx",
  MAU_02: "/templates/02.MauNguoiLaodong_template.docx",
  MAU_03: "/templates/03.Nhanxetcuacapuychibodoivoivienchucquanlyladangvien_template.docx",
  MAU_06_CSTDCS: "/templates/6 Bao cao thanh tich danh hieu CSTD Co So_template.docx",
  MAU_1_TO_TRINH: "/templates/1 To Trinh_template.docx",
  MAU_2_BIEN_BAN: "/templates/2 Bien ban hop thi dua don vi_template.docx",
  MAU_4_TAP_THE_LDTT: "/templates/4 Bao cao thanh tich_tap the Lao Dong Tien tien_template.docx",
  MAU_5_TAP_THE_LDXS: "/templates/5 Bao cao thanh tich_tap the Lao Dong Xuat sac_template.docx",
  MAU_07_DON_VI: "/templates/07.Phieudanhgiadonvi_template.docx",
  QD_KHEN_THUONG: "/templates/QD_KhenThuong_template.docx",
  BIEN_BAN_HD_TRUONG: "/templates/BienBan_HoiDongTruong_template.docx",
};

const BASE = "/api/ees/v1/form-templates";

export const formTemplateApi = {
  list: async () => (await apiClient.get<{ result: FormTemplateStatus[] }>(BASE)).data.result,
  upload: async (code: FormTemplateCode, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return (await apiClient.put<{ result: FormTemplateUploadResult }>(`${BASE}/${code}`, form)).data.result;
  },
  reset: async (code: FormTemplateCode) => (await apiClient.delete(`${BASE}/${code}`)).data,
  v3Options: async () => (await apiClient.get<{ result: V3Option[] }>(`${BASE}/v3-options`)).data.result ?? [],
  bindV3: async (code: FormTemplateCode, templateId: string) =>
    (await apiClient.put<{ result: V3Check }>(`${BASE}/${code}/v3`, { templateId })).data.result,
  unbindV3: async (code: FormTemplateCode) => (await apiClient.delete(`${BASE}/${code}/v3`)).data,
  /** Dựng mẫu V3 từ bộ biểu mẫu gốc (bỏ dòng hướng dẫn, mọi biến đã chọn dữ liệu) và dùng cho chức năng. */
  fromDefault: async (code: FormTemplateCode) =>
    (await apiClient.post<{ result: { code: string; templateId: string; fields: number } }>(`${BASE}/${code}/v3/default`, {}, { timeout: 60_000 })).data.result,
  /** Điền bằng mẫu V3 đang gắn (server). */
  /** context: đợt / đơn vị / người / hồ sơ — để hệ thống tự lấy "Dữ liệu hệ thống" của mẫu (danh sách danh hiệu theo mốc…). */
  renderV3: async (code: FormTemplateCode, values: Record<string, unknown>, context?: SourceContext) =>
    (await apiClient.post<Blob>(`${BASE}/${code}/render`, { values, context }, { responseType: "blob", timeout: 60_000 })).data,
  /** Form sinh theo mẫu (phương án A): ô người điền nhập theo thứ tự mẫu, bind = ý nghĩa nghiệp vụ (null = biến mới). */
  formFields: async (code: FormTemplateCode, periodId?: string) =>
    (await apiClient.get<{ result: { field: import("@/services/formTemplate.types").FieldSchema; bind?: string | null }[] }>(
      `${BASE}/${code}/form-fields`, { params: { periodId } })).data.result ?? [],
  /** Phần nhận xét của lãnh đạo (Mẫu 01/02 III) sinh theo mẫu: ô nhận xét (bind leaderComment) + biến mới của lãnh đạo. */
  leaderFields: async (code: FormTemplateCode, periodId?: string) =>
    (await apiClient.get<{ result: { field: import("@/services/formTemplate.types").FieldSchema; bind?: string | null }[] }>(
      `${BASE}/${code}/leader-fields`, { params: { periodId } })).data.result ?? [],
  /** Ô nhập tự sinh: biến của mẫu V3 (mẫu đợt nếu có periodId) mà hệ thống không có dữ liệu. */
  inputFields: async (code: FormTemplateCode, periodId?: string) =>
    (await apiClient.get<{ result: import("@/services/formTemplate.types").FieldSchema[] }>(`${BASE}/${code}/input-fields`, { params: { periodId } })).data.result ?? [],
  /** Mẫu bổ sung của đợt cho một hồ sơ (PERSON / PARTY: hồ sơ cá nhân, UNIT: hồ sơ đơn vị). */
  supplementItems: async (periodId: string, ownerType: SupplementOwner, ownerId: string) =>
    (await apiClient.get<{ result: SupplementItem[] }>(`${BASE}/supplements`, { params: { periodId, ownerType, ownerId } })).data.result ?? [],
  saveSupplement: async (templateId: string, periodId: string, ownerType: SupplementOwner, ownerId: string, values: Record<string, unknown>) =>
    (await apiClient.put<{ result: SupplementItem }>(`${BASE}/supplements/${templateId}`, values, { params: { periodId, ownerType, ownerId } })).data.result,
  /** Bộ hồ sơ đơn vị: mẫu bổ sung của đơn vị, của từng người, của chi bộ (theo hồ sơ cá nhân). */
  supplementsOfDossier: async (dossierId: string) =>
    (await apiClient.get<{ result: { unit: SupplementItem[]; persons: Record<string, SupplementItem[]>; party: Record<string, SupplementItem[]> } }>(
      `${BASE}/supplements/dossier/${dossierId}`)).data.result,
  renderSupplement: async (templateId: string, values: Record<string, unknown>, context?: SourceContext) =>
    (await apiClient.post<Blob>(`${BASE}/supplements/${templateId}/render`, { values, context }, { responseType: "blob", timeout: 60_000 })).data,
  /** Biến cấp Trường / BGH sẽ bỏ khỏi các mẫu đang dùng (xem trước) và áp dụng (mỗi mẫu thành phiên bản mới). */
  schoolFields: async () =>
    (await apiClient.get<{ result: { code: string; templateId: string; templateName: string; version?: number; removed: string[] }[] }>(`${BASE}/school-fields`)).data.result ?? [],
  removeSchoolFields: async () =>
    (await apiClient.post<{ result: { code: string; templateName: string; removed: string[] }[] }>(`${BASE}/school-fields/remove`, {}, { timeout: 120_000 })).data.result ?? [],
  /** Chọn lại mẫu cho đợt nháp (mã chức năng → id mẫu; mẫu bổ sung "BO_SUNG:<id>" → id) — ghim phiên bản mới nhất. */
  pinPeriodTemplates: async (periodId: string, templates: Record<string, string>) =>
    (await apiClient.put<{ result: PeriodTemplatePin[] }>(`${BASE}/period/${periodId}`, templates)).data.result ?? [],
  /** Biểu mẫu đợt đã ghim (mỗi chức năng một phiên bản mẫu V3). */
  periodTemplates: async (periodId: string) =>
    (await apiClient.get<{ result: PeriodTemplatePin[] }>(`${BASE}/period/${periodId}`)).data.result ?? [],
  /** File mẫu đã tải lên; null nếu đang dùng mẫu mặc định. */
  downloadCustom: async (code: FormTemplateCode): Promise<Blob | null> => {
    try {
      return (await apiClient.get<Blob>(`${BASE}/${code}`, { responseType: "blob" })).data;
    } catch {
      return null;
    }
  },
};

/**
 * Đường dẫn mẫu dùng để xuất: file TC-HC đã tải lên (blob URL) nếu có, không thì mẫu mặc định.
 * Lỗi mạng / chưa cấu hình đều quay về mẫu mặc định để không chặn việc xuất file.
 */
export async function formTemplateUrl(code: FormTemplateCode, fallback: string = DEFAULT_TEMPLATE_URL[code]): Promise<string> {
  const blob = await formTemplateApi.downloadCustom(code);
  return blob ? URL.createObjectURL(blob) : fallback;
}

/** Có mẫu V3 đang gắn không (đọc danh sách mỗi lần xuất — vài chục byte, luôn mới nhất sau khi TC-HC đổi). */
async function boundV3(code: FormTemplateCode): Promise<boolean> {
  try {
    return !!(await formTemplateApi.list()).find((t) => t.code === code)?.v3TemplateId;
  } catch {
    return false;
  }
}

/**
 * Điền biểu mẫu: mẫu V3 đang gắn → server điền (đúng định dạng trường cấu hình trong V3);
 * chưa gắn → mẫu {tenBien} (file TC-HC tải lên hoặc mẫu mặc định) điền trên trình duyệt.
 */
export async function fillForm(code: FormTemplateCode, data: Record<string, unknown>, fallback?: string, context?: SourceContext): Promise<Blob> {
  // có ngữ cảnh (đợt / hồ sơ): server dùng mẫu đợt đã ghim, không có thì mẫu gắn chung; 404 = chưa có mẫu V3 nào
  if (context || await boundV3(code)) {
    try {
      return await formTemplateApi.renderV3(code, data, context);
    } catch (e) {
      if ((e as { response?: { status?: number } })?.response?.status !== 404) throw e;
    }
  }
  // docxtemplater/pizzip load on demand; the blob URL is released once the docx is built.
  const { generateDocxBlobWithData } = await import("@/lib/docxExportHelper");
  const url = await formTemplateUrl(code, fallback ?? DEFAULT_TEMPLATE_URL[code]);
  try {
    return await generateDocxBlobWithData(url, data);
  } finally {
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);
  }
}

export async function exportForm(code: FormTemplateCode, data: Record<string, unknown>, fileName: string, fallback?: string, context?: SourceContext) {
  saveAs(await fillForm(code, data, fallback, context), fileName);
}
