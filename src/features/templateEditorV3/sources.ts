/**
 * "Trường thông minh": nơi form điền lấy giá trị mặc định của biến.
 * Lưu trên FieldSchema dạng smartType + userFieldKey (KLTN-BE MarkerTemplateValidator.SOURCE_KEYS kiểm tra).
 * Người điền vẫn sửa được giá trị điền sẵn.
 */
import type { FieldSchema, MarkerFieldType } from "@/services/formTemplate.types";
import { variableKey } from "@/lib/variableNames";

/** Loại nguồn "trường thông minh". */
export type SmartType = "user_data" | "innovation_data" | "academic_year" | "current_date";

/** Nhãn các loại nguồn. */
export const SOURCE_LABELS: Record<SmartType, string> = {
  user_data: "Dữ liệu người dùng",
  innovation_data: "Dữ liệu sáng kiến",
  academic_year: "Năm học hiện tại",
  current_date: "Ngày hiện tại",
};

/** Các thuộc tính người dùng chọn được làm nguồn. */
export const USER_KEYS = [
  { key: "fullName", label: "Họ và tên", type: "text" },
  { key: "departmentName", label: "Đơn vị công tác (Khoa/Viện)", type: "text" },
  { key: "email", label: "Email", type: "email" },
  { key: "phoneNumber", label: "Số điện thoại", type: "tel" },
  { key: "personalId", label: "Mã số cán bộ", type: "text" },
] as const satisfies readonly { key: string; label: string; type: MarkerFieldType }[];

/** Các cột của bảng có dòng là tác giả của sáng kiến (nguồn kind "authors"); giống KLTN-BE AUTHOR_KEYS. */
export const AUTHOR_KEYS = [
  { key: "sequence", label: "Số thứ tự", type: "number" },
  { key: "fullName", label: "Họ và tên", type: "text" },
  { key: "role", label: "Vai trò (Tác giả chính / Đồng tác giả)", type: "text" },
  { key: "departmentName", label: "Đơn vị / Nơi công tác", type: "text" },
  { key: "email", label: "Email", type: "text" },
  { key: "phoneNumber", label: "Số điện thoại", type: "text" },
  { key: "personalId", label: "Mã số cán bộ", type: "text" },
  { key: "contactInfo", label: "Thông tin liên hệ (đồng tác giả)", type: "text" },
] as const satisfies readonly { key: string; label: string; type: MarkerFieldType }[];

/** Các thuộc tính sáng kiến chọn được làm nguồn (điền sẵn). */
export const INNOVATION_KEYS = [
  { key: "innovationName", label: "Tên sáng kiến", type: "textarea" },
] as const satisfies readonly { key: string; label: string; type: MarkerFieldType }[];

/** Các kiểu trường có thể điền sẵn từ nguồn. */
export const SOURCE_TYPES: MarkerFieldType[] = [
  "text",
  "textarea",
  "date",
  "number",
  "currency",
  "tel",
  "email",
  "idNumber",
];

/** Dữ liệu dùng để điền sẵn (người dùng, sáng kiến, ngày hôm nay). */
export interface PrefillContext {
  user?: {
    fullName?: string;
    departmentName?: string;
    email?: string;
    phoneNumber?: string;
    personalId?: string;
  } | null;
  innovation?: {
    innovationName?: string;
    isScore?: boolean;
    coInnovations?: import("@/services/innovation.types").InnovationCoInnovationRequest[];
  } | null;
  today?: Date;
}

/** Năm học ở Việt Nam bắt đầu tháng 8/9: tháng 11/2026 → "2026-2027", tháng 3/2027 → "2026-2027". */
export function academicYear(today = new Date()): string {
  const y = today.getFullYear();
  return today.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Giá trị điền sẵn của trường theo nguồn đã cấu hình. */
export function prefillValue(field: FieldSchema, ctx: PrefillContext): string | undefined {
  const today = ctx.today ?? new Date();
  switch (field.smartType as SmartType | undefined) {
    case "user_data":
      return ctx.user?.[field.userFieldKey as keyof NonNullable<PrefillContext["user"]>] || undefined;
    case "innovation_data":
      return ctx.innovation?.innovationName || undefined;
    case "academic_year":
      return academicYear(today);
    case "current_date":
      return iso(today);
    default:
      return undefined;
  }
}

/** Điền các giá trị trống từ nguồn đã cấu hình; giá trị người dùng (hoặc văn bản đã lưu) đã có thì được giữ. */
export function prefillValues(
  fields: FieldSchema[],
  ctx: PrefillContext,
  current: Record<string, unknown> = {},
): Record<string, unknown> {
  const out = { ...current };
  for (const field of fields) {
    const existing = current[field.name];
    if (field.type === "repeat") {
      const items = Array.isArray(existing) ? existing : [{}];
      out[field.name] = items.map((item) =>
        prefillValues(
          field.columns ?? [],
          ctx,
          item && typeof item === "object" && !Array.isArray(item) ? (item as Record<string, unknown>) : {},
        ),
      );
      continue;
    }
    if (existing != null && existing !== "") continue;
    const value = prefillValue(field, ctx);
    if (value !== undefined) out[field.name] = value;
  }
  return out;
}

/** Kiểu trường mà nguồn đòi hỏi (nguồn ngày cần trường ngày, nguồn e-mail cần trường e-mail…). */
export function typeForSource(
  smartType: SmartType,
  userFieldKey: string | undefined,
  current: MarkerFieldType,
): MarkerFieldType {
  if (smartType === "current_date") return "date";
  if (smartType === "academic_year") return "text";
  const all = [...USER_KEYS, ...INNOVATION_KEYS] as readonly { key: string; type: MarkerFieldType }[];
  const implied = all.find((k) => k.key === userFieldKey)?.type;
  if (implied && implied !== "text") return implied;
  return ["text", "textarea"].includes(current) ? current : "text";
}

/** Guesses a source from a swept label ("Họ và tên" → user's full name, "Năm học" → current school year). */
export function suggestSource(label: string): Pick<FieldSchema, "smartType" | "userFieldKey"> | null {
  const k = `_${variableKey(label, 6)}_`;
  if (/_nam_hoc_/.test(k)) return { smartType: "academic_year" };
  if (/_ten_sang_kien_/.test(k)) return { smartType: "innovation_data", userFieldKey: "innovationName" };
  if (/_ho_va_ten_|_ho_ten_/.test(k)) return { smartType: "user_data", userFieldKey: "fullName" };
  if (/_don_vi_|_khoa_vien_|_noi_cong_tac_/.test(k)) return { smartType: "user_data", userFieldKey: "departmentName" };
  if (/_email_|_thu_dien_tu_/.test(k)) return { smartType: "user_data", userFieldKey: "email" };
  if (/_dien_thoai_|_so_dt_|_sdt_/.test(k)) return { smartType: "user_data", userFieldKey: "phoneNumber" };
  return null;
}

/** Nhãn nguồn dữ liệu của trường (null nếu không có nguồn). */
export function sourceLabel(field: FieldSchema): string | null {
  if (field.source)
    return {
      innovation: "Dữ liệu sáng kiến",
      user: "Dữ liệu người dùng",
      reference: "Tham chiếu mẫu",
      score: "Điểm HĐ Khoa",
      innovations: "Danh sách sáng kiến",
      system: "Dữ liệu hệ thống",
      authors: "Tác giả của sáng kiến",
      author: `Tác giả · ${AUTHOR_KEYS.find((k) => k.key === field.source?.key)?.label ?? ""}`,
    }[field.source.kind];
  const smart = field.smartType as SmartType | undefined;
  if (!smart || !(smart in SOURCE_LABELS)) return null;
  const key = [...USER_KEYS, ...INNOVATION_KEYS].find((k) => k.key === field.userFieldKey);
  return key ? `${SOURCE_LABELS[smart]} · ${key.label}` : SOURCE_LABELS[smart];
}
