import type { FieldSchema } from "@/services/formTemplate.types";

export const REGEX_PRESETS = [
  { label: "Tùy chỉnh (nhập tự do)", value: "" },
  { label: "Họ và tên (chỉ chữ)", value: "^[a-zA-ZÀ-ỹ\\s]+$" },
  { label: "Email", value: "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$" },
  { label: "Số điện thoại VN", value: "^(0|\\+84)[3|5|7|8|9][0-9]{8}$" },
  { label: "Số CCCD/CMND (9 - 12 số)", value: "^[0-9]{9,12}$" },
  { label: "Số nguyên dương", value: "^[1-9][0-9]*$" },
  { label: "Tỷ lệ phần trăm (0 - 100)", value: "^(100(\\.0+)?|[0-9]{1,2}(\\.[0-9]+)?)$" },
  { label: "Mã số / Ký hiệu", value: "^[a-zA-Z0-9_-]+$" },
] as const;

interface Props { field: FieldSchema; onChange: (patch: Partial<FieldSchema>) => void; column?: boolean }
const inputClass = "mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm focus:outline-2 focus:outline-[#21409A]";

export function MarkerFieldConfiguration({ field, onChange, column }: Props) {
  const matchedPreset = REGEX_PRESETS.find(p => p.value && p.value === field.pattern);

  return (
    <div className="space-y-3">
      {column && (
        <>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              className="size-4 rounded border-slate-300 text-[#21409A] focus:ring-[#21409A]"
              checked={!!field.required}
              onChange={e => onChange({ required: e.target.checked })}
            />
            Bắt buộc nhập cột này
          </label>
          {["radio", "select", "checkbox"].includes(field.type) && (
            <label className="block text-xs font-medium text-slate-700">
              Lựa chọn của cột (mỗi dòng một giá trị)
              <textarea
                className={inputClass}
                rows={3}
                value={field.options?.join("\n") ?? ""}
                onChange={e => onChange({ options: e.target.value.split("\n").filter(Boolean) })}
              />
            </label>
          )}
        </>
      )}

      {/* Regex Pattern with Presets */}
      {["text", "textarea", "tel", "email", "idNumber", "number", "currency"].includes(field.type) && (
        <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/50 p-2.5">
          <label className="block text-xs font-semibold text-slate-800">
            Mẫu kiểm tra dữ liệu (Regex)
          </label>
          <select
            className={`text-xs ${inputClass}`}
            value={matchedPreset ? matchedPreset.value : (field.pattern ? "custom" : "")}
            onChange={e => {
              if (e.target.value !== "custom") {
                onChange({ pattern: e.target.value || undefined });
              }
            }}
          >
            {REGEX_PRESETS.map(p => (
              <option key={p.label} value={p.value}>
                {p.label}
              </option>
            ))}
            {!matchedPreset && field.pattern && <option value="custom">Mẫu tự nhập</option>}
          </select>
          <input
            className={`font-mono text-xs ${inputClass}`}
            placeholder="VD: ^[0-9]{10}$"
            value={field.pattern ?? ""}
            onChange={e => onChange({ pattern: e.target.value || undefined })}
          />
        </div>
      )}

      {["date", "number", "currency"].includes(field.type) && (
        <label className="block text-xs font-medium text-slate-700">
          Định dạng khi xuất Word
          <input
            className={inputClass}
            placeholder={field.type === "date" ? "dd/MM/yyyy" : "#,##0.##"}
            value={field.format ?? ""}
            onChange={e => onChange({ format: e.target.value || undefined })}
          />
        </label>
      )}

      {["signature", "image"].includes(field.type) && (
        <label className="block text-xs font-medium text-slate-700">
          Căn ảnh/chữ ký
          <select
            className={inputClass}
            value={field.signature?.align ?? ""}
            onChange={e =>
              onChange({
                signature: {
                  ...field.signature,
                  align: e.target.value ? (e.target.value as "left" | "center" | "right") : undefined,
                },
              })
            }
          >
            <option value="">Theo đoạn văn trong Word</option>
            <option value="left">Trái</option>
            <option value="center">Giữa</option>
            <option value="right">Phải</option>
          </select>
        </label>
      )}
    </div>
  );
}
