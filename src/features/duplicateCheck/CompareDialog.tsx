import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SECTION_LABEL, type CompareResult } from "./api";

/** Tô các đoạn giống nguyên văn (spans: vị trí ký tự [đầu, cuối)). */
function Highlighted({ text, spans }: { text: string; spans: [number, number][] }) {
  if (!text) return <span className="italic text-slate-400">(không có)</span>;
  const parts: React.ReactNode[] = [];
  let at = 0;
  [...spans].sort((x, y) => x[0] - y[0]).forEach(([s, e], i) => {
    if (s > at) parts.push(text.slice(at, s));
    parts.push(<mark key={i} className="rounded bg-rose-100 px-0.5 text-rose-900">{text.slice(Math.max(s, at), e)}</mark>);
    at = Math.max(at, e);
  });
  parts.push(text.slice(at));
  return <>{parts}</>;
}

/** [So sánh]: hai sáng kiến theo từng phần, % giống, đoạn giống nguyên văn được tô đỏ. Không tốn phí AI. */
export function CompareDialog({ pair, title, labels = ["Sáng kiến này", "Sáng kiến tương tự"], load, onClose }: {
  pair: [string, string];
  title: string;
  labels?: [string, string];
  load: () => Promise<CompareResult>;
  onClose: () => void;
}) {
  const q = useQuery({ queryKey: ["duplicate-compare", ...pair], queryFn: load });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Đoạn tô đỏ là đoạn giống nguyên văn (từ 8 từ liên tiếp trở lên).
            {q.data?.otherHidden && " Sáng kiến kia chưa được công nhận nên chỉ hiện bài của bạn."}
          </DialogDescription>
        </DialogHeader>
        {q.isPending && <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Đang tải…</p>}
        {q.isError && <p className="text-sm text-rose-700">Không tải được nội dung so sánh.</p>}
        {q.data && (
          <div className="space-y-4">
            {!q.data.otherHidden && <div className="grid grid-cols-2 gap-4 text-xs font-semibold uppercase text-slate-500">
              <span>{labels[0]}</span>
              <span>{labels[1]}</span>
            </div>}
            {q.data.sections.map((s) => (
              <section key={s.section} className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-800">
                  {SECTION_LABEL[s.section]}
                  {s.similarity != null && <span className="ml-2 font-normal text-slate-500">giống {Math.round(s.similarity * 100)}%</span>}
                </h3>
                <div className={`grid grid-cols-1 gap-4 ${q.data.otherHidden ? "" : "md:grid-cols-2"}`}>
                  <p className="whitespace-pre-wrap rounded-md border border-slate-200 p-3 text-sm text-slate-700"><Highlighted {...s.a} /></p>
                  {!q.data.otherHidden && <p className="whitespace-pre-wrap rounded-md border border-slate-200 p-3 text-sm text-slate-700"><Highlighted {...s.b} /></p>}
                </div>
              </section>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
