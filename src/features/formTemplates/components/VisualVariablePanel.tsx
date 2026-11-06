import type { RefObject } from "react";
import {
  Calendar,
  Edit2,
  FileText,
  FolderOpen,
  Hash,
  Lightbulb,
  List,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  Save,
  Table as TableIcon,
  Trash2,
  User,
  X,
} from "lucide-react";
import type { FieldSchema, MarkerFieldType } from "@/services/formTemplate.types";
import { MARKER_FIELD_TYPES } from "@/services/formTemplate.types";
import type { FieldCandidate, ScanResult } from "@/lib/docx-scan";
import { configuredName } from "@/lib/docx-scan/visual";
import type { VisualOccurrence } from "@/lib/docx-scan/visual";
import { Button } from "@/components/ui/button";
import { MarkerFieldConfiguration } from "./MarkerFieldConfiguration";

const inputClass =
  "w-full rounded border border-slate-300 bg-white p-2 text-sm focus:outline-2 focus:outline-[#21409A]";

export const USER_INFO_OPTIONS = [
  { key: "department", label: "Nơi công tác (Khoa/Viện)" },
  { key: "fullName", label: "Họ và tên" },
  { key: "dateOfBirth", label: "Ngày sinh" },
  { key: "position", label: "Chức danh" },
  { key: "qualification", label: "Trình độ chuyên môn" },
  { key: "email", label: "Email" },
] as const;

export const INNOVATION_INFO_OPTIONS = [
  { key: "innovationName", label: "Tên sáng kiến" },
  { key: "fieldOfApplication", label: "Lĩnh vực áp dụng" },
  { key: "investor", label: "Chủ đầu tư tạo ra sáng kiến" },
] as const;

interface Props {
  scan: ScanResult;
  fields: FieldCandidate[];
  active?: FieldCandidate;
  ignored: Set<string>;
  collapsed: boolean;
  onCollapse: () => void;
  onSelect: (id: string) => void;
  onEdit: (fields: FieldCandidate[]) => void;
  onChange: (id: string, patch: Partial<FieldSchema>) => void;
  onIgnore: (id: string) => void;
  onError: (error: string) => void;
  labelRef: RefObject<HTMLInputElement | null>;
  moving: VisualOccurrence | null;
  onMoving: (value: VisualOccurrence | null) => void;
}

export function VisualVariablePanel({
  scan: _scan,
  fields,
  active,
  ignored,
  collapsed,
  onCollapse,
  onSelect,
  onEdit,
  onChange,
  onIgnore,
  onError: _onError,
  labelRef,
  moving,
  onMoving,
}: Props) {
  const change = (patch: Partial<FieldSchema>) => {
    if (active) onChange(active.id, patch);
  };

  const getFieldCategoryAndKey = (field: FieldSchema) => {
    if (field.smartType === "user_data") return "smart_user";
    if (field.smartType === "innovation_data") return "smart_innovation";
    if (field.smartType === "academic_year") return "smart_year";
    if (field.smartType === "date_place") return "smart_date_place";
    if (field.smartType === "contribution") return "smart_contribution";
    if (field.smartType === "reference") return "smart_reference";
    return field.type;
  };

  const handleCategorySelect = (val: string) => {
    if (val === "smart_user") {
      change({
        type: "text",
        smartType: "user_data",
        userFieldKey: active?.field.userFieldKey || "department",
      });
    } else if (val === "smart_innovation") {
      change({
        type: "text",
        smartType: "innovation_data",
        userFieldKey: active?.field.userFieldKey || "innovationName",
      });
    } else if (val === "smart_year") {
      change({ type: "text", smartType: "academic_year" });
    } else if (val === "smart_date_place") {
      change({ type: "text", smartType: "date_place" });
    } else if (val === "smart_contribution") {
      change({ type: "number", smartType: "contribution" });
    } else if (val === "smart_reference") {
      change({ type: "text", smartType: "reference" });
    } else {
      const type = val as MarkerFieldType;
      change({
        type,
        smartType: undefined,
        userFieldKey: undefined,
        ...(!["signature", "image"].includes(type) ? { signature: undefined } : {}),
        ...(!["radio", "select", "checkbox"].includes(type)
          ? { options: undefined, optionKeys: undefined }
          : {}),
        ...(!["date", "number", "currency"].includes(type) ? { format: undefined } : {}),
        ...(!["signature", "image", "table"].includes(type)
          ? { textStyle: active?.field.textStyle ?? { fontSizePt: 13, lineSpacing: 1.15 } }
          : { textStyle: undefined }),
      });
    }
  };

  const getFieldTypeBadge = (field: FieldSchema) => {
    if (field.smartType === "user_data") {
      return { tag: "USER_DATA", bg: "bg-red-50 text-red-700 border-red-200", icon: User };
    }
    if (field.smartType === "innovation_data") {
      return { tag: "INNOVATION_DATA", bg: "bg-amber-50 text-amber-700 border-amber-200", icon: Lightbulb };
    }
    if (field.type === "table") {
      return { tag: "TABLE", bg: "bg-purple-50 text-purple-700 border-purple-200", icon: TableIcon };
    }
    if (field.type === "signature" || field.type === "image") {
      return { tag: "SIGNATURE", bg: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: PenTool };
    }
    if (field.type === "date") {
      return { tag: "DATE", bg: "bg-teal-50 text-teal-700 border-teal-200", icon: Calendar };
    }
    if (field.type === "file") {
      return { tag: "FILE", bg: "bg-orange-50 text-orange-700 border-orange-200", icon: FolderOpen };
    }
    if (field.type === "number" || field.type === "currency") {
      return { tag: "NUMBER", bg: "bg-blue-50 text-blue-700 border-blue-200", icon: Hash };
    }
    return { tag: "TEXT", bg: "bg-blue-50 text-blue-700 border-blue-200", icon: FileText };
  };

  const acceptedCount = fields.filter((f) => !ignored.has(f.id)).length;

  return (
    <aside aria-label="Cấu hình biến" className="min-w-0 rounded border border-slate-200 bg-white lg:sticky lg:top-4 shadow-xs">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 p-3 bg-slate-50/50">
        <div className="flex items-center gap-2">
          <List className="size-4 text-[#21409A]" />
          <h2 className={`font-semibold text-slate-800 ${collapsed ? "sr-only" : "text-sm md:text-base"}`}>
            Danh sách thuộc tính
          </h2>
          <span className="inline-flex items-center justify-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-[#21409A]">
            {acceptedCount}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={collapsed ? "Mở cấu hình biến" : "Thu gọn cấu hình biến"}
          onClick={onCollapse}
          className="size-8"
        >
          {collapsed ? <PanelRightOpen className="size-4" /> : <PanelRightClose className="size-4" />}
        </Button>
      </div>

      {!collapsed && (
        <div className="max-h-[78vh] space-y-4 overflow-y-auto p-3">
          {/* Form Chỉnh Sửa Field (Hình 2 & 5) */}
          {active && (
            <section
              id={`candidate-${active.field.name}`}
              aria-label="Chỉnh Sửa Field"
              className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 shadow-2xs transition-all"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 text-sm">
                  <Edit2 className="size-4 text-[#21409A]" />
                  <span>Chỉnh Sửa Field</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelect("")}
                  className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  title="Đóng form chỉnh sửa"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Label hiển thị */}
              <label className="block text-xs font-medium text-slate-700">
                Label hiển thị
                <input
                  aria-label="Tên trong form điền"
                  ref={labelRef}
                  className={`mt-1 ${inputClass}`}
                  value={active.field.label}
                  onChange={(e) => change({ label: e.target.value })}
                  placeholder="VD: Khoa/Viện"
                />
              </label>

              {/* Loại field (Hình 6: Phân nhóm Trường Cơ Bản & Trường Thông Minh) */}
              <label className="block text-xs font-medium text-slate-700">
                Loại field
                <select
                  aria-label="Loại field"
                  className={`mt-1 ${inputClass}`}
                  value={getFieldCategoryAndKey(active.field)}
                  onChange={(e) => handleCategorySelect(e.target.value)}
                >
                  <optgroup label="Trường Cơ Bản">
                    <option value="text">Text</option>
                    <option value="textarea">Long Text</option>
                    <option value="number">Number</option>
                    <option value="date">Date</option>
                    <option value="select">Dropdown</option>
                    <option value="radio">Radio</option>
                    <option value="checkbox">Checkbox</option>
                    <option value="file">File</option>
                  </optgroup>
                  <optgroup label="Trường Thông Minh">
                    <option value="smart_year">Năm học</option>
                    <option value="smart_date_place">Địa điểm, Ngày tháng năm</option>
                    <option value="smart_contribution">Trường Đóng Góp</option>
                    <option value="smart_reference">Tham chiếu từ mẫu khác</option>
                    <option value="smart_innovation">Dữ liệu sáng kiến</option>
                    <option value="signature">Chữ Ký</option>
                    <option value="smart_user">Dữ liệu người dùng</option>
                    {active.field.type === "table" && <option value="table">Bảng dữ liệu</option>}
                  </optgroup>
                </select>
              </label>

              {/* Sub-dropdown khi chọn Dữ liệu người dùng (Hình 5) */}
              {active.field.smartType === "user_data" && (
                <label className="block text-xs font-medium text-slate-700">
                  Lấy thông tin nào của người dùng?
                  <select
                    className={`mt-1 ${inputClass}`}
                    value={active.field.userFieldKey || "department"}
                    onChange={(e) => change({ userFieldKey: e.target.value })}
                  >
                    {USER_INFO_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {/* Sub-dropdown khi chọn Dữ liệu sáng kiến */}
              {active.field.smartType === "innovation_data" && (
                <label className="block text-xs font-medium text-slate-700">
                  Lấy thông tin nào của sáng kiến?
                  <select
                    className={`mt-1 ${inputClass}`}
                    value={active.field.userFieldKey || "innovationName"}
                    onChange={(e) => change({ userFieldKey: e.target.value })}
                  >
                    {INNOVATION_INFO_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {/* Mã biến */}
              <label className="block text-xs font-medium text-slate-700">
                Mã biến (trong Word)
                <input
                  aria-label={`Tên biến ${active.id}`}
                  className={`mt-1 font-mono text-xs ${inputClass}`}
                  value={active.field.name}
                  onChange={(e) => change({ name: e.target.value })}
                  onBlur={() => {
                    const name = configuredName(
                      active.field.name,
                      new Set(fields.filter((f) => f.id !== active.id).map((f) => f.field.name))
                    );
                    if (name !== active.field.name) change({ name });
                  }}
                />
              </label>

              {/* Bắt buộc Checkbox */}
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  className="size-4 rounded border-slate-300 text-[#21409A] focus:ring-[#21409A]"
                  checked={!!active.field.required}
                  onChange={(e) => change({ required: e.target.checked })}
                />
                Trường bắt buộc
              </label>

              {/* Options for Select/Radio/Checkbox */}
              {["select", "radio", "checkbox"].includes(active.field.type) && !active.field.smartType && (
                <label className="block text-xs font-medium text-slate-700">
                  Lựa chọn (mỗi dòng một giá trị)
                  <textarea
                    className={`mt-1 ${inputClass}`}
                    rows={3}
                    value={active.field.options?.join("\n") ?? ""}
                    onChange={(e) => change({ options: e.target.value.split("\n").filter(Boolean) })}
                  />
                </label>
              )}

              {/* Signature width & alignment */}
              {["signature", "image"].includes(active.field.type) && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Độ rộng ảnh/chữ ký (pt)
                    <input
                      type="number"
                      min="1"
                      max="2000"
                      className={`mt-1 ${inputClass}`}
                      value={active.field.signature?.widthPt ?? 120}
                      onChange={(e) =>
                        change({ signature: { ...active.field.signature, widthPt: Number(e.target.value) } })
                      }
                    />
                  </label>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Căn chỉnh vị trí</label>
                    <div className="grid grid-cols-3 gap-1 rounded border border-slate-200 bg-slate-50 p-1">
                      {(["left", "center", "right"] as const).map((align) => (
                        <button
                          key={align}
                          type="button"
                          className={`rounded py-1 text-xs font-medium transition-colors ${
                            (active.field.signature?.align ?? "center") === align
                              ? "bg-[#21409A] text-white shadow-2xs"
                              : "text-slate-700 hover:bg-slate-200/70"
                          }`}
                          onClick={() => change({ signature: { ...active.field.signature, align } })}
                        >
                          {align === "left" ? "Căn trái" : align === "center" ? "Căn giữa" : "Căn phải"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Table Columns Editor */}
              {active.field.type === "table" && active.field.columns && (
                <div className="space-y-2 rounded border border-purple-200 bg-purple-50/40 p-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-purple-900">
                    <span>Các cột của bảng ({active.field.columns.length})</span>
                  </div>
                  {active.field.columns.map((column, index) => (
                    <div key={column.name} className="space-y-1 rounded border border-purple-200 bg-white p-2 text-xs">
                      <div className="flex items-center justify-between font-medium">
                        <span className="truncate max-w-[180px]">{column.label}</span>
                        <span className="text-[10px] text-slate-500 font-mono">[{column.name}]</span>
                      </div>
                      <select
                        className={`text-xs p-1.5 ${inputClass}`}
                        value={column.type}
                        onChange={(e) =>
                          change({
                            columns: active.field.columns!.map((col, i) =>
                              i === index ? { ...col, type: e.target.value as MarkerFieldType } : col
                            ),
                          })
                        }
                      >
                        {MARKER_FIELD_TYPES.filter((t) => !["table", "signature"].includes(t)).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}

              <MarkerFieldConfiguration field={active.field} onChange={change} />

              {/* Action Buttons: [Cập Nhật Field] và [Hủy] (Hình 2) */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                <Button
                  type="button"
                  size="sm"
                  className="bg-[#21409A] hover:bg-[#1a347d] text-white flex-1 text-xs font-semibold"
                  onClick={() => onSelect("")}
                >
                  <Save className="size-3.5 mr-1" />
                  Cập Nhật Field
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => onSelect("")}
                >
                  Hủy
                </Button>
              </div>

              {/* Sub actions */}
              <div className="flex flex-wrap items-center justify-between gap-1 pt-1 text-xs">
                <button
                  type="button"
                  className="text-xs text-slate-500 hover:text-slate-800 underline"
                  onClick={() => onIgnore(active.id)}
                >
                  {ignored.has(active.id) ? "Khôi phục" : "Bỏ qua trường này"}
                </button>
                {active.field.type !== "table" && active.bindings.length > 0 && (
                  <button
                    type="button"
                    className="text-xs text-blue-600 hover:text-blue-800 underline"
                    onClick={() => onMoving(moving ? null : { fieldId: active.id, bindingIndex: 0 })}
                  >
                    {moving ? "Hủy di chuyển" : "Đặt lại vị trí"}
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Danh sách thuộc tính Cards (Hình 1 & 2) */}
          <div className="space-y-2">
            <ul aria-label="Danh sách thuộc tính" className="space-y-2">
              {fields.map((c) => {
                const isSelected = active?.id === c.id;
                const { tag, bg, icon: BadgeIcon } = getFieldTypeBadge(c.field);
                const isTable = c.field.type === "table";

                return (
                  <li
                    key={c.id}
                    className={`rounded-lg border bg-white p-3 shadow-2xs transition-all duration-150 ${
                      isSelected
                        ? "border-[#21409A] ring-1 ring-[#21409A]/40 bg-blue-50/20"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                    } ${ignored.has(c.id) ? "opacity-50" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <div className="mt-0.5 rounded p-1 bg-slate-100 text-slate-700 shrink-0">
                          <BadgeIcon className="size-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="text-left font-medium text-slate-900 text-sm hover:text-[#21409A] block truncate max-w-full"
                            onClick={() => {
                              onSelect(c.id);
                              onMoving(null);
                            }}
                            title={c.field.label}
                          >
                            {c.field.label}
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <span
                              className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold border ${bg}`}
                            >
                              {tag}
                            </span>
                            {c.field.required && (
                              <span className="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                                Bắt buộc
                              </span>
                            )}
                            {isTable && (
                              <span className="text-[10px] text-slate-500 font-medium">
                                &gt; {c.field.columns?.length || 0} cột · 1-100 hàng
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Edit / Trash Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Sửa biến ${c.field.name}`}
                          className={`rounded p-1.5 transition-colors ${
                            isSelected
                              ? "bg-blue-100 text-[#21409A]"
                              : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          }`}
                          onClick={() => {
                            onSelect(c.id);
                            onMoving(null);
                          }}
                          title="Sửa cấu hình"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Xóa biến ${c.field.name}`}
                          className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          onClick={() => onEdit(fields.filter((f) => f.id !== c.id))}
                          title="Xóa biến này"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {!fields.length && (
              <p className="text-center py-6 text-xs text-slate-500">
                Bôi đen chữ hoặc quét bảng trên tài liệu Word để tạo thuộc tính.
              </p>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
