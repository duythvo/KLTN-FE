import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Users,
  Award,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { PeriodResponseDto } from "@/services/evaluation.types";

export interface EvaluationWorkflowTrackerProps {
  period?: PeriodResponseDto | null;
  role?: "STAFF" | "UNIT_MANAGER" | "COUNCIL";
  userDossierStatus?: string; // DRAFT, SUBMITTED, RETURNED, etc.
  unitDossierStatus?: string; // DRAFT, SUBMITTED, APPROVED, etc.
  onActionClick?: (actionKey: string) => void;
}

export type PeriodWorkflowStage =
  | "STAGE_1_INDIVIDUAL"
  | "STAGE_2_UNIT"
  | "STAGE_3_COUNCIL"
  | "STAGE_4_DECISION";

export function getPeriodStage(period?: PeriodResponseDto | null): PeriodWorkflowStage {
  if (!period) return "STAGE_1_INDIVIDUAL";
  if (period.status === "CLOSED") return "STAGE_4_DECISION";

  const now = new Date();
  const personalDeadline = period.personalDeadline ? new Date(period.personalDeadline) : null;
  const unitDeadline = period.unitDeadline ? new Date(period.unitDeadline) : null;

  if (personalDeadline && now <= personalDeadline) {
    return "STAGE_1_INDIVIDUAL";
  }
  if (unitDeadline && now <= unitDeadline) {
    return "STAGE_2_UNIT";
  }
  return "STAGE_3_COUNCIL";
}

export default function EvaluationWorkflowTracker({
  period,
  role = "STAFF",
  userDossierStatus,
  unitDossierStatus,
  onActionClick,
}: EvaluationWorkflowTrackerProps) {
  const currentStage = getPeriodStage(period);

  const stages = [
    {
      id: "STAGE_1_INDIVIDUAL",
      step: 1,
      title: "Giai đoạn 1",
      name: "Cá nhân Tự đánh giá",
      desc: "Kê khai Mẫu 01/02 & Bổ sung lý lịch Mẫu 09/10",
      deadline: period?.personalDeadline
        ? `Hạn chót: ${new Date(period.personalDeadline).toLocaleDateString("vi-VN")}`
        : "Hạn chót: 10/07",
      icon: FileText,
    },
    {
      id: "STAGE_2_UNIT",
      step: 2,
      title: "Giai đoạn 2",
      name: "Đơn vị Họp & Bình xét",
      desc: "Họp đánh giá, chấm điểm Mẫu 06-08 & Bình xét thi đua",
      deadline: period?.unitDeadline
        ? `Hạn chót: ${new Date(period.unitDeadline).toLocaleDateString("vi-VN")}`
        : "Hạn chót: 20/07 16:00",
      icon: Users,
    },
    {
      id: "STAGE_3_COUNCIL",
      step: 3,
      title: "Giai đoạn 3",
      name: "Hội đồng Trường Thẩm định",
      desc: "Thẩm định hồ sơ toàn trường & Bỏ phiếu tín nhiệm",
      deadline: "Dự kiến: 21/07 - 31/07",
      icon: Award,
    },
    {
      id: "STAGE_4_DECISION",
      step: 4,
      title: "Giai đoạn 4",
      name: "Ban hành Quyết định",
      desc: "Hiệu trưởng ký quyết định khen thưởng & Lưu trữ",
      deadline: "Tháng 8",
      icon: ShieldCheck,
    },
  ];

  const getStageStatus = (stageId: string) => {
    const order = ["STAGE_1_INDIVIDUAL", "STAGE_2_UNIT", "STAGE_3_COUNCIL", "STAGE_4_DECISION"];
    const currentIndex = order.indexOf(currentStage);
    const stageIndex = order.indexOf(stageId);

    if (stageIndex < currentIndex) return "COMPLETED";
    if (stageIndex === currentIndex) return "IN_PROGRESS";
    return "UPCOMING";
  };

  return (
    <Card className="border border-blue-100 bg-linear-to-r from-blue-50/50 via-white to-indigo-50/40 shadow-xs mb-6 overflow-hidden">
      <CardContent className="p-4 sm:p-5 space-y-4">
        {/* Header timeline */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-[#21409A] text-white rounded-lg shadow-2xs">
              <Calendar className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                Quy trình Đánh giá & Thi đua Năm học {period?.academicYear || "2026 - 2027"}
              </h3>
              <p className="text-xs text-slate-500">
                Lộ trình 4 giai đoạn chuẩn hóa theo Nghị định 90/2020/NĐ-CP & Công văn 882/ĐHCN-TCHC
              </p>
            </div>
          </div>

          <Badge
            variant="outline"
            className="self-start sm:self-auto text-xs font-semibold border-blue-300 bg-blue-50 text-[#21409A]"
          >
            {currentStage === "STAGE_1_INDIVIDUAL" && "Đang ở Giai đoạn 1: Cá nhân kê khai"}
            {currentStage === "STAGE_2_UNIT" && "Đang ở Giai đoạn 2: Đơn vị Họp & Bình xét"}
            {currentStage === "STAGE_3_COUNCIL" && "Đang ở Giai đoạn 3: Hội đồng Trường thẩm định"}
            {currentStage === "STAGE_4_DECISION" && "Giai đoạn 4: Đã hoàn tất quyết định"}
          </Badge>
        </div>

        {/* 4-Step Visual Stepper */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {stages.map((st) => {
            const status = getStageStatus(st.id);
            const Icon = st.icon;

            return (
              <div
                key={st.id}
                className={`relative p-3 rounded-xl border transition-all text-xs flex flex-col justify-between ${
                  status === "IN_PROGRESS"
                    ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20 shadow-xs"
                    : status === "COMPLETED"
                    ? "border-emerald-200 bg-emerald-50/40 text-slate-700"
                    : "border-slate-200 bg-slate-50/50 opacity-75"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[11px] text-slate-500 uppercase tracking-wider">
                      {st.title}
                    </span>
                    {status === "COMPLETED" ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-[11px]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Đã qua
                      </span>
                    ) : status === "IN_PROGRESS" ? (
                      <span className="inline-flex items-center gap-1 text-blue-700 font-bold text-[11px] animate-pulse">
                        <Clock className="h-3.5 w-3.5 text-blue-600" />
                        Hiện tại
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[11px]">Sắp tới</span>
                    )}
                  </div>

                  <div className="flex items-start gap-2">
                    <div
                      className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                        status === "IN_PROGRESS"
                          ? "bg-blue-600 text-white"
                          : status === "COMPLETED"
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <strong className="block text-slate-900 font-bold text-xs">{st.name}</strong>
                      <p className="text-[11px] text-slate-500 leading-tight mt-0.5">{st.desc}</p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 mt-2 border-t border-slate-200/60 text-[11px] font-medium text-slate-600 flex items-center justify-between">
                  <span>{st.deadline}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Dynamic Contextual Action Card */}
        <div className="p-3.5 rounded-xl border bg-white shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 text-amber-900 rounded-lg shrink-0 mt-0.5">
              <AlertCircle className="h-4 w-4 text-amber-700" />
            </div>
            <div>
              <strong className="block text-slate-900 font-bold text-xs">
                {role === "STAFF"
                  ? currentStage === "STAGE_1_INDIVIDUAL"
                    ? userDossierStatus === "SUBMITTED"
                      ? "Bạn đã hoàn thành nộp hồ sơ tự đánh giá!"
                      : "Nhiệm vụ của bạn: Hoàn tất Kê khai & Tự đánh giá Mẫu 01/02"
                    : "Hồ sơ của bạn đang được cấp Đơn vị xem xét"
                  : currentStage === "STAGE_1_INDIVIDUAL"
                  ? "Đơn vị đang theo dõi tiến độ kê khai của cán bộ"
                  : currentStage === "STAGE_2_UNIT"
                  ? unitDossierStatus === "SUBMITTED"
                    ? "Đơn vị đã nộp trọn bộ hồ sơ lên Hội đồng Trường thẩm định"
                    : "Nhiệm vụ của Khoa: Tổ chức Họp, Đánh giá chất lượng & Bình xét thi đua"
                  : "Hồ sơ của Đơn vị đang được Hội đồng Trường thẩm định"}
              </strong>
              <p className="text-slate-600 mt-0.5">
                {role === "STAFF"
                  ? currentStage === "STAGE_1_INDIVIDUAL"
                    ? userDossierStatus === "SUBMITTED"
                      ? "Hồ sơ của bạn đã nộp thành công và đang chờ Khoa tổ chức họp đánh giá. Bạn có thể xuất file Word đã điền sẵn để lưu trữ."
                      : "Vui lòng hoàn thành bản tự đánh giá công tác và đăng ký danh hiệu thi đua trước thời hạn quy định."
                    : "Đơn vị đang tiến hành họp đánh giá chất lượng viên chức và bình xét danh hiệu thi đua năm học."
                  : currentStage === "STAGE_2_UNIT"
                  ? "Khoa cần in Phiếu bình xét để tổ chức họp offline, nhập kết quả họp vào hệ thống, xuất trọn bộ văn bản (Mẫu 01-08) và scan nộp cấp Trường."
                  : "Theo dõi tỷ lệ nộp hồ sơ của giảng viên và chuẩn bị tài liệu cho phiên họp cấp đơn vị."}
              </p>
            </div>
          </div>

          {onActionClick && (
            <div className="shrink-0 flex items-center gap-2 self-end sm:self-auto">
              {role === "UNIT_MANAGER" && currentStage === "STAGE_2_UNIT" && (
                <Button
                  size="sm"
                  onClick={() => onActionClick("MEETING_KIT")}
                  variant="outline"
                  className="h-8 text-xs border-blue-300 text-blue-700 hover:bg-blue-50"
                >
                  <FileText className="h-3.5 w-3.5 mr-1" />
                  In Phiếu Bầu Họp
                </Button>
              )}
              {role === "STAFF" && currentStage === "STAGE_1_INDIVIDUAL" && userDossierStatus !== "SUBMITTED" && (
                <Button
                  size="sm"
                  onClick={() => onActionClick("NAVIGATE_DOSSIER")}
                  className="bg-[#21409A] hover:bg-[#1a347d] text-white h-8 text-xs"
                >
                  Kê khai ngay <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
