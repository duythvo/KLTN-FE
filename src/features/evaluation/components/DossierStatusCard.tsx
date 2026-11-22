import type { ReactNode } from "react";
import { differenceInCalendarDays, format } from "date-fns";
import { Check, CheckCircle2, Clock3, Lock, PenLine, ShieldAlert, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { EvaluationAction, EvaluationActionLogDto } from "@/services/evaluation.types";
import { CHECK_STATE, type TitleCheck } from "../eligibilityChecklist";

interface Props {
  status?: string;
  history?: EvaluationActionLogDto[];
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
export function DossierStatusCard({ status, history, needsParty, locked, returnReason, personalDeadline, reviewDeadline, titles, actions }: Props) {
  const lastAt = (...actions: EvaluationAction[]) =>
    [...(history ?? [])].reverse().find((h) => actions.includes(h.action))?.createdAt;

  const steps = [
    { key: "draft", label: "Kê khai" },
    { key: "submit", label: "Nộp hồ sơ", at: lastAt("SUBMITTED", "RESUBMITTED") },
    ...(needsParty ? [{ key: "party", label: "Chi bộ nhận xét", at: lastAt("PARTY_REVIEWED") }] : []),
    { key: "unit", label: "Đơn vị duyệt", at: lastAt("APPROVED") },
    { key: "meeting", label: "Bình xét tại đơn vị" },
    { key: "school", label: "Trường phê duyệt" },
  ];
  const idx = (key: string) => steps.findIndex((s) => s.key === key);
  const current =
    status === "SUBMITTED" ? idx(needsParty ? "party" : "unit")
    : status === "PARTY_REVIEWED" ? idx("unit")
    : status === "UNIT_APPROVED" ? idx("meeting")
    : status === "UNIT_REVIEWED" ? idx("school")
    : status === "FINAL_APPROVED" ? steps.length
    : 0;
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
      tone: "neutral", icon: Clock3, title: "Đang chờ Hội đồng Thi đua – Khen thưởng Trường xét duyệt",
      body: "Đơn vị đã bình xét xong. Bạn không cần làm gì thêm.",
    }
    : { tone: "success", icon: CheckCircle2, title: "Trường đã phê duyệt hồ sơ", body: "Quy trình đánh giá năm học này đã hoàn tất." };
  const tone = TONE[next.tone];

  return (
    <Card className="overflow-hidden border border-slate-200 shadow-xs">
      <ol className="flex px-2 pt-5 pb-4 sm:px-6" aria-label="Tiến trình hồ sơ">
        {steps.map((s, i) => {
          const done = i < current;
          const now = i === current;
          const returned = now && status === "RETURNED";
          return (
            <li key={s.key} aria-current={now ? "step" : undefined} className="relative flex flex-1 flex-col items-center px-1 text-center">
              {i > 0 && (
                <span aria-hidden className={cn("absolute top-3.5 right-1/2 h-0.5 w-full -translate-y-1/2", i <= current ? "bg-[#21409A]" : "bg-slate-200")} />
              )}
              <span
                className={cn(
                  "relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold",
                  done && "bg-[#21409A] text-white",
                  now && !returned && "bg-white text-[#21409A] ring-2 ring-[#21409A]",
                  returned && "bg-white text-rose-600 ring-2 ring-rose-500",
                  !done && !now && "bg-white text-slate-400 ring-1 ring-slate-300",
                )}
              >
                {done ? <Check className="h-4 w-4" aria-label="Đã xong" /> : i + 1}
              </span>
              <span className={cn("mt-2 text-sm leading-tight", done || now ? "font-medium text-slate-900" : "text-slate-500")}>{s.label}</span>
              {done && "at" in s && s.at && (
                <span className="mt-0.5 text-sm text-slate-500">{format(new Date(s.at), "dd/MM")}</span>
              )}
            </li>
          );
        })}
      </ol>

      <div className={cn("flex flex-col gap-4 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center", tone.box)}>
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", tone.icon)}>
          <next.icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-slate-900">{next.title}</h2>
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
              <Button asChild size="sm" className="bg-[#21409A] text-white hover:bg-[#1a347d]">
                <a href="#ky-nop">Đến phần ký và nộp</a>
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
