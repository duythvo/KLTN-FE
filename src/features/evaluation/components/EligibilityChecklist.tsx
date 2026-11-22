import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CHECK_STATE, type CheckRow, type TitleCheck } from "../eligibilityChecklist";

function Row({ row }: { row: CheckRow }) {
  const s = CHECK_STATE[row.state];
  const open = row.state !== "ok";
  return (
    <li className="flex gap-3 py-2.5">
      <s.icon className={cn("mt-0.5 h-[18px] w-[18px] shrink-0", s.tone)} aria-label={s.label} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className={cn("text-sm", open ? "font-medium text-slate-900" : "text-slate-600")}>{row.label}</span>
          {row.value && <span className="shrink-0 text-sm tabular-nums text-slate-500">{row.value}</span>}
        </div>
        {open && row.hint && <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{row.hint}</p>}
        {open && row.action && (
          <Button asChild variant="link" size="sm" className="mt-0.5 h-auto p-0 text-sm text-[#21409A]">
            {row.action.href.startsWith("#")
              ? <a href={row.action.href}>{row.action.label}</a>
              : <Link to={row.action.href}>{row.action.label}</Link>}
          </Button>
        )}
      </div>
    </li>
  );
}

/** Danh sách điều kiện từng danh hiệu: đạt / chưa đạt / chờ dữ liệu, kèm việc cần làm. */
export function EligibilityChecklist({ titles }: { titles: TitleCheck[] | null }) {
  if (!titles) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600">
        Chưa thẩm định được điều kiện danh hiệu. Bấm Lưu bản nháp để hệ thống thẩm định lại.
      </p>
    );
  }
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {titles.map((t) => (
        <section key={t.key} aria-label={`Điều kiện ${t.name}`} className="rounded-xl border border-slate-200 bg-white px-4 pt-3 pb-1">
          <header className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <h5 className="text-sm font-semibold text-slate-900">{t.name}</h5>
            <Badge className="text-sm" variant={CHECK_STATE[t.state].badge}>{CHECK_STATE[t.state].label}</Badge>
          </header>
          <ul className="divide-y divide-slate-100">
            {t.rows.map((r) => <Row key={r.key} row={r} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}
