import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Columns2, DatabaseZap, Loader2, ScanSearch, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { CompareDialog } from "@/features/duplicateCheck/CompareDialog";
import { CopiedNote, DuplicateBadge, RecognizedChip } from "@/features/duplicateCheck/DuplicateBadge";
import { aiAdminApi, LEVEL_LABEL, SECTION_LABEL, type Explanation, type ScanMember, type ScanPair } from "@/features/duplicateCheck/api";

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
  const [explained, setExplained] = useState<Record<string, Explanation>>({});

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
  const explain = useMutation({
    // đọc bản đã lưu trước (miễn phí); chưa có hoặc bài đã đổi nội dung mới gọi AI
    mutationFn: async (p: ScanPair) => {
      const c = await aiAdminApi.cachedExplanation(p.a, p.b);
      return c.cached ? c : aiAdminApi.explain(p.a, p.b);
    },
    onSuccess: (r, p) => {
      setExplained((m) => ({ ...m, [`${p.a}:${p.b}`]: r }));
      qc.invalidateQueries({ queryKey: ["ai-usage"] });
    },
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

      <p className="text-xs text-slate-500">
        So mọi sáng kiến đã nộp của đợt với nhau và với sáng kiến đã được công nhận; chỉ hiện cặp Nghi trùng / Trùng cao, gom thành nhóm.
        Hệ thống tự rà soát lúc 3 giờ sáng sau ngày hết hạn nộp. Kết quả chỉ mang tính tham khảo.
      </p>

      {scan.isPending && roundId && <p className="text-sm text-slate-600">Đang tải…</p>}
      {!scan.isPending && !s && roundId && <p className="text-sm text-slate-600">Đợt này chưa được rà soát.</p>}
      {s?.status === "FAILED" && <p className="text-sm text-rose-700">Lượt rà soát lỗi — hãy chạy lại.</p>}
      {s?.status === "DONE" && (
        <>
          <p className="text-sm text-slate-700">
            Rà soát {s.total} sáng kiến lúc {format(new Date(s.finishedAt ?? s.startedAt), "HH:mm dd/MM/yyyy")} —{" "}
            <b>{s.groups.length}</b> nhóm có khả năng trùng.
          </p>
          {s.groups.map((g, gi) => {
            const byId = Object.fromEntries(g.members.map((m) => [m.id, m]));
            return (
              <Card key={gi} className="border border-slate-200 shadow-xs">
                <CardHeader className="border-b border-slate-100 p-4">
                  <CardTitle className="text-sm font-semibold">Nhóm {gi + 1} · {g.members.length} sáng kiến</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 p-4">
                  <ul className="space-y-1">
                    {g.members.map((m) => (
                      <li key={m.id} className="text-sm">
                        <Link to={`/innovations/${m.id}`} className="font-medium text-[#21409A] hover:underline">{m.title}</Link>
                        <span className="text-xs text-slate-500">
                          {" — "}{[m.departmentName, m.academicYear, m.recognized ? null : m.roundId === roundId ? "Đợt này" : null].filter(Boolean).join(" · ")}
                          {m.recognized && <RecognizedChip />}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="space-y-2">
                    {g.pairs.map((p) => {
                      const ex = explained[`${p.a}:${p.b}`];
                      return (
                        <div key={`${p.a}:${p.b}`} className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50 p-3">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="min-w-0 break-words">{byId[p.a]?.title} ↔ {byId[p.b]?.title}</span>
                            <DuplicateBadge level={ex?.level ?? p.level} />
                            <div className="ml-auto flex gap-2">
                              <Button variant="outline" size="sm" onClick={() => setComparing({ pair: p, a: byId[p.a], b: byId[p.b] })}>
                                <Columns2 className="mr-1.5 h-3.5 w-3.5" /> So sánh
                              </Button>
                              {!ex && (
                                <Button variant="outline" size="sm" disabled={explain.isPending} onClick={() => explain.mutate(p)}>
                                  {explain.isPending && explain.variables === p
                                    ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                    : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}
                                  Giải thích
                                </Button>
                              )}
                            </div>
                          </div>
                          <CopiedNote ratio={p.copiedRatio} />
                          {ex && (
                            <div className="space-y-1">
                              <p className="text-sm text-slate-700">
                                {ex.explanation}
                                {ex.overlappingSections.length > 0 && (
                                  <span className="text-xs text-slate-500"> — Phần trùng: {ex.overlappingSections.map((x) => SECTION_LABEL[x]).join(", ")}</span>
                                )}
                              </p>
                              {/* lời giải thích viết theo bài bên trái (a) */}
                              <p className="text-xs text-slate-500">
                                "Sáng kiến này" là <b className="font-medium">{byId[p.a]?.title ?? "bài bên trái"}</b>.
                                {ex.level !== p.level && <> AI đã đọc lại cặp này; theo điểm tương đồng: {LEVEL_LABEL[p.level]}.</>}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </>
      )}

      {comparing && (
        <CompareDialog
          pair={[comparing.pair.a, comparing.pair.b]}
          title="So sánh hai sáng kiến"
          labels={[comparing.a?.title ?? "A", comparing.b?.title ?? "B"]}
          load={() => aiAdminApi.compare(comparing.pair.a, comparing.pair.b)}
          onClose={() => setComparing(null)}
        />
      )}
      {confirmDialog}
    </div>
  );
}
