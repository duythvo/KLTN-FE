import { useState, useEffect } from "react";
import {
  Award,
  CheckCircle2,
  XCircle,
  AlertCircle,
  HelpCircle,
  RotateCw,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, PersonalEligibilitySummaryDto, MonthlyRatingGrade } from "@/services/evaluation.types";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { EVALUATION_ADMIN_MESSAGES as MSG } from "@/constants/messages-evaluation-admin";

const ACADEMIC_MONTH_LABELS = [
  "Tháng 8",
  "Tháng 9",
  "Tháng 10",
  "Tháng 11",
  "Tháng 12",
  "Tháng 1",
  "Tháng 2",
  "Tháng 3",
  "Tháng 4",
  "Tháng 5",
  "Tháng 6",
  "Tháng 7",
];

function getGradeBadge(grade?: MonthlyRatingGrade) {
  switch (grade) {
    case "A":
      return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">A</span>;
    case "B":
      return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 text-[#21409A] border border-blue-200">B</span>;
    case "C":
      return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">C</span>;
    case "D":
      return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-red-50 text-red-600 border border-red-200">D</span>;
    case "NGHI_THAI_SAN":
      return <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-slate-50 text-slate-700 border border-slate-200">Thai sản</span>;
    case "NGHI_OM":
      return <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-slate-50 text-slate-700 border border-slate-200">Nghỉ ốm</span>;
    default:
      return <span className="px-1.5 py-0.5 rounded text-xs text-slate-400 border border-slate-200">—</span>;
  }
}

function formatAnnualRating(rating?: string) {
  switch (rating) {
    case "HOAN_THANH_XUAT_SAC_NHIEM_VU":
      return "Hoàn thành xuất sắc nhiệm vụ";
    case "HOAN_THANH_TOT_NHIEM_VU":
      return "Hoàn thành tốt nhiệm vụ";
    case "HOAN_THANH_NHIEM_VU":
      return "Hoàn thành nhiệm vụ";
    case "KHONG_HOAN_THANH_NHIEM_VU":
      return "Không hoàn thành nhiệm vụ";
    default:
      return "Chưa có xếp loại năm (chờ đánh giá)";
  }
}

function formatDiscipline(discipline?: string) {
  switch (discipline) {
    case "REPRIMAND":
      return "Khiển trách";
    case "WARNING":
      return "Cảnh cáo";
    case "DEMOTION":
      return "Hạ bậc lương";
    case "DISMISSAL":
      return "Buộc thôi việc";
    case "NONE":
    case null:
    case undefined:
    case "":
      return "Không có hồ sơ kỷ luật";
    default:
      return discipline;
  }
}

export default function MyEligibilityPage() {
  const [activePeriod, setActivePeriod] = useState<PeriodResponseDto | null>(null);
  const [summary, setSummary] = useState<PersonalEligibilitySummaryDto | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        // Chỉ lấy đợt đang mở (OPEN)
        const active = (data || []).find((p) => p.status === "OPEN") || null;
        setActivePeriod(active);
        if (active) {
          checkEligibility(active.id);
        }
      })
      .catch((err) => toast.error(getErrorMessage(err, MSG.loadPeriodsFailed)));
  }, []);

  const checkEligibility = async (periodId: string) => {
    if (!periodId) return;
    setLoading(true);
    try {
      const res = await evaluationApi.getMyEligibility(periodId);
      setSummary(res);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, MSG.loadEligibilityFailed));
      setSummary(null);
    } finally {
      setLoading(false);
    }
  };

  const renderTitleBadge = (title?: string) => {
    switch (title) {
      case "TITLE_CSTDCS":
        return (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 font-semibold text-base">
            <Award className="h-5 w-5 text-amber-600" />
            Chiến sĩ thi đua cơ sở (CSTĐCS)
          </div>
        );
      case "TITLE_LDTT_CN":
        return (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[#21409A] font-semibold text-base">
            <Award className="h-5 w-5" />
            Lao động tiên tiến (LĐTT)
          </div>
        );
      default:
        return (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 font-semibold text-base">
            <AlertCircle className="h-5 w-5 text-slate-400" />
            Chưa đủ điều kiện xét danh hiệu thi đua
          </div>
        );
    }
  };

  // Metrics extraction
  const snapshot = summary?.snapshot;
  const monthlyGrades = (snapshot?.monthlyRatings as MonthlyRatingGrade[]) || [];
  const countA = Number(
    summary?.ldttResult?.metrics?.countMonthsA ?? monthlyGrades.filter((g) => g === "A").length
  );
  const countB = Number(
    summary?.ldttResult?.metrics?.countMonthsB ?? monthlyGrades.filter((g) => g === "B").length
  );
  const countC = Number(
    summary?.ldttResult?.metrics?.countMonthsC ?? monthlyGrades.filter((g) => g === "C").length
  );
  const countD = Number(
    summary?.ldttResult?.metrics?.countMonthsD ?? monthlyGrades.filter((g) => g === "D").length
  );
  const requiredMonthsA = Number(summary?.ldttResult?.metrics?.requiredMonthsA ?? 11);
  const totalMonths = monthlyGrades.length > 0 ? monthlyGrades.length : 12;

  // Criteria checks for LĐTT
  const isLdttAnnualOk =
    snapshot?.annualRating === "HOAN_THANH_TOT_NHIEM_VU" ||
    snapshot?.annualRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU";
  const isLdttMonthOk = countA >= requiredMonthsA && countC === 0 && countD === 0;
  const isDisciplineOk =
    !snapshot?.maxDisciplineSeverity || snapshot.maxDisciplineSeverity === "NONE";
  const isQuotaOk =
    !snapshot?.isFacultyMember || (snapshot.teachingQuotaMet && snapshot.nckhQuotaMet);

  // Criteria checks for CSTĐCS - BẮT BUỘC Hoàn thành xuất sắc nhiệm vụ
  const hasInnovation = Boolean(
    summary?.cstdcsResult?.metrics?.hasApprovedInnovation ?? snapshot?.hasApprovedInnovation
  );
  const isCstdcsAnnualOk = snapshot?.annualRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU";
  const isCstdcsMonthOk = countA >= 11;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Điều kiện thi đua" }]}
        title="Điều kiện thi đua cá nhân"
        actions={
          <>
            {activePeriod ? (
              <Badge variant="outline" className="text-xs">
                Năm học {activePeriod.academicYear}
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-xs">
                Chưa có đợt đang mở
              </Badge>
            )}
            <Button
              onClick={() => activePeriod && checkEligibility(activePeriod.id)}
              disabled={loading || !activePeriod}
              size="sm"
              className="bg-[#21409A] hover:bg-[#1a337a] text-white gap-1.5 shadow-xs"
            >
              <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Kiểm tra lại
            </Button>
          </>
        }
      />

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500 flex flex-col items-center justify-center gap-2">
          <RotateCw className="h-5 w-5 animate-spin text-[#21409A]" />
          <span>Đang đối soát điều kiện thi đua...</span>
        </div>
      ) : !summary ? (
        <Card className="border border-dashed border-slate-300 text-center py-12 shadow-none">
          <CardContent>
            <HelpCircle className="h-5 w-5 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">
              {activePeriod
                ? "Chưa có dữ liệu xếp loại tháng của bạn trong đợt này."
                : "Chưa có đợt đánh giá đang mở."}
            </p>
            {activePeriod && (
              <p className="text-xs text-slate-500 mt-1">
                Liên hệ Thư ký đơn vị hoặc Phòng TC-HC để kiểm tra dữ liệu xếp loại tháng.
              </p>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Highest Eligible Title */}
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-slate-900">
                {summary.fullName} <span className="font-mono text-sm font-normal text-slate-500">({summary.personalId})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <span className="text-xs text-slate-500 block mb-1.5">Danh hiệu cao nhất đủ điều kiện</span>
                  {renderTitleBadge(summary.highestEligibleTitle)}
                </div>

                <div className="flex gap-2">
                  <Badge variant={summary.ldttResult.eligible ? "success" : "destructive"}>
                    LĐTT: {summary.ldttResult.eligible ? "Đạt" : "Không đạt"}
                  </Badge>
                  <Badge variant={summary.cstdcsResult.eligible ? "success" : "destructive"}>
                    CSTĐCS: {summary.cstdcsResult.eligible ? "Đạt" : "Không đạt"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 12-Month Rating Breakdown Strip */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Xếp loại 12 tháng
                </CardTitle>
                <div className="text-xs text-slate-500 font-medium space-x-2">
                  <span className="text-emerald-700 font-semibold">Loại A: {countA}</span>
                  <span>•</span>
                  <span className="text-[#21409A]">Loại B: {countB}</span>
                  <span>•</span>
                  <span className="text-amber-700">Loại C: {countC}</span>
                  <span>•</span>
                  <span className="text-red-600">Loại D: {countD}</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2 text-center pt-1">
                {ACADEMIC_MONTH_LABELS.map((label, idx) => {
                  const grade = monthlyGrades[idx];
                  return (
                    <div
                      key={label}
                      className="p-2 rounded-lg border border-slate-200 bg-slate-50 flex flex-col items-center justify-between gap-1"
                    >
                      <span className="text-[11px] font-medium text-slate-500">{label.replace("Tháng ", "T")}</span>
                      <div>{getGradeBadge(grade)}</div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Details 2 Columns: LĐTT vs CSTĐCS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* LĐTT Card */}
            <Card className="border border-slate-200 shadow-xs">
              <CardHeader className="pb-3 border-b border-slate-200">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold text-slate-900">
                    Tiêu chuẩn Lao động tiên tiến
                  </CardTitle>
                  {summary.ldttResult.eligible ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                </div>
                <CardDescription className="text-xs text-slate-500">Căn cứ Khoản 1.1 Điều 2 Công văn 882</CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-sm">
                {/* 1. Xếp loại năm */}
                <div className="flex items-start gap-2">
                  {isLdttAnnualOk ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <span className="text-slate-700">
                    Xếp loại năm (Tự khai / Dự kiến): <strong>{formatAnnualRating(snapshot?.annualRating)}</strong> (yêu cầu từ Hoàn thành tốt nhiệm vụ trở lên)
                  </span>
                </div>

                {/* 2. Xếp loại tháng */}
                <div className="flex items-start gap-2">
                  {isLdttMonthOk ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <span className="text-slate-700">
                    Xếp loại tháng: <strong>{countA}/{totalMonths} tháng đạt loại A</strong> (yêu cầu tối thiểu {requiredMonthsA} tháng A
                    {countC + countD > 0 ? `, có ${countC + countD} tháng C/D` : ", không có tháng C hoặc D"})
                  </span>
                </div>

                {/* 3. Kỷ luật */}
                <div className="flex items-start gap-2">
                  {isDisciplineOk ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <span className="text-slate-700">
                    Kỷ luật: <strong>{formatDiscipline(snapshot?.maxDisciplineSeverity)}</strong> (yêu cầu không bị xử lý kỷ luật từ mức Khiển trách trở lên)
                  </span>
                </div>

                {/* 4. Định mức giảng viên (nếu có) */}
                {snapshot?.isFacultyMember && (
                  <div className="flex items-start gap-2">
                    {isQuotaOk ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                    )}
                    <span className="text-slate-700">
                      Định mức Giảng dạy & NCKH: <strong>{isQuotaOk ? "Đã đạt 100%" : "Chưa hoàn thành định mức"}</strong>
                    </span>
                  </div>
                )}

                {!summary.ldttResult.eligible && summary.ldttResult.failedReasons.length > 0 && (
                  <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600 space-y-1">
                    <span className="font-semibold block">Lý do chưa đạt:</span>
                    {summary.ldttResult.failedReasons.map((r, i) => (
                      <div key={i}>• {r}</div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* CSTĐCS Card */}
            <Card className="border border-slate-200 shadow-xs">
              <CardHeader className="pb-3 border-b border-slate-200">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold text-slate-900">
                    Tiêu chuẩn Chiến sĩ thi đua cơ sở
                  </CardTitle>
                  {summary.cstdcsResult.eligible ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                </div>
                <CardDescription className="text-xs text-slate-500">Căn cứ Khoản 1.2 Điều 2 Công văn 882</CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-sm">
                {/* 1. Tiền đề LĐTT */}
                <div className="flex items-start gap-2">
                  {summary.ldttResult.eligible ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <span className="text-slate-700">
                    Tiền đề: <strong>{summary.ldttResult.eligible ? "Đạt danh hiệu Lao động tiên tiến" : "Chưa đạt danh hiệu Lao động tiên tiến"}</strong>
                  </span>
                </div>

                {/* 2. Tiêu chuẩn thành tích / Xếp loại năm */}
                <div className="flex items-start gap-2">
                  {isCstdcsAnnualOk ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <span className="text-slate-700">
                    Xếp loại năm: <strong>{formatAnnualRating(snapshot?.annualRating)}</strong> (bắt buộc phải tự xếp loại hoặc đạt <strong>Hoàn thành xuất sắc nhiệm vụ</strong>)
                  </span>
                </div>

                {/* 3. Xếp loại tháng */}
                <div className="flex items-start gap-2">
                  {isCstdcsMonthOk ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <span className="text-slate-700">
                    Xếp loại tháng: <strong>{countA}/{totalMonths} tháng đạt loại A</strong> (yêu cầu tối thiểu 11 tháng A trong năm học)
                  </span>
                </div>

                {/* 4. Sáng kiến / NCKH */}
                <div className="flex items-start gap-2">
                  {hasInnovation ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <span className="text-slate-700">
                    Sáng kiến / NCKH: <strong>{hasInnovation ? "Có sáng kiến được Hội đồng công nhận" : "Chưa có sáng kiến hoặc đề tài NCKH được công nhận"}</strong>
                  </span>
                </div>

                {!summary.cstdcsResult.eligible && summary.cstdcsResult.failedReasons.length > 0 && (
                  <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600 space-y-1">
                    <span className="font-semibold block">Lý do chưa đạt:</span>
                    {summary.cstdcsResult.failedReasons.map((r, i) => (
                      <div key={i}>• {r}</div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
