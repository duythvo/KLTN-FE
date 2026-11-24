import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formTemplateApi } from "@/features/evaluation/formTemplates";
import { NO_SCHOOL } from "@/features/evaluation/schoolMode";
import { useDataCatalog } from "@/features/templateEditorV3/eesCatalog";

/** Chức năng gắn được vào đợt (khớp backend PeriodTemplateService.codes()). */
const PERIOD_TEMPLATE_CODES = ["MAU_01", "MAU_02", "MAU_06_CSTDCS", "MAU_03", "MAU_1_TO_TRINH", "MAU_2_BIEN_BAN",
  "MAU_4_TAP_THE_LDTT", "MAU_5_TAP_THE_LDXS", "MAU_07_DON_VI", ...(NO_SCHOOL ? [] : ["QD_KHEN_THUONG", "BIEN_BAN_HD_TRUONG"])];
const NONE = "__none__";

/**
 * Bước "Biểu mẫu" khi tạo đợt (giống đợt sáng kiến): mỗi chức năng chọn một mẫu V3 cùng loại trong thư viện, nhóm theo đối tượng.
 * Mặc định = mẫu đang gắn chung. Tạo đợt thì backend ghim phiên bản mới nhất — sửa mẫu ở thư viện sau đó không đổi mẫu của đợt.
 */
export function PeriodTemplatePicker({ value, onChange }: { value: Record<string, string>; onChange: (next: Record<string, string>) => void }) {
  const options = useQuery({ queryKey: ["ees-v3-options"], queryFn: formTemplateApi.v3Options });
  const bound = useQuery({ queryKey: ["ees-form-templates"], queryFn: formTemplateApi.list });
  const catalog = useDataCatalog();

  // mặc định: mẫu đang gắn chung của từng chức năng (chỉ điền ô chưa chọn)
  useEffect(() => {
    if (!bound.data) return;
    const defaults = Object.fromEntries(bound.data.filter((t) => t.v3TemplateId && PERIOD_TEMPLATE_CODES.includes(t.code) && !value[t.code])
      .map((t) => [t.code, t.v3TemplateId as string]));
    if (Object.keys(defaults).length) onChange({ ...value, ...defaults });
  }, [bound.data]); // eslint-disable-line react-hooks/exhaustive-deps

  if (options.isLoading || bound.isLoading) return <p role="status" className="text-sm text-slate-500">Đang tải biểu mẫu…</p>;
  if (options.isError || bound.isError) return <p role="alert" className="text-sm text-red-700">Không tải được danh sách biểu mẫu.</p>;

  const slot = (code: string) => catalog.data?.slots.find((s) => s.code === code);
  const name = (code: string) => slot(code)?.name ?? bound.data?.find((t) => t.code === code)?.name ?? code;
  const groups = [...new Set(PERIOD_TEMPLATE_CODES.map((c) => slot(c)?.audience ?? "Khác"))];
  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-600">
        Chọn mẫu cho từng chức năng. Tạo đợt thì đợt giữ đúng phiên bản mẫu lúc này — sửa mẫu ở thư viện sau đó không làm đổi mẫu của đợt.
        Chức năng không chọn mẫu V3 dùng mẫu mặc định.
      </p>
      {/* Mẫu bổ sung (loại EES:BO_SUNG): gắn tuỳ chọn; đối tượng của mẫu quyết định ai điền và ở trang nào */}
      {(() => {
        const extras = (options.data ?? []).filter((o) => (o.type ?? "").toUpperCase() === "EES:BO_SUNG");
        if (!extras.length) return null;
        return (
          <fieldset className="space-y-2 rounded-lg border border-slate-200 p-3">
            <legend className="px-1 text-xs font-semibold text-[#21409A]">Mẫu bổ sung</legend>
            <p className="text-xs text-slate-500">Viên chức điền khi kê khai, Chi bộ khi nhận xét, Đơn vị khi bình xét; nộp thì phải điền đủ.</p>
            {extras.map((o) => {
              const key = `BO_SUNG:${o.id}`;
              return (
                <label key={o.id} className="flex items-start gap-2 text-xs text-slate-700">
                  <input type="checkbox" className="mt-0.5" checked={!!value[key]} onChange={(e) => {
                    const next = { ...value };
                    if (e.target.checked) next[key] = o.id; else delete next[key];
                    onChange(next);
                  }} />
                  <span>{o.name}{o.version ? ` · phiên bản ${o.version}` : ""} <span className="text-slate-500">— {o.audience ?? "chưa chọn đối tượng"}</span></span>
                </label>
              );
            })}
          </fieldset>
        );
      })()}
      {groups.map((g) => (
        <fieldset key={g} className="space-y-2 rounded-lg border border-slate-200 p-3">
          <legend className="px-1 text-xs font-semibold text-[#21409A]">Đối tượng: {g}</legend>
          {PERIOD_TEMPLATE_CODES.filter((c) => (slot(c)?.audience ?? "Khác") === g).map((code) => {
            const choices = (options.data ?? []).filter((o) => (o.type ?? "").toUpperCase() === `EES:${code}`);
            const id = `period-template-${code}`;
            return (
              <div key={code} className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:gap-3">
                <Label htmlFor={id} className="text-xs font-medium text-slate-700">{name(code)}</Label>
                <Select value={value[code] || NONE} onValueChange={(v) => {
                  const next = { ...value };
                  if (v === NONE) delete next[code]; else next[code] = v;
                  onChange(next);
                }}>
                  <SelectTrigger id={id} className="h-8 w-full min-w-0 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent className="max-w-[calc(100vw-2rem)]">
                    <SelectItem value={NONE}>Mẫu mặc định (không dùng mẫu V3)</SelectItem>
                    {choices.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}{o.version ? ` · phiên bản ${o.version}` : ""}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            );
          })}
        </fieldset>
      ))}
    </div>
  );
}
