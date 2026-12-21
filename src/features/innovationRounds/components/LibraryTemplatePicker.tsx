import { PageLoading } from "@/components/common/PageLoading";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormTemplateCard } from "@/features/formTemplates/components/FormTemplateCard";
import { AUDIENCES } from "@/features/templateEditorV3/templateMeta";
import { TEMPLATE_MESSAGES as M } from "@/constants/messages";
import type { FormTemplateListResponse } from "@/services/formTemplate.types";
import { filterTemplates } from "../templateFilter";

/** Thanh lọc biểu mẫu: từ khóa và đối tượng. */
export function TemplateFilters({
  keyword,
  onKeyword,
  audience,
  onAudience,
  audiences = AUDIENCES,
}: {
  keyword: string;
  onKeyword: (value: string) => void;
  audience: string;
  onAudience: (value: string) => void;
  /** đối tượng của module (đánh giá viên chức: nhóm người dùng theo giai đoạn) */
  audiences?: readonly string[];
}) {
  return (
    <DataTableToolbar
      searchValue={keyword}
      onSearch={onKeyword}
      searchPlaceholder="Tìm tên hoặc loại mẫu…"
      hasActiveFilters={!!keyword || audience !== "ALL"}
      onReset={() => {
        onKeyword("");
        onAudience("ALL");
      }}
      filters={
        <Select value={audience} onValueChange={onAudience}>
          <SelectTrigger aria-label="Lọc đối tượng" className="h-9 w-full bg-white text-sm lg:w-64">
            <SelectValue placeholder="Đối tượng" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả đối tượng</SelectItem>
            {audiences.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    />
  );
}

/** Lưới thẻ biểu mẫu kèm trạng thái đang tải / lỗi / rỗng. */
export function TemplateGrid({
  templates,
  loading,
  error,
  empty,
  actions,
}: {
  templates: FormTemplateListResponse[];
  loading?: boolean;
  error?: boolean;
  empty: ReactNode;
  actions: (template: FormTemplateListResponse) => ReactNode;
}) {
  if (loading) return <PageLoading />;
  if (error)
    return (
      <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        {M.loadFailed}
      </p>
    );
  if (!templates.length)
    return (
      <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
        {empty}
      </div>
    );
  return (
    <div className="grid grid-cols-1 gap-3">
      {templates.map((template) => (
        <FormTemplateCard key={template.id} template={template} actions={actions(template)} />
      ))}
    </div>
  );
}

/** Biểu mẫu thư viện có tìm kiếm, lọc theo đối tượng và ô chọn cho từng mẫu (chọn được nhiều mẫu một lúc). */
export function LibraryTemplatePicker({
  templates,
  loading,
  error,
  selected,
  onToggle,
  onSelectAll,
  disabled,
  empty,
  audiences,
}: {
  templates: FormTemplateListResponse[];
  loading?: boolean;
  error?: boolean;
  selected: string[];
  onToggle: (id: string) => void;
  disabled?: boolean;
  empty?: ReactNode;
  /** chọn / bỏ chọn cùng lúc các mẫu đang hiện (theo bộ lọc) */
  onSelectAll?: (ids: string[], checked: boolean) => void;
  /** đối tượng để lọc (mặc định: đối tượng của sáng kiến) */
  audiences?: readonly string[];
}) {
  const [keyword, setKeyword] = useState("");
  const [audience, setAudience] = useState("ALL");
  const visible = filterTemplates(templates, keyword, audience);
  return (
    <div className="space-y-3">
      <TemplateFilters
        keyword={keyword}
        onKeyword={setKeyword}
        audience={audience}
        onAudience={setAudience}
        audiences={audiences}
      />
      {onSelectAll && !loading && !error && visible.length > 0 && (
        <SelectAllBox ids={visible.map((t) => t.id)} selected={selected} disabled={disabled} onChange={onSelectAll} />
      )}
      <TemplateGrid
        templates={visible}
        loading={loading}
        error={error}
        empty={templates.length ? M.noMatches : (empty ?? M.emptyLibrary)}
        actions={(template) => {
          const checked = selected.includes(template.id);
          return (
            <label
              className={`flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors ${
                checked
                  ? "border-[#21409A] bg-blue-50 text-[#21409A]"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <input
                type="checkbox"
                className="size-4 accent-[#21409A]"
                checked={checked}
                disabled={disabled}
                onChange={() => onToggle(template.id)}
                aria-label={`Chọn mẫu ${template.name}`}
              />
              {checked ? "Đã chọn" : "Chọn"}
            </label>
          );
        }}
      />
    </div>
  );
}

/** Ô "Chọn tất cả" cho các mẫu đang hiện; chọn một phần thì ở trạng thái gạch ngang. */
function SelectAllBox({
  ids,
  selected,
  disabled,
  onChange,
}: {
  ids: string[];
  selected: string[];
  disabled?: boolean;
  onChange: (ids: string[], checked: boolean) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const count = ids.filter((id) => selected.includes(id)).length;
  const all = count === ids.length;
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = count > 0 && !all;
  }, [count, all]);
  return (
    <label className="flex w-fit cursor-pointer items-center gap-2 px-1 text-sm font-medium text-slate-700">
      <input
        ref={ref}
        type="checkbox"
        className="size-4 accent-[#21409A]"
        checked={all}
        disabled={disabled}
        onChange={() => onChange(ids, !all)}
        aria-label="Chọn tất cả mẫu đang hiện"
      />
      Chọn tất cả ({ids.length})
    </label>
  );
}
