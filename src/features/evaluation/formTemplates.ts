import { saveAs } from "file-saver";
import { apiClient } from "@/lib/axios";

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

export interface V3Field { name: string; label?: string; type?: string; columns?: V3Field[] | null }
export interface V3Option { id: string; name: string; version?: number; fields: V3Field[] }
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
  /** Điền bằng mẫu V3 đang gắn (server). */
  renderV3: async (code: FormTemplateCode, values: Record<string, unknown>) =>
    (await apiClient.post<Blob>(`${BASE}/${code}/render`, { values }, { responseType: "blob", timeout: 60_000 })).data,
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
export async function fillForm(code: FormTemplateCode, data: Record<string, unknown>, fallback?: string): Promise<Blob> {
  if (await boundV3(code)) return formTemplateApi.renderV3(code, data);
  // docxtemplater/pizzip load on demand; the blob URL is released once the docx is built.
  const { generateDocxBlobWithData } = await import("@/lib/docxExportHelper");
  const url = await formTemplateUrl(code, fallback ?? DEFAULT_TEMPLATE_URL[code]);
  try {
    return await generateDocxBlobWithData(url, data);
  } finally {
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);
  }
}

export async function exportForm(code: FormTemplateCode, data: Record<string, unknown>, fileName: string, fallback?: string) {
  saveAs(await fillForm(code, data, fallback), fileName);
}
