import { useMemo, useState } from "react";
import { draftKey, readDraft, useAutoSaveDraft } from "@/lib/localDraft";
import { useAuth } from "@/context/AuthContext";
import { pageHeading } from "@/constants/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Award, FileCheck2, FileText, Loader2, Plus, Upload, X } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/common/DataTable";
import { DataTableCard } from "@/components/common/DataTableCard";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import { pdfProblem } from "@/features/innovationRounds/scoringRuleApi";
import { recognitionApi, type PendingRecognition, type RecognitionDecision } from "@/features/recognition/api";
import { getErrorMessage } from "@/lib/utils";
import { statusLabel } from "@/features/innovations/status";
import type { PageResponse } from "@/services/innovation.types";
import { apiClient } from "@/lib/axios";

const ALL = "ALL";
const PAGE_SIZE = 10;
/** Props phân trang từ một trang dữ liệu của server. */
const pageOf = (data: PageResponse<unknown> | undefined, page: number, onPageChange: (p: number) => void) => ({
  page,
  pageSize: PAGE_SIZE,
  totalElements: data?.totalElements ?? 0,
  totalPages: data?.totalPages ?? 0,
  onPageChange,
});
const today = () => new Date().toLocaleDateString("en-CA"); // yyyy-MM-dd theo giờ máy
const viDate = (iso: string) => new Date(iso).toLocaleDateString("vi-VN");

/**
 * Công bố sáng kiến: QLKH chọn nhiều sáng kiến Trường đã duyệt (cùng một đợt), nhập số quyết định, ngày ký và file PDF
 * đã ký — các sáng kiến đó mới chuyển "Đã công nhận". Không còn tự công bố khi tới giai đoạn Công bố.
 */
export default function RecognitionDecisionsPage() {
  const [roundId, setRoundId] = useState(ALL);
  const [selected, setPicked] = useState<PendingRecognition[]>([]); // giữ cả dòng: chọn được qua nhiều trang
  const [publishing, setPublishing] = useState(false);
  /** "Thêm quyết định công bố": mở hộp thoại chọn đợt + sáng kiến ngay trong đó (không cần tích ở bảng trước) */
  const [creating, setCreating] = useState(false);
  const [pendingQ, setPendingQ] = useState("");
  const [decisionQ, setDecisionQ] = useState("");
  const [pendingPage, setPendingPage] = useState(0);
  const [decisionPage, setDecisionPage] = useState(0);
  const [viewing, setViewing] = useState<RecognitionDecision | null>(null);
  const cache = useQueryClient();
  const filter = roundId === ALL ? undefined : roundId;
  const navigate = useNavigate();
  // Mẫu 4 / Mẫu 5 (danh sách đề nghị công nhận) của đợt đang lọc: lấy mẫu của đợt (chưa có thì chép từ thư viện) rồi mở trang điền
  const announcement = useMutation({
    mutationFn: async (type: "MAU_4" | "MAU_5") =>
      (await apiClient.post<{ result: string }>(`/api/innovation-rounds/${filter}/announcement-templates/${type}`)).data
        .result,
    onSuccess: (templateId) => navigate(`/templates-v3/${templateId}/fill`),
    onError: (e) => toast.error(getErrorMessage(e, "Không mở được mẫu danh sách công bố")),
  });

  const rounds = useQuery({
    queryKey: ["innovation-rounds", "recognition-filter"],
    queryFn: async () => (await innovationRoundApi.getAll({ size: 100 })).data.result?.content ?? [],
  });
  const pending = useQuery({
    queryKey: ["recognition", "pending", filter, pendingQ, pendingPage],
    queryFn: () => recognitionApi.pending(filter, pendingQ, pendingPage, PAGE_SIZE),
  });
  const decisions = useQuery({
    queryKey: ["recognition", "decisions", filter, decisionQ, decisionPage],
    queryFn: () => recognitionApi.list(filter, decisionQ, decisionPage, PAGE_SIZE),
  });

  const rows = useMemo(() => pending.data?.content ?? [], [pending.data]);
  const picked = selected.map((r) => r.innovationId);
  const selectedRounds = new Set(selected.map((r) => r.roundId));
  const mixed = selectedRounds.size > 1;
  const allPicked = rows.length > 0 && rows.every((r) => picked.includes(r.innovationId));
  const toggle = (row: PendingRecognition) =>
    setPicked((p) =>
      p.some((x) => x.innovationId === row.innovationId)
        ? p.filter((x) => x.innovationId !== row.innovationId)
        : [...p, row],
    );
  const toggleAll = () =>
    setPicked((p) =>
      allPicked
        ? p.filter((x) => !rows.some((r) => r.innovationId === x.innovationId))
        : [...p, ...rows.filter((r) => !p.some((x) => x.innovationId === r.innovationId))],
    );

  // "Chọn tất cả N": mọi sáng kiến chờ công bố khớp bộ lọc (qua nhiều trang)
  const pendingTotal = pending.data?.totalElements ?? 0;
  const pickAll = useMutation({
    mutationFn: async () => {
      const all: PendingRecognition[] = [];
      for (let p = 0; ; p++) {
        const res = await recognitionApi.pending(filter, pendingQ, p, 100);
        all.push(...res.content);
        if (p + 1 >= res.totalPages) break;
      }
      return all;
    },
    onSuccess: (all) => setPicked(all),
    onError: (e) => toast.error(getErrorMessage(e, "Không tải được danh sách")),
  });

  const pendingColumns: ColumnDef<PendingRecognition>[] = [
    {
      header: (
        <input
          type="checkbox"
          className="h-4 w-4 accent-[#21409A]"
          checked={allPicked}
          onChange={toggleAll}
          aria-label="Chọn tất cả"
        />
      ),
      width: "w-10",
      cell: (r) => (
        <input
          type="checkbox"
          className="h-4 w-4 accent-[#21409A]"
          checked={picked.includes(r.innovationId)}
          onChange={() => toggle(r)}
          onClick={(e) => e.stopPropagation()}
          aria-label={r.innovationName}
        />
      ),
    },
    { header: "Tên sáng kiến", cell: (r) => <span className="font-medium text-slate-900">{r.innovationName}</span> },
    { header: "Tác giả", cell: (r) => r.authorName ?? "—" },
    { header: "Khoa", cell: (r) => r.departmentName ?? "—" },
    { header: "Đợt", accessorKey: "roundName", hidden: !!filter },
  ];
  const decisionColumns: ColumnDef<RecognitionDecision>[] = [
    { header: "Số quyết định", cell: (d) => <span className="font-semibold text-slate-900">{d.decisionNumber}</span> },
    { header: "Ngày ký", cell: (d) => viDate(d.issuedDate), width: "w-28" },
    { header: "Đợt", accessorKey: "roundName", hidden: !!filter },
    {
      header: "File quyết định",
      cell: (d) => (
        <button
          type="button"
          className="inline-flex max-w-xs items-center gap-1 text-[#21409A] hover:underline"
          onClick={() =>
            recognitionApi.openFile(d.id).catch((e) => toast.error(getErrorMessage(e, "Không mở được file PDF")))
          }
        >
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{d.fileName}</span>
        </button>
      ),
    },
    {
      header: "Sáng kiến",
      align: "right",
      width: "w-32",
      cell: (d) => (
        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setViewing(d)}>
          {d.innovations.length} sáng kiến
        </Button>
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-10">
      <PageHeader
        {...pageHeading("recognition")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {filter &&
              (["MAU_4", "MAU_5"] as const).map((type) => (
                <Button
                  key={type}
                  variant="soft"
                  size="sm"
                  disabled={announcement.isPending}
                  onClick={() => announcement.mutate(type)}
                  className="gap-1.5"
                  title={type === "MAU_4" ? "Danh sách sáng kiến không chấm điểm" : "Danh sách sáng kiến có chấm điểm"}
                >
                  <FileText className="h-4 w-4" />
                  {type === "MAU_4" ? "Mẫu 4" : "Mẫu 5"}
                </Button>
              ))}
            <Select
              value={roundId}
              onValueChange={(v) => {
                setRoundId(v);
                setPicked([]);
                setPendingPage(0);
                setDecisionPage(0);
              }}
            >
              <SelectTrigger className="w-full bg-white sm:w-72" aria-label="Lọc theo đợt">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả đợt</SelectItem>
                {(rounds.data ?? []).map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <DataTableCard
        title={statusLabel("TRUONG_APPROVED")}
        icon={Award}
        headerActions={
          <div className="flex items-center gap-3">
            {mixed && <span className="text-xs text-amber-700">Chỉ chọn sáng kiến cùng một đợt</span>}
            <Button
              disabled={!selected.length || mixed}
              onClick={() => setPublishing(true)}
              className="gap-1.5"
              title={selected.length ? undefined : "Tích chọn sáng kiến ở bảng để công bố"}
            >
              <FileCheck2 className="h-4 w-4" />
              Công bố{selected.length ? ` (${selected.length})` : ""}
            </Button>
          </div>
        }
      >
        <DataTableToolbar
          searchPlaceholder="Tìm theo tên sáng kiến, tác giả, khoa…"
          searchValue={pendingQ}
          onSearch={(q: string) => {
            setPendingQ(q);
            setPicked([]);
            setPendingPage(0);
          }}
          onReset={() => {
            setPendingQ("");
            setPendingPage(0);
          }}
          hasActiveFilters={!!pendingQ}
        />
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-md bg-blue-50 px-3 py-2 text-sm text-slate-700">
            <span>
              Đã chọn <b>{selected.length}</b> sáng kiến.
            </span>
            {selected.length < pendingTotal && (
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                disabled={pickAll.isPending}
                onClick={() => pickAll.mutate()}
              >
                {pickAll.isPending ? "Đang chọn…" : `Chọn tất cả ${pendingTotal} sáng kiến`}
              </Button>
            )}
            <Button type="button" variant="link" className="h-auto p-0 text-slate-600" onClick={() => setPicked([])}>
              Bỏ chọn
            </Button>
          </div>
        )}
        <DataTable
          columns={pendingColumns}
          data={rows}
          keyExtractor={(r) => r.innovationId}
          isLoading={pending.isLoading}
          isError={pending.isError}
          errorMessage={getErrorMessage(pending.error, "Không tải được danh sách")}
          emptyMessage={pendingQ ? "Không có sáng kiến phù hợp" : "Không có sáng kiến chờ công bố"}
          emptyIcon={Award}
          onRowClick={(r) => toggle(r)}
          pagination={pageOf(pending.data, pendingPage, setPendingPage)}
        />
      </DataTableCard>

      <DataTableCard
        title="Quyết định đã ban hành"
        icon={FileText}
        headerActions={
          <Button onClick={() => setCreating(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Thêm quyết định công bố
          </Button>
        }
      >
        <DataTableToolbar
          searchPlaceholder="Tìm theo số quyết định hoặc sáng kiến…"
          searchValue={decisionQ}
          onSearch={(q: string) => {
            setDecisionQ(q);
            setDecisionPage(0);
          }}
          onReset={() => {
            setDecisionQ("");
            setDecisionPage(0);
          }}
          hasActiveFilters={!!decisionQ}
        />
        <DataTable
          columns={decisionColumns}
          data={decisions.data?.content ?? []}
          keyExtractor={(d) => d.id}
          pagination={pageOf(decisions.data, decisionPage, setDecisionPage)}
          isLoading={decisions.isLoading}
          isError={decisions.isError}
          errorMessage={getErrorMessage(decisions.error, "Không tải được quyết định")}
          emptyMessage={decisionQ ? "Không có quyết định phù hợp" : "Chưa có quyết định công bố"}
        />
      </DataTableCard>

      {viewing && <DecisionInnovationsDialog decision={viewing} onClose={() => setViewing(null)} />}

      {((publishing && selected.length > 0 && !mixed) || creating) && (
        <PublishDialog
          initial={creating ? [] : selected}
          defaultRoundId={creating ? filter : undefined}
          rounds={rounds.data ?? []}
          onClose={() => {
            setPublishing(false);
            setCreating(false);
          }}
          onDone={() => {
            setPublishing(false);
            setCreating(false);
            setPicked([]);
            void cache.invalidateQueries({ queryKey: ["recognition"] });
            void cache.invalidateQueries({ queryKey: ["innovations"] });
          }}
        />
      )}
    </div>
  );
}

/** Danh sách sáng kiến được công nhận theo một quyết định. */
function DecisionInnovationsDialog({ decision: d, onClose }: { decision: RecognitionDecision; onClose: () => void }) {
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-[#21409A]">QĐ {d.decisionNumber}</DialogTitle>
          <DialogDescription>
            {viDate(d.issuedDate)} · {d.roundName} · {d.innovations.length} sáng kiến
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {d.innovations.map((i) => (
            <li key={i.innovationId} className="flex flex-wrap gap-x-3 px-3 py-2 text-sm">
              <a
                href={`/innovations/${i.innovationId}`}
                className="font-medium text-slate-900 hover:text-[#21409A] hover:underline"
              >
                {i.innovationName}
              </a>
              <span className="text-slate-500">{[i.authorName, i.departmentName].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Ban hành quyết định công bố: chọn đợt và các sáng kiến chờ công nhận của đợt (mở từ các dòng đã tích thì chọn sẵn),
 * nhập số quyết định, ngày ký, file PDF.
 */
function PublishDialog({
  initial,
  defaultRoundId,
  rounds,
  onClose,
  onDone,
}: {
  initial: PendingRecognition[];
  defaultRoundId?: string;
  rounds: { id: string; name: string }[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [roundId, setRoundId] = useState(initial[0]?.roundId ?? defaultRoundId ?? "");
  const [chosen, setChosen] = useState<string[]>(() => initial.map((i) => i.innovationId));
  // sáng kiến chờ công nhận của đợt (mọi trang)
  const candidates = useQuery({
    queryKey: ["recognition", "pending-all", roundId],
    enabled: !!roundId,
    queryFn: async () => {
      const all: PendingRecognition[] = [];
      for (let p = 0; ; p++) {
        const res = await recognitionApi.pending(roundId, undefined, p, 100);
        all.push(...res.content);
        if (p + 1 >= res.totalPages) break;
      }
      return all;
    },
  });
  const items = (candidates.data ?? initial).filter((i) => chosen.includes(i.innovationId));
  const allChosen = !!candidates.data?.length && candidates.data.every((i) => chosen.includes(i.innovationId));
  // số / ngày quyết định đang nhập dở lưu ở trình duyệt (file PDF phải chọn lại); xoá khi công bố xong
  const localKey = draftKey(useAuth().user?.id, `recognition-publish:${roundId || "none"}`);
  const saved = readDraft<{ number: string; date: string }>(localKey)?.value;
  const [number, setNumber] = useState(saved?.number ?? "");
  const [date, setDate] = useState(saved?.date ?? today());
  const [file, setFile] = useState<File | null>(null);
  const discardLocal = useAutoSaveDraft(
    localKey,
    { number, date },
    { isEmpty: (d) => !d.number.trim(), enabled: !!roundId },
  );
  const publish = useMutation({
    mutationFn: () =>
      recognitionApi.publish({
        roundId,
        decisionNumber: number.trim(),
        issuedDate: date,
        innovationIds: items.map((i) => i.innovationId),
        file: file!,
      }),
    onSuccess: (d) => {
      discardLocal();
      toast.success(`Đã công bố ${d.innovations.length} sáng kiến theo QĐ ${d.decisionNumber}`);
      onDone();
    },
    onError: (e) => toast.error(getErrorMessage(e, "Không công bố được")),
  });
  const pick = (f: File | undefined) => {
    if (!f) return;
    const problem = pdfProblem(f);
    if (problem) toast.error(problem);
    else setFile(f);
  };
  const ready = roundId && items.length > 0 && number.trim() && date && date <= today() && file;

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o && !publish.isPending) onClose();
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-[#21409A]">
            Quyết định công bố{items.length ? ` · ${items.length} sáng kiến` : ""}
          </DialogTitle>
          <DialogDescription>
            Công nhận các sáng kiến Trường đã duyệt (hoặc Khoa duyệt với sáng kiến không chấm điểm).
          </DialogDescription>
        </DialogHeader>
        <form
          id="publish-form"
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) publish.mutate();
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="rd-round">
              Đợt sáng kiến <span className="text-red-500">*</span>
            </Label>
            <Select
              value={roundId}
              onValueChange={(v) => {
                setRoundId(v);
                setChosen([]);
              }}
            >
              <SelectTrigger id="rd-round" className="bg-white">
                <SelectValue placeholder="Chọn đợt" />
              </SelectTrigger>
              <SelectContent>
                {rounds.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="rd-number">
                Số quyết định <span className="text-red-500">*</span>
              </Label>
              <Input
                id="rd-number"
                required
                maxLength={100}
                placeholder="VD: 1234/QĐ-ĐHCN"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rd-date">
                Ngày ký <span className="text-red-500">*</span>
              </Label>
              <Input
                id="rd-date"
                type="date"
                required
                max={today()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="rd-file">
              File quyết định (PDF) <span className="text-red-500">*</span>
            </Label>
            <div className="flex items-center gap-2 text-sm">
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-dashed border-[#21409A] px-3 py-1.5 text-[#21409A] hover:bg-slate-50">
                <Upload className="h-4 w-4" />
                {file ? "Chọn file khác" : "Chọn file"}
                <input
                  id="rd-file"
                  type="file"
                  accept=".pdf,application/pdf"
                  className="sr-only"
                  onChange={(e) => {
                    pick(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {file && (
                <span className="flex min-w-0 items-center gap-1 text-slate-700">
                  <span className="truncate">{file.name}</span>
                  <button
                    type="button"
                    aria-label="Gỡ file"
                    className="text-slate-400 hover:text-red-600"
                    onClick={() => setFile(null)}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </span>
              )}
            </div>
          </div>
          {roundId && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label>
                  Sáng kiến được công nhận <span className="text-red-500">*</span>
                </Label>
                {!!candidates.data?.length && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#21409A]"
                      checked={allChosen}
                      onChange={() => setChosen(allChosen ? [] : candidates.data!.map((i) => i.innovationId))}
                    />
                    Chọn tất cả ({candidates.data.length})
                  </label>
                )}
              </div>
              {candidates.isLoading ? (
                <p role="status" className="py-3 text-sm text-slate-500">
                  Đang tải…
                </p>
              ) : !candidates.data?.length ? (
                <p className="rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-600">
                  Đợt này chưa có sáng kiến chờ công nhận (cần Trường duyệt, hoặc Khoa duyệt với sáng kiến không chấm
                  điểm).
                </p>
              ) : (
                <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-sm">
                  {candidates.data.map((i) => (
                    <li key={i.innovationId}>
                      <label className="flex cursor-pointer items-start gap-2 px-3 py-2 hover:bg-slate-50">
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 accent-[#21409A]"
                          checked={chosen.includes(i.innovationId)}
                          onChange={() =>
                            setChosen((c) =>
                              c.includes(i.innovationId)
                                ? c.filter((x) => x !== i.innovationId)
                                : [...c, i.innovationId],
                            )
                          }
                        />
                        <span>
                          <span className="font-medium text-slate-900">{i.innovationName}</span>
                          <span className="text-slate-500">
                            {[i.authorName, i.departmentName]
                              .filter(Boolean)
                              .map((x) => ` · ${x}`)
                              .join("")}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={publish.isPending}>
            Hủy
          </Button>
          <Button type="submit" form="publish-form" disabled={!ready || publish.isPending} className="gap-1.5">
            {publish.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Công bố
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
