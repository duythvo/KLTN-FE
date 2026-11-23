import type { ReactNode } from "react";
import { differenceInCalendarDays, format } from "date-fns";
import { ProgressSteps } from "@/components/common/ProgressSteps";
import { CheckCircle2, Clock3, Lock, PenLine, ShieldAlert, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { EvaluationActionLogDto } from "@/services/evaluation.types";
import { dossierSteps, type MyJourney } from "../dossierSteps";
import { CHECK_STATE, type TitleCheck } from "../eligibilityChecklist";

interface Props {
  status?: string;
  history?: EvaluationActionLogDto[];
  /** Giai đoạn trường: khoa đã nộp / Hội đồng đang thẩm định / chờ quyết định. */
  journey?: MyJourney | null;
  /** Viên chức quản lý là Đảng viên: có thêm bước Chi bộ nhận xét (Mẫu 03). */
  needsParty: boolean;
  /** Hết hạn hoặc đợt đã đóng: không sửa được nữa. */
  locked: boolean;
  returnReason?: string;
  personalDeadline?: string;
  reviewDeadline?: string;
  titles?: TitleCheck[] | null;
  /** Nút tải hồ sơ khi đã nộp. */
  actions?: ReactNode;
}

type Tone = "neutral" | "danger" | "success";
const TONE: Record<Tone, { box: string; icon: string }> = {
  neutral: { box: "bg-slate-50", icon: "bg-white text-[#21409A] ring-1 ring-slate-200" },
  danger: { box: "bg-rose-50", icon: "bg-white text-rose-600 ring-1 ring-rose-200" },
  success: { box: "bg-emerald-50", icon: "bg-white text-emerald-600 ring-1 ring-emerald-200" },
};

const fmt = (iso?: string) => (iso ? format(new Date(iso), "HH:mm, dd/MM/yyyy") : "");
const daysLeft = (iso?: string) => {
  if (!iso) return "";
  const n = differenceInCalendarDays(new Date(iso), new Date());
  return n > 0 ? `, còn ${n} ngày` : n === 0 ? ", hết hạn trong hôm nay" : "";
};

/** Hồ sơ đang ở bước nào, đã xong những bước nào, và người dùng cần làm gì tiếp theo. */
export function DossierStatusCard({ status, history, journey, needsParty, locked, returnReason, personalDeadline, reviewDeadline, titles, actions }: Props) {
  const { steps, current } = dossierSteps(status, history, needsParty, journey);
  const editing = status === "DRAFT" || status === "RETURNED";

  const next: { tone: Tone; icon: typeof Clock3; title: string; body: string; toSubmit?: boolean } =
    editing && locked ? {
      tone: "danger", icon: Lock, title: "Trang kê khai đã khóa",
      body: status === "RETURNED"
        ? `Hạn nộp lại đã hết lúc ${fmt(reviewDeadline)}. Bạn chỉ xem lại được nội dung đã lưu.`
        : "Đã hết hạn nộp hoặc đợt đánh giá đã đóng. Bạn chỉ xem lại được nội dung đã lưu.",
    }
    : status === "RETURNED" ? {
      tone: "danger", icon: ShieldAlert, title: "Hồ sơ bị trả về để sửa",
      body: `${returnReason ? `Lý do: ${returnReason}. ` : ""}Sửa rồi ký và nộp lại trước ${fmt(reviewDeadline)}${daysLeft(reviewDeadline)}.`,
      toSubmit: true,
    }
    : status === "DRAFT" ? {
      tone: "neutral", icon: PenLine, title: "Hoàn thành kê khai, sau đó ký và nộp",
      body: personalDeadline ? `Hạn nộp ${fmt(personalDeadline)}${daysLeft(personalDeadline)}. Bản nháp được lưu, bạn có thể quay lại làm tiếp.` : "Bản nháp được lưu, bạn có thể quay lại làm tiếp.",
      toSubmit: true,
    }
    : status === "SUBMITTED" && needsParty ? {
      tone: "neutral", icon: Clock3, title: "Đang chờ Bí thư Chi bộ nhận xét (Mẫu 03)",
      body: "Bạn không cần làm gì thêm. Sau khi Chi bộ nhận xét, hồ sơ chuyển đến Trưởng đơn vị duyệt.",
    }
    : status === "SUBMITTED" || status === "PARTY_REVIEWED" ? {
      tone: "neutral", icon: Clock3, title: "Đang chờ Trưởng đơn vị duyệt",
      body: `Bạn không cần làm gì thêm.${reviewDeadline ? ` Hạn duyệt ${fmt(reviewDeadline)}.` : ""} Hồ sơ chưa được duyệt sẽ không vào danh sách bình xét.`,
    }
    : status === "UNIT_APPROVED" ? {
      tone: "neutral", icon: Users, title: "Hồ sơ đã vào danh sách bình xét của đơn vị",
      body: "Đơn vị sẽ họp bình xét và bỏ phiếu. Kết quả sẽ cập nhật tại đây.",
    }
    : status === "UNIT_REVIEWED" ? {
      tone: "neutral", icon: Clock3, title: steps[current]?.waiting ?? "Đang chờ Hội đồng Thi đua – Khen thưởng Trường xét duyệt",
      body: "Đơn vị đã bình xét xong. Bạn không cần làm gì thêm, kết quả sẽ cập nhật tại đây.",
    }
    : { tone: "success", icon: CheckCircle2, title: "Trường đã phê duyệt hồ sơ", body: "Quy trình đánh giá năm học này đã hoàn tất." };
  const tone = TONE[next.tone];

  return (
    <Card className="overflow-hidden border border-slate-200 shadow-xs">
      <ProgressSteps steps={steps} current={current} error={status === "RETURNED"} className="px-2 pt-5 pb-4 sm:px-6" />

      <div className={cn("flex flex-col gap-4 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center", tone.box)}>
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", tone.icon)}>
          <next.icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-primary">{next.title}</h2>
          <p className="mt-0.5 max-w-prose text-sm leading-relaxed text-slate-600">{next.body}</p>
          {editing && !locked && titles && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-700">
              {titles.map((t) => (
                <span key={t.key} className="inline-flex items-center gap-1.5">
                  {t.name}
                  <Badge className="text-sm" variant={CHECK_STATE[t.state].badge}>{CHECK_STATE[t.state].label}</Badge>
                </span>
              ))}
              <a href="#danh-hieu" className="font-medium text-[#21409A] underline-offset-4 hover:underline">Xem điều kiện</a>
            </div>
          )}
        </div>
        {(next.toSubmit && !locked) || actions ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            {actions}
            {next.toSubmit && !locked && (
              <Button asChild size="sm" className="bg-[#21409A] text-white hover:bg-[#1b347d]">
                <a href="#ky-nop">Đến phần ký và nộp</a>
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
