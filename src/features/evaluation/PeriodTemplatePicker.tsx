import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { formTemplateApi } from "@/features/evaluation/formTemplates";
import { formTemplateApi as libraryApi } from "@/features/formTemplates/api";
import { LibraryTemplatePicker } from "@/features/innovationRounds/components/LibraryTemplatePicker";
import { NO_SCHOOL } from "@/features/evaluation/schoolMode";
import { useDataCatalog } from "@/features/templateEditorV3/eesCatalog";
import { EES_AUDIENCES } from "@/features/templateEditorV3/templateMeta";
import { EVALUATION_STAGES } from "@/features/evaluation/stages";

/** Giai đoạn của từng chức năng (mẫu gắn vào giai đoạn nào). */
const PHASE_OF: Record<string, string> = {
  MAU_01: "STAGE_1_INDIVIDUAL", MAU_02: "STAGE_1_INDIVIDUAL", MAU_06_CSTDCS: "STAGE_1_INDIVIDUAL", MAU_03: "STAGE_2_PARTY_REVIEW",
  MAU_1_TO_TRINH: "STAGE_3_UNIT_MEETING", MAU_2_BIEN_BAN: "STAGE_3_UNIT_MEETING", MAU_4_TAP_THE_LDTT: "STAGE_3_UNIT_MEETING",
  MAU_5_TAP_THE_LDXS: "STAGE_3_UNIT_MEETING", MAU_07_DON_VI: "STAGE_3_UNIT_MEETING",
};

/** Chức năng gắn được vào đợt (khớp backend PeriodTemplateService.codes()). */
const PERIOD_TEMPLATE_CODES = ["MAU_01", "MAU_02", "MAU_06_CSTDCS", "MAU_03", "MAU_1_TO_TRINH", "MAU_2_BIEN_BAN",
  "MAU_4_TAP_THE_LDTT", "MAU_5_TAP_THE_LDXS", "MAU_07_DON_VI", ...(NO_SCHOOL ? [] : ["QD_KHEN_THUONG", "BIEN_BAN_HD_TRUONG"])];
const SUPPLEMENT = "BO_SUNG";
const codeOf = (type?: string | null) => (type ?? "").toUpperCase().replace(/^EES:/, "");

/**
 * Bước "Biểu mẫu" khi tạo đợt — cùng giao diện thư viện mẫu của đợt sáng kiến (thẻ mẫu, tìm kiếm, lọc đối tượng, Chọn).
 * Mỗi chức năng một mẫu (chọn mẫu khác cùng loại là thay); mẫu bổ sung chọn được nhiều. Mặc định = mẫu đang gắn chung.
 * value: mã chức năng → id mẫu; mẫu bổ sung "BO_SUNG:<id>" → id. Tạo đợt thì backend ghim phiên bản mới nhất.
 */
export function PeriodTemplatePicker({ value, onChange }: { value: Record<string, string>; onChange: (next: Record<string, string>) => void }) {
  const library = useQuery({
    queryKey: ["ees-library-templates"],
    queryFn: async () => ((await libraryApi.getAll()).data.result ?? []).filter((t) => {
      const code = codeOf(t.templateType);
      return (t.templateType ?? "").toUpperCase().startsWith("EES:") && t.isLibraryTemplate !== false && (t.engineVersion ?? "v3") === "v3"
        && (PERIOD_TEMPLATE_CODES.includes(code) || code === SUPPLEMENT);
    }),
  });
  const bound = useQuery({ queryKey: ["ees-form-templates"], queryFn: formTemplateApi.list });
  const catalog = useDataCatalog();

  // mặc định: mẫu đang gắn chung của từng chức năng (chỉ điền chức năng chưa chọn)
  useEffect(() => {
    if (!bound.data) return;
    const defaults = Object.fromEntries(bound.data.filter((t) => t.v3TemplateId && PERIOD_TEMPLATE_CODES.includes(t.code) && !value[t.code])
      .map((t) => [t.code, t.v3TemplateId as string]));
    if (Object.keys(defaults).length) onChange({ ...value, ...defaults });
  }, [bound.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const templates = library.data ?? [];
  const toggle = (id: string) => {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    const code = codeOf(t.templateType);
    const key = code === SUPPLEMENT ? `${SUPPLEMENT}:${id}` : code;
    const next = { ...value };
    if (next[key] === id) delete next[key]; else next[key] = id; // cùng chức năng: mẫu mới thay mẫu cũ
    onChange(next);
  };
  const functionName = (code: string) => catalog.data?.slots.find((s) => s.code === code)?.name ?? bound.data?.find((t) => t.code === code)?.name ?? code;
  const nameOf = (id?: string) => templates.find((t) => t.id === id)?.name;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-700">
        Chọn mẫu trong thư viện. Mỗi chức năng dùng một mẫu (chọn mẫu khác cùng loại là thay); <strong>mẫu bổ sung</strong> chọn được nhiều.
        Tạo đợt thì đợt giữ đúng phiên bản mẫu lúc này — sửa mẫu ở thư viện sau đó không làm đổi mẫu của đợt.
      </p>
      {/* mẫu theo giai đoạn: form của giai đoạn sinh theo mẫu đã chọn; chức năng chưa chọn dùng mẫu mặc định */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {EVALUATION_STAGES.map((stage, i) => {
          const codes = PERIOD_TEMPLATE_CODES.filter((c) => PHASE_OF[c] === stage.key);
          const extras = Object.keys(value).filter((k) => k.startsWith(`${SUPPLEMENT}:`)
            && templates.find((t) => t.id === value[k])?.targetAudience === EES_AUDIENCES[i === 0 ? 0 : i === 1 ? 1 : 2]);
          return (
            <section key={stage.key} className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm" aria-label={stage.title}>
              <h4 className="text-xs font-semibold text-[#21409A]">Giai đoạn {i + 1}: {stage.title}</h4>
              <ul className="space-y-1">
                {codes.map((code) => (
                  <li key={code} className="flex min-w-0 items-center justify-between gap-2">
                    <span className="truncate text-slate-600">{functionName(code)}</span>
                    {value[code] ? <Badge variant="success" className="max-w-[55%] truncate">{nameOf(value[code]) ?? "Đã chọn"}</Badge>
                      : <Badge variant="outline" className="text-slate-500">Mẫu mặc định</Badge>}
                  </li>
                ))}
                {extras.map((k) => <li key={k} className="truncate text-slate-600">Mẫu bổ sung: <strong>{nameOf(value[k])}</strong></li>)}
              </ul>
            </section>
          );
        })}
      </div>
      <LibraryTemplatePicker templates={templates} loading={library.isLoading || bound.isLoading} error={library.isError}
        selected={Object.values(value)} onToggle={toggle} audiences={EES_AUDIENCES}
        empty="Thư viện chưa có mẫu đánh giá V3 — tạo mẫu ở Cấu hình mẫu biểu." />
    </div>
  );
}
