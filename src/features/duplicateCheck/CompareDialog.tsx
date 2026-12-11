import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lightbulb, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { DuplicateBadge } from "./DuplicateBadge";
import { LEVEL_LABEL, SECTION_LABEL, type CachedExplanation, type CompareResult, type CompareSection, type DuplicateLevel, type SectionKey } from "./api";

const errorMessage = (e: unknown) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "AI tạm thời không phản hồi.";

type ExplainView = { level?: DuplicateLevel; explanation?: string | null; overlappingSections?: SectionKey[] };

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

const pct = (v: number | null | undefined) => Math.round((v ?? 0) * 100);
const tone = (v: number) => (v >= 80 ? "bg-rose-500" : v >= 60 ? "bg-amber-400" : v >= 40 ? "bg-sky-400" : "bg-slate-300");

/** Mỗi phần một thanh: % giống về ý (màu) và % chép nguyên văn (chữ đỏ) — nhìn là biết phần nào trùng. */
function SectionBars({ sections, overlapping }: { sections: CompareSection[]; overlapping: Set<SectionKey> }) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-5">
      {sections.map((s) => {
        const sim = pct(s.similarity), copied = pct(s.copiedRatio);
        return (
          <div key={s.section} className={cn("rounded-lg border p-2", overlapping.has(s.section) ? "border-rose-200 bg-rose-50/60" : "border-slate-200")}>
            <p className="flex items-center justify-between text-xs font-medium text-slate-700">
              {SECTION_LABEL[s.section]}<span className="tabular-nums">{s.similarity == null ? "—" : `${sim}%`}</span>
            </p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full ${tone(sim)}`} style={{ width: `${sim}%` }} /></div>
            {copied > 0 && <p className="mt-1 text-[11px] text-rose-700">{copied}% chép nguyên văn</p>}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Chi tiết một cặp: thanh mức giống theo phần + 2 tab (Giải thích / So sánh nội dung) trong cùng một modal.
 * Giải thích: lấy bản đã lưu trước (miễn phí); chỉ khi chưa có hoặc một trong hai bài đã đổi nội dung mới hiện nút gọi AI.
 */
export function CompareDialog({ pair, title, labels = ["Sáng kiến này", "Sáng kiến tương tự"], level, scoreLevel, subjectTitle, load, explain, onClose }: {
  pair: [string, string];
  title: string;
  labels?: [string, string];
  level?: DuplicateLevel | null;
  /** Mức theo điểm tương đồng (trước khi AI đọc lại) — khác mức của lời giải thích thì ghi chú. */
  scoreLevel?: DuplicateLevel | null;
  /** Bài mà lời giải thích gọi là "sáng kiến này" (trang Rà soát: bài bên trái). */
  subjectTitle?: string;
  load: () => Promise<CompareResult>;
  explain?: {
    /** Lời giải thích đã có sẵn trong kết quả kiểm tra (không cần gọi). */
    initial?: ExplainView | null;
    getCached?: () => Promise<CachedExplanation>;
    generate?: () => Promise<ExplainView>;
  };
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const compare = useQuery({ queryKey: ["duplicate-compare", ...pair], queryFn: load });
  const key = ["duplicate-explain", ...pair];
  const initial = explain?.initial?.explanation ? explain.initial : null;
  const cached = useQuery({
    queryKey: key,
    queryFn: async (): Promise<ExplainView | null> => {
      const r = await explain!.getCached!();
      return r.cached ? r : null;
    },
    enabled: !!explain?.getCached && !initial,
    staleTime: Infinity,
  });
  const generate = useMutation({
    mutationFn: () => explain!.generate!(),
    onSuccess: (r) => qc.setQueryData(key, r),
    onError: (e) => toast.error(errorMessage(e)),
  });
  // query bị tắt vẫn nhận dữ liệu do generate ghi vào (setQueryData) → mở lại modal không phải gọi AI lần nữa
  const shown: ExplainView | null = initial ?? cached.data ?? null;
  const overlapping = new Set(shown?.overlappingSections ?? []);
  const data = compare.data;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-6">{title}<DuplicateBadge level={shown?.level ?? level} /></DialogTitle>
          <DialogDescription>Kết quả AI chỉ mang tính tham khảo. Mức trùng xét chủ yếu trên phần Giải pháp.</DialogDescription>
        </DialogHeader>

        {compare.isPending && <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Đang tải…</p>}
        {compare.isError && <p className="text-sm text-rose-700">Không tải được nội dung so sánh.</p>}
        {data && <SectionBars sections={data.sections} overlapping={overlapping} />}

        <Tabs defaultValue={explain ? "explain" : "compare"} className="mt-2">
          <TabsList className={explain ? undefined : "hidden"}>
            {explain && <TabsTrigger value="explain">Giải thích</TabsTrigger>}
            <TabsTrigger value="compare">So sánh nội dung</TabsTrigger>
          </TabsList>

          {explain && (
            <TabsContent value="explain" className="space-y-3 pt-2">
              {shown?.explanation ? (
                <>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{shown.explanation}</p>
                  {(subjectTitle || (shown.level && scoreLevel && shown.level !== scoreLevel)) && (
                    <p className="text-xs text-slate-500">
                      {subjectTitle && <>"Sáng kiến này" là <b className="font-medium">{subjectTitle}</b>. </>}
                      {shown.level && scoreLevel && shown.level !== scoreLevel && <>AI đã đọc lại cặp này; theo điểm tương đồng: {LEVEL_LABEL[scoreLevel]}.</>}
                    </p>
                  )}
                  {!!shown.overlappingSections?.length && (
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">Phần trùng:
                      {shown.overlappingSections.map((s) => <span key={s} className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-rose-700">{SECTION_LABEL[s]}</span>)}
                    </p>
                  )}
                </>
              ) : cached.isFetching ? (
                <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Đang tìm lời giải thích đã lưu…</p>
              ) : explain.generate ? (
                <div className="space-y-2 rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600">
                  <p>Chưa có lời giải thích cho nội dung hiện tại của hai bài.</p>
                  <Button size="sm" variant="outline" disabled={generate.isPending} onClick={() => generate.mutate()}>
                    {generate.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Lightbulb className="mr-1.5 h-4 w-4" />}
                    Nhờ AI giải thích (tốn 1 lượt)
                  </Button>
                </div>
              ) : <p className="text-sm text-slate-500">Chưa có lời giải thích.</p>}
            </TabsContent>
          )}

          <TabsContent value="compare" className="space-y-3 pt-2">
            <p className="text-xs text-slate-500">Đoạn tô đỏ giống nguyên văn (từ 8 từ liên tiếp). Phần có trùng mở sẵn, phần khác bấm để xem.</p>
            {data?.otherHidden && (
              <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                Đang so với: <b>{title}</b>. Sáng kiến này chưa được công nhận nên nội dung được ẩn, chỉ hiện bài của bạn và đoạn
                giống nguyên văn (nếu có).{explain ? <> Xem tab <b>Giải thích</b> để biết bài của bạn giống ở đâu.</> : null}
              </p>
            )}
            {data && !data.otherHidden && (
              <div className="grid grid-cols-2 gap-4 text-xs font-semibold text-slate-500"><span className="truncate">{labels[0]}</span><span className="truncate">{labels[1]}</span></div>
            )}
            {data?.sections.map((s) => {
              const hot = overlapping.has(s.section) || s.a.spans.length > 0 || pct(s.similarity) >= 60;
              return (
                <details key={s.section} open={hot} className="rounded-lg border border-slate-200">
                  <summary className="flex cursor-pointer items-center justify-between px-3 py-2 text-sm font-semibold text-slate-800">
                    {SECTION_LABEL[s.section]}
                    <span className={cn("text-xs font-normal tabular-nums", hot ? "text-rose-700" : "text-slate-500")}>{s.similarity == null ? "—" : `giống ${pct(s.similarity)}%`}</span>
                  </summary>
                  <div className={`grid grid-cols-1 gap-3 border-t border-slate-100 p-3 ${data.otherHidden ? "" : "md:grid-cols-2"}`}>
                    <p className="whitespace-pre-wrap text-sm text-slate-700"><Highlighted {...s.a} /></p>
                    {!data.otherHidden && <p className="whitespace-pre-wrap text-sm text-slate-700"><Highlighted {...s.b} /></p>}
                  </div>
                </details>
              );
            })}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
