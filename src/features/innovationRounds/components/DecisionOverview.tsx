import { useState, type ReactNode } from "react";
import DOMPurify from "dompurify";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { BookOpen, CircleHelp, FileText, ListChecks } from "lucide-react";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/utils";
import type { InnovationDecisionResponse, ScoringCriteriaRequest } from "@/services/innovationRound.types";
import { innovationRoundApi } from "../api";
import { decisionFileApi } from "../scoringRuleApi";
import { ScoringCriteriaEditor } from "./ScoringCriteriaEditor";

/** Thông tin quyết định / bộ quy tắc hiển thị trên DecisionOverview. */
export interface DecisionOverviewData {
  decisionNumber?: string;
  title?: string;
  issuedDate?: string;
  file?: { decisionId: string; name: string } | null;
  contentGuide?: string;
  criteria: ScoringCriteriaRequest[];
  passingScore: number;
}

const criteriaOf = (decision?: InnovationDecisionResponse): ScoringCriteriaRequest[] =>
  (decision?.scoringCriteria ?? []).map((c) => ({
    name: c.name,
    maxScore: c.maxScore,
    scoringMode: c.scoringMode ?? "SUM",
    subCriteriaRequests: (c.subCriteria ?? []).map((s) => ({ name: s.name, maxScore: s.maxScore })),
  }));

/** Nội dung hướng dẫn (HTML soạn ở "Quyết định & thang điểm"), đã lọc an toàn. */
function GuideContent({ html }: { html: string }) {
  return (
    <div
      className="prose prose-sm max-w-none text-slate-700"
      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }}
    />
  );
}

/** Nút "?" mở cửa sổ đọc nội dung hướng dẫn. */
export function GuideHelpButton({ html, title = "Nội dung hướng dẫn" }: { html?: string; title?: string }) {
  const [open, setOpen] = useState(false);
  if (!html) return null;
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 gap-1.5 text-xs text-[#21409A]"
        onClick={() => setOpen(true)}
        aria-label={`Xem ${title.toLowerCase()}`}
      >
        <CircleHelp className="h-4 w-4" />
        Xem hướng dẫn
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#21409A]">
              <CircleHelp className="h-5 w-5" />
              {title}
            </DialogTitle>
          </DialogHeader>
          <GuideContent html={html} />
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Quyết định, nội dung hướng dẫn và thang điểm — chỉ đọc. {@code collapseGuide}: hướng dẫn mở bằng nút "?" (bước tạo đợt). */
export function DecisionOverview({
  data,
  collapseGuide = false,
  fileSlot,
}: {
  data: DecisionOverviewData;
  collapseGuide?: boolean;
  /** Thay ô "File PDF" (vd. nút tải lên / thay file ở bước tạo đợt). */
  fileSlot?: ReactNode;
}) {
  const openPdf = (id: string) =>
    decisionFileApi.open(id).catch((e) => toast.error(getErrorMessage(e, "Không mở được file PDF")));
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <SectionHeader icon={FileText} title="Quyết định" />
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">
          <dt className="text-slate-500">Số quyết định</dt>
          <dd className="font-medium text-slate-900">{data.decisionNumber || "—"}</dd>
          <dt className="text-slate-500">Tên</dt>
          <dd className="text-slate-900">{data.title || "—"}</dd>
          <dt className="text-slate-500">Ngày ban hành</dt>
          <dd className="text-slate-900">
            {data.issuedDate ? new Date(data.issuedDate).toLocaleDateString("vi-VN") : "—"}
          </dd>
          <dt className="text-slate-500">File PDF</dt>
          <dd>
            {fileSlot ??
              (data.file ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-[#21409A] hover:underline"
                  onClick={() => openPdf(data.file!.decisionId)}
                >
                  <FileText className="h-3.5 w-3.5" />
                  {data.file.name}
                </button>
              ) : (
                <span className="text-slate-500">Chưa có file</span>
              ))}
          </dd>
        </dl>
      </section>

      <section className="space-y-2">
        <SectionHeader
          icon={BookOpen}
          title="Nội dung hướng dẫn"
          actions={collapseGuide ? <GuideHelpButton html={data.contentGuide} /> : undefined}
        />
        {!data.contentGuide ? (
          <p className="text-sm text-slate-500">Chưa có nội dung.</p>
        ) : collapseGuide ? (
          <p className="text-sm text-slate-500">
            Bấm "Xem hướng dẫn" để đọc tiêu chuẩn công nhận, cách đánh giá sáng kiến.
          </p>
        ) : (
          <GuideContent html={data.contentGuide} />
        )}
      </section>

      <section className="space-y-2">
        <SectionHeader icon={ListChecks} title="Thang điểm" />
        {data.criteria.length ? (
          <ScoringCriteriaEditor readOnly criteria={data.criteria} passingScore={data.passingScore} />
        ) : (
          <p className="text-sm text-slate-500">Chưa có tiêu chí.</p>
        )}
      </section>
    </div>
  );
}

/** Nút "Hướng dẫn" cho người nộp: quyết định, nội dung hướng dẫn và thang điểm của đợt. */
export function RoundGuideButton({ roundId }: { roundId: string }) {
  const [open, setOpen] = useState(false);
  const detail = useQuery({
    queryKey: ["round-guide", roundId],
    queryFn: async () => (await innovationRoundApi.getById(roundId)).data.result,
    enabled: open,
  });
  const d = detail.data?.innovationDecisionResponse;
  return (
    <>
      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
        <CircleHelp className="h-4 w-4" />
        Hướng dẫn
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-[#21409A]">Hướng dẫn sáng kiến</DialogTitle>
            <DialogDescription>{detail.data?.innovationRound?.name ?? ""}</DialogDescription>
          </DialogHeader>
          {detail.isLoading ? (
            <p role="status" className="py-6 text-center text-sm text-slate-500">
              Đang tải…
            </p>
          ) : detail.isError ? (
            <p role="alert" className="py-6 text-center text-sm text-red-700">
              {getErrorMessage(detail.error, "Không tải được hướng dẫn")}
            </p>
          ) : !d ? (
            <p className="py-6 text-center text-sm text-slate-500">Đợt chưa có quyết định.</p>
          ) : (
            <DecisionOverview
              data={{
                decisionNumber: d.decisionNumber,
                title: d.title,
                issuedDate: d.issuedDate,
                file: d.decisionFileName ? { decisionId: d.innovation_decision_id, name: d.decisionFileName } : null,
                contentGuide: d.contentGuide,
                criteria: criteriaOf(d),
                passingScore: d.passingScore ?? 80,
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
