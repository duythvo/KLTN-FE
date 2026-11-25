import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formTemplateApi } from "@/features/evaluation/formTemplates";
import { formTemplateApi as libraryApi } from "@/features/formTemplates/api";
import { useDataCatalog } from "@/features/templateEditorV3/eesCatalog";
import { EVALUATION_STAGES } from "@/features/evaluation/stages";
import { PERIOD_PHASES, REQUIRED_TEMPLATE_CODES, SUPPLEMENT_PREFIX } from "@/features/evaluation/periodTemplateRules";

const codeOf = (type?: string | null) => (type ?? "").toUpperCase().replace(/^EES:/, "");

/**
 * Bước "Biểu mẫu" khi tạo đợt — theo giai đoạn: mỗi giai đoạn có các mẫu bắt buộc (một ô cho mỗi chức năng, chỉ chọn mẫu
 * đúng loại) và có thể thêm mẫu bổ sung (do đối tượng của giai đoạn điền). Ô bắt buộc chọn sẵn mẫu "Đang dùng".
 * value: mã chức năng → id mẫu; mẫu bổ sung "BO_SUNG:<id>" → id. Tạo đợt thì backend ghim phiên bản mới nhất của mẫu đã chọn.
 */
export function PeriodTemplatePicker({ value, onChange }: { value: Record<string, string>; onChange: (next: Record<string, string>) => void }) {
  const library = useQuery({
    queryKey: ["ees-library-templates"],
    queryFn: async () => ((await libraryApi.getAll()).data.result ?? []).filter((t) =>
      (t.templateType ?? "").toUpperCase().startsWith("EES:") && t.isLibraryTemplate !== false && (t.engineVersion ?? "v3") === "v3"),
  });
  const bound = useQuery({ queryKey: ["ees-form-templates"], queryFn: formTemplateApi.list });
  const catalog = useDataCatalog();

  // chọn sẵn mẫu "Đang dùng" cho ô bắt buộc còn trống
  useEffect(() => {
    if (!bound.data) return;
    const defaults = Object.fromEntries(bound.data.filter((t) => t.v3TemplateId && REQUIRED_TEMPLATE_CODES.includes(t.code) && !value[t.code])
      .map((t) => [t.code, t.v3TemplateId as string]));
    if (Object.keys(defaults).length) onChange({ ...value, ...defaults });
  }, [bound.data]); // eslint-disable-line react-hooks/exhaustive-deps

  if (library.isLoading || bound.isLoading) return <p role="status" className="text-sm text-slate-500">Đang tải biểu mẫu…</p>;
  if (library.isError || bound.isError) return <p role="alert" className="text-sm text-red-700">Không tải được thư viện biểu mẫu.</p>;

  const templates = library.data ?? [];
  const inUse = new Set((bound.data ?? []).map((t) => t.v3TemplateId).filter(Boolean));
  const functionName = (code: string) => catalog.data?.slots.find((s) => s.code === code)?.name ?? bound.data?.find((t) => t.code === code)?.name ?? code;
  const set = (key: string, id?: string) => {
    const next = { ...value };
    if (id) next[key] = id; else delete next[key];
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-700">
        Mỗi giai đoạn chọn đủ các mẫu bắt buộc (chỉ liệt kê mẫu đúng loại) và có thể thêm mẫu bổ sung. Tạo đợt thì đợt giữ đúng phiên bản
        mẫu lúc này — sửa mẫu ở thư viện sau đó không làm đổi mẫu của đợt.
      </p>
      {PERIOD_PHASES.map((phase, i) => {
        const chosen = phase.codes.filter((c) => value[c]).length;
        const ok = chosen === phase.codes.length;
        const extras = Object.keys(value).filter((k) => k.startsWith(SUPPLEMENT_PREFIX)
          && templates.find((t) => t.id === value[k])?.targetAudience === phase.audience);
        const addable = templates.filter((t) => codeOf(t.templateType) === "BO_SUNG" && t.targetAudience === phase.audience
          && !value[SUPPLEMENT_PREFIX + t.id]);
        return (
          <section key={phase.key} aria-label={EVALUATION_STAGES[i]?.title}
            className={`space-y-3 rounded-xl border p-4 ${ok ? "border-slate-200 bg-white" : "border-rose-200 bg-rose-50/40"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-primary">Giai đoạn {i + 1} · {EVALUATION_STAGES[i]?.title}</h4>
              {ok ? <Badge variant="success" className="gap-1"><CheckCircle2 className="h-3.5 w-3.5" />{chosen}/{phase.codes.length} mẫu bắt buộc</Badge>
                : <Badge variant="destructive">{chosen}/{phase.codes.length} mẫu bắt buộc — còn thiếu</Badge>}
            </div>
            <div className="space-y-2">
              {phase.codes.map((code) => {
                const choices = templates.filter((t) => codeOf(t.templateType) === code);
                const id = `period-template-${code}`;
                return (
                  <div key={code} className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] sm:gap-3">
                    <Label htmlFor={id} className="text-sm text-slate-700">{functionName(code)} <span className="text-red-600">*</span></Label>
                    {choices.length ? (
                      <Select value={value[code] ?? ""} onValueChange={(v) => set(code, v)}>
                        <SelectTrigger id={id} aria-invalid={!value[code]} className={`h-9 w-full min-w-0 text-sm ${value[code] ? "" : "border-rose-400"}`}>
                          <SelectValue placeholder="Chọn mẫu" />
                        </SelectTrigger>
                        <SelectContent className="max-w-[calc(100vw-2rem)]">
                          {choices.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}{inUse.has(t.id) ? " · Đang dùng" : ""}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    ) : (
                      <p role="alert" className="text-sm text-rose-700">Thư viện chưa có mẫu loại này — tạo ở Cấu hình mẫu biểu.</p>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-600">Mẫu bổ sung (tuỳ chọn) — {phase.audience} điền</p>
              {extras.map((k) => (
                <div key={k} className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm">
                  <span className="truncate">{templates.find((t) => t.id === value[k])?.name}</span>
                  <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-slate-500" aria-label="Gỡ mẫu bổ sung" onClick={() => set(k)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {addable.length ? (
                <Select value="" onValueChange={(v) => set(SUPPLEMENT_PREFIX + v, v)}>
                  <SelectTrigger aria-label={`Thêm mẫu bổ sung cho giai đoạn ${i + 1}`} className="h-9 w-full text-sm sm:w-80">
                    <span className="flex items-center gap-1.5 text-[#21409A]"><Plus className="h-4 w-4" />Thêm mẫu bổ sung</span>
                  </SelectTrigger>
                  <SelectContent>{addable.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                </Select>
              ) : !extras.length && <p className="text-xs text-slate-500">Thư viện chưa có mẫu bổ sung cho đối tượng này.</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
