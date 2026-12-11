import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ChevronRight, DatabaseZap, HelpCircle, Loader2, ScanSearch } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { CompareDialog } from "@/features/duplicateCheck/CompareDialog";
import { DuplicateBadge } from "@/features/duplicateCheck/DuplicateBadge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { aiAdminApi, type DuplicateLevel, type ScanMember, type ScanPair } from "@/features/duplicateCheck/api";

const RANK: Record<DuplicateLevel, number> = { NONE: 0, SAME_TOPIC: 1, SUSPECTED: 2, DUPLICATE: 3 };

const errorMessage = (e: unknown) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "AI tạm thời không phản hồi.";

/** Rà soát trùng cả đợt (QLKH / ADMIN): so mọi sáng kiến của đợt với nhau và với sáng kiến đã công nhận, gom thành nhóm. */
export default function DuplicateScanPage() {
  const qc = useQueryClient();
  const [confirm, confirmDialog] = useConfirmDialog();
  const { rounds = [] } = useInnovationRounds({ page: 0, size: 50 });
  const [picked, setRoundId] = useState("");
  const roundId = picked || rounds[0]?.id || ""; // mặc định đợt mới nhất
  const [comparing, setComparing] = useState<{ pair: ScanPair; a: ScanMember; b: ScanMember } | null>(null);

  const scan = useQuery({
    queryKey: ["duplicate-scan", roundId],
    queryFn: () => aiAdminApi.latestScan(roundId),
    enabled: !!roundId,
    refetchInterval: (q) => (q.state.data?.status === "RUNNING" ? 3_000 : false),
  });
  const sync = useQuery({
    queryKey: ["duplicate-sync"],
    queryFn: aiAdminApi.syncStatus,
    refetchInterval: (q) => (q.state.data?.running ? 3_000 : false),
  });
  const usage = useQuery({ queryKey: ["ai-usage"], queryFn: aiAdminApi.usage });

  const startScan = useMutation({
    mutationFn: () => aiAdminApi.startScan(roundId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["duplicate-scan", roundId] }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const startSync = useMutation({
    mutationFn: (force: boolean) => aiAdminApi.sync(force),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["duplicate-sync"] }),
    onError: (e) => toast.error(errorMessage(e)),
  });

  const s = scan.data;
  const running = s?.status === "RUNNING";

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: "Đợt sáng kiến", href: "/innovation-rounds" }, { label: "Rà soát trùng" }]}
        title="Rà soát trùng sáng kiến (AI)"
      />

      <Card className="border border-slate-200 shadow-xs">
        <CardContent className="flex flex-wrap items-end gap-4 p-4">
          <div className="min-w-64 space-y-1">
            <p className="text-xs font-medium text-slate-500">Đợt sáng kiến</p>
            <Select value={roundId} onValueChange={setRoundId}>
              <SelectTrigger><SelectValue placeholder="Chọn đợt" /></SelectTrigger>
              <SelectContent>
                {rounds.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button disabled={!roundId || running || startScan.isPending} onClick={() => startScan.mutate()}>
            {running ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <ScanSearch className="mr-1.5 h-4 w-4" />}
            {running ? `Đang rà soát ${s?.progress ?? 0}/${s?.total ?? 0}` : "Rà soát đợt này"}
          </Button>
          <Button variant="outline" disabled={sync.data?.running || startSync.isPending} onClick={() => startSync.mutate(false)}>
            {sync.data?.running ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <DatabaseZap className="mr-1.5 h-4 w-4" />}
            Đồng bộ kho đối chiếu
          </Button>
          <div className="ml-auto space-y-0.5 text-right text-xs text-slate-500">
            {usage.data && (
              <p>
                Chi phí AI tháng {usage.data.month}: <b className="text-slate-800">{usage.data.costUsd.toFixed(4)} $</b> / {usage.data.budgetMonthlyUsd} $
              </p>
            )}
            {sync.data?.finishedAt && !sync.data.running && (
              <p>
                Đồng bộ lần cuối {format(new Date(sync.data.finishedAt), "HH:mm dd/MM/yyyy")}
                {sync.data.error ? ` — ${sync.data.error}` : ` — ${sync.data.indexed ?? 0} sáng kiến`}
              </p>
            )}
            {!sync.data?.running && (sync.data?.removalBlocked ?? 0) > 0 && (
              <Button variant="outline" size="sm" className="border-rose-300 text-rose-700" disabled={startSync.isPending}
                onClick={async () => {
                  if (await confirm({ title: "Xoá khỏi kho đối chiếu?",
                    description: <>Xoá <b>{sync.data?.removalBlocked} sáng kiến</b> mà BE không còn trả về; chỉ xác nhận khi chắc dữ liệu đúng.</> }))
                    startSync.mutate(true);
                }}>
                Vẫn xoá {sync.data?.removalBlocked} sáng kiến
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {scan.isPending && roundId && <p className="text-sm text-slate-600">Đang tải…</p>}
      {!scan.isPending && !s && roundId && <p className="text-sm text-slate-600">Đợt này chưa được rà soát.</p>}
      {s?.status === "FAILED" && <p className="text-sm text-rose-700">Lượt rà soát lỗi — hãy chạy lại.</p>}
      {s?.status === "DONE" && (() => {
        const pairs = s.groups.flatMap((g) => g.pairs);
        const tiles = [
          { label: "Sáng kiến đã rà soát", value: s.total, tone: "text-[#21409A]" },
          { label: "Nhóm có khả năng trùng", value: s.groups.length, tone: "text-slate-800" },
          { label: "Cặp Trùng cao", value: pairs.filter((p) => p.level === "DUPLICATE").length, tone: "text-rose-700" },
          { label: "Cặp Nghi trùng", value: pairs.filter((p) => p.level === "SUSPECTED").length, tone: "text-amber-700" },
        ];
        return (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {tiles.map((t) => (
                <Card key={t.label} className="border-slate-200 shadow-xs"><CardContent className="p-4">
                  <p className={`text-2xl font-semibold tabular-nums ${t.tone}`}>{t.value}</p>
                  <p className="text-xs text-slate-500">{t.label}</p>
                </CardContent></Card>
              ))}
            </div>
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              Rà soát lúc {format(new Date(s.finishedAt ?? s.startedAt), "HH:mm dd/MM/yyyy")}
              <TooltipProvider delayDuration={150}><Tooltip>
                <TooltipTrigger asChild><button type="button" aria-label="Cách rà soát"><HelpCircle className="h-3.5 w-3.5" /></button></TooltipTrigger>
                <TooltipContent className="max-w-80 text-xs">So từng cặp sáng kiến của đợt và với bài đã công nhận; chỉ giữ cặp Nghi trùng / Trùng cao. Tự chạy lúc 3 giờ sáng sau hạn nộp. Chỉ mang tính tham khảo.</TooltipContent>
              </Tooltip></TooltipProvider>
            </p>
            {s.groups.map((g, gi) => {
              const byId = Object.fromEntries(g.members.map((m) => [m.id, m]));
              const top = g.pairs.reduce<DuplicateLevel>((best, p) => (RANK[p.level] > RANK[best] ? p.level : best), "NONE");
              return (
                <Card key={gi} className="border border-slate-200 shadow-xs">
                  <CardHeader className="flex flex-row flex-wrap items-center gap-2 space-y-0 border-b border-slate-100 p-4">
                    <CardTitle className="text-sm font-semibold">Nhóm {gi + 1}</CardTitle>
                    <DuplicateBadge level={top} />
                    <span className="text-xs text-slate-500">{g.members.length} sáng kiến · {g.pairs.length} cặp</span>
                  </CardHeader>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap gap-1.5">
                      {g.members.map((m) => (
                        <Link key={m.id} to={`/innovations/${m.id}`} title={[m.departmentName, m.academicYear].filter(Boolean).join(" · ")}
                          className="max-w-xs truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-[#21409A] hover:border-[#21409A]/40">
                          {m.title}{m.recognized ? " · đã công nhận" : ""}
                        </Link>
                      ))}
                    </div>
                    <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {g.pairs.map((p) => {
                        const score = Math.round(p.score * 100), copied = Math.round(p.copiedRatio * 100);
                        return (
                          <li key={`${p.a}:${p.b}`}>
                            <button type="button" onClick={() => setComparing({ pair: p, a: byId[p.a], b: byId[p.b] })}
                              className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-50">
                              <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm">
                                <span className="truncate" title={byId[p.a]?.title}>{byId[p.a]?.title}</span>
                                <span className="text-slate-400">↔</span>
                                <span className="truncate" title={byId[p.b]?.title}>{byId[p.b]?.title}</span>
                              </span>
                              <span className="hidden w-28 items-center gap-1.5 sm:flex" title={`Giống ${score}%`}>
                                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                  <span className={`block h-full ${score >= 80 ? "bg-rose-500" : "bg-amber-400"}`} style={{ width: `${score}%` }} />
                                </span>
                                <span className="w-8 text-right text-xs tabular-nums text-slate-600">{score}%</span>
                              </span>
                              {copied > 0 && <span className="hidden text-xs text-rose-700 md:inline">chép {copied}%</span>}
                              <DuplicateBadge level={p.level} />
                              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </>
        );
      })()}

      {comparing && (
        <CompareDialog
          pair={[comparing.pair.a, comparing.pair.b]}
          title="Chi tiết cặp nghi trùng"
          level={comparing.pair.level}
          scoreLevel={comparing.pair.level}
          subjectTitle={comparing.a?.title ?? "bài bên trái"}
          labels={[comparing.a?.title ?? "A", comparing.b?.title ?? "B"]}
          load={() => aiAdminApi.compare(comparing.pair.a, comparing.pair.b)}
          explain={{
            getCached: () => aiAdminApi.cachedExplanation(comparing.pair.a, comparing.pair.b),
            generate: async () => {
              const r = await aiAdminApi.explain(comparing.pair.a, comparing.pair.b);
              qc.invalidateQueries({ queryKey: ["ai-usage"] });
              return r;
            },
          }}
          onClose={() => setComparing(null)}
        />
      )}
      {confirmDialog}
    </div>
  );
}
