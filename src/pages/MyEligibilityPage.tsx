import { useState, useEffect } from "react";
import {
  Award,
  CheckCircle2,
  XCircle,
  AlertCircle,
  HelpCircle,
  RotateCw,
  CalendarDays,
  FileCheck2,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, PersonalEligibilitySummaryDto, MonthlyRatingGrade } from "@/services/evaluation.types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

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
      return <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">A</span>;
    case "B":
      return <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200">B</span>;
    case "C":
      return <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">C</span>;
    case "D":
      return <span className="px-2 py-0.5 rounded text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">D</span>;
    case "NGHI_THAI_SAN":
      return <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-100 text-purple-700 border border-purple-200">Thai sản</span>;
    case "NGHI_OM":
      return <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200">Nghỉ ốm</span>;
    default:
      return <span className="px-1.5 py-0.5 rounded text-[10px] text-slate-400 border border-slate-200">—</span>;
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
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [summary, setSummary] = useState<PersonalEligibilitySummaryDto | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        setPeriods(data);
        const active = data.find((p) => p.status === "OPEN") || data[0];
        if (active) {
          setSelectedPeriodId(active.id);
        }
      })
      .catch((err) => toast.error(err.message || "Không thể tải đợt đánh giá"));
  }, []);

  const checkEligibility = async (periodId: string) => {
    if (!periodId) return;
    setLoading(true);
    try {
      const res = await evaluationApi.getMyEligibility(periodId);
      setSummary(res);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Chưa có dữ liệu đánh giá cho đợt này";
      toast.error(message);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPeriodId) {
      checkEligibility(selectedPeriodId);
    }
  }, [selectedPeriodId]);

  const renderTitleBadge = (title?: string) => {
    switch (title) {
      case "TITLE_CSTDCS":
        return (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 font-bold text-lg">
            <Award className="h-6 w-6 text-amber-600" />
            Chiến sĩ thi đua cơ sở (CSTĐCS)
          </div>
        );
      case "TITLE_LDTT_CN":
        return (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-800 font-bold text-lg">
            <Award className="h-6 w-6 text-blue-600" />
            Lao động tiên tiến (LĐTT)
          </div>
        );
      default:
        return (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 border border-slate-300 text-slate-600 font-semibold text-base">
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

  // Criteria checks for CSTĐCS
  const hasInnovation = Boolean(
    summary?.cstdcsResult?.metrics?.hasApprovedInnovation ?? snapshot?.hasApprovedInnovation
  );
  const isCstdcsAnnualOrInnovationOk =
    snapshot?.annualRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU" || hasInnovation;
  const isCstdcsMonthOk = countA >= 11;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="border-b pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Award className="h-6 w-6 text-[#21409A]" />
            Tra cứu Sơ bộ Điều kiện Thi đua Cá nhân
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Động cơ quy tắc tự động đối soát điều kiện xét danh hiệu Lao động tiên tiến và Chiến sĩ thi đua cơ sở theo CV 882.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-56">
            <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
              <SelectTrigger>
                <SelectValue placeholder="Chọn năm học" />
              </SelectTrigger>
              <SelectContent>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    Năm học {p.academicYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={() => checkEligibility(selectedPeriodId)}
            disabled={loading || !selectedPeriodId}
            className="bg-[#21409A] hover:bg-[#1a337a] text-white flex items-center gap-1.5 shadow-xs"
          >
            <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Kiểm tra điều kiện
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
          <RotateCw className="h-6 w-6 animate-spin text-[#21409A]" />
          <span>Đang đối soát điều kiện thi đua...</span>
        </div>
      ) : !summary ? (
        <Card className="border-dashed border-2 text-center py-12">
          <CardContent>
            <HelpCircle className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600">
              Không tìm thấy dữ liệu điểm tháng hoặc hồ sơ của bạn trong đợt này.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Vui lòng liên hệ Thư ký đơn vị hoặc Phòng TC-HC để kiểm tra file nạp xếp loại tháng.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Hero Card: Highest Eligible Title */}
          <Card className="border border-slate-200 bg-gradient-to-r from-slate-50 via-white to-blue-50/30 shadow-xs">
            <CardHeader className="pb-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Kết quả thẩm định tự động
              </span>
              <CardTitle className="text-xl text-slate-800">
                Cán bộ: <span className="text-[#21409A]">{summary.fullName}</span> ({summary.personalId})
              </CardTitle>
              <CardDescription>
                Dựa trên điểm 12 tháng, kết quả xếp loại năm, kỷ luật và thẩm định sáng kiến từ Hội đồng.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <span className="text-xs text-slate-500 block mb-1">Danh hiệu cao nhất đủ điều kiện đăng ký:</span>
                  {renderTitleBadge(summary.highestEligibleTitle)}
                </div>

                <div className="flex gap-2">
                  <Badge
                    variant={summary.ldttResult.eligible ? "default" : "secondary"}
                    className={summary.ldttResult.eligible ? "bg-blue-600 text-white font-medium" : "bg-slate-200 text-slate-700"}
                  >
                    LĐTT: {summary.ldttResult.eligible ? "ĐẠT" : "KHÔNG ĐẠT"}
                  </Badge>
                  <Badge
                    variant={summary.cstdcsResult.eligible ? "default" : "secondary"}
                    className={summary.cstdcsResult.eligible ? "bg-amber-600 text-white font-medium" : "bg-slate-200 text-slate-700"}
                  >
                    CSTĐCS: {summary.cstdcsResult.eligible ? "ĐẠT" : "KHÔNG ĐẠT"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 12-Month Rating Breakdown Strip */}
          <Card className="border border-slate-200 shadow-2xs">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#21409A]" />
                  Điểm xếp loại 12 tháng năm học (Academic Year Ratings)
                </CardTitle>
                <div className="text-xs text-slate-500 font-medium space-x-2">
                  <span className="text-emerald-700 font-bold">Loại A: {countA}</span>
                  <span>•</span>
                  <span className="text-blue-700">Loại B: {countB}</span>
                  <span>•</span>
                  <span className="text-amber-700">Loại C: {countC}</span>
                  <span>•</span>
                  <span className="text-rose-700">Loại D: {countD}</span>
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
                      className="p-2 rounded-lg border border-slate-100 bg-slate-50/70 flex flex-col items-center justify-between gap-1"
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
            <Card className="border border-slate-200">
              <CardHeader className="bg-slate-50/60 pb-3 border-b">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base text-slate-800 font-bold flex items-center gap-2">
                    <FileCheck2 className="h-4 w-4 text-[#21409A]" />
                    1. Tiêu chuẩn Lao động tiên tiến
                  </CardTitle>
                  {summary.ldttResult.eligible ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                </div>
                <CardDescription>Căn cứ Khoản 1.1 Điều 2 Công văn 882</CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-sm">
                {/* 1. Xếp loại năm */}
                <div className="flex items-start gap-2">
                  {isLdttAnnualOk ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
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
                    <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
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
                    <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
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
                      <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                    )}
                    <span className="text-slate-700">
                      Định mức Giảng dạy & NCKH: <strong>{isQuotaOk ? "Đã đạt 100%" : "Chưa hoàn thành định mức"}</strong>
                    </span>
                  </div>
                )}

                {!summary.ldttResult.eligible && summary.ldttResult.failedReasons.length > 0 && (
                  <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 space-y-1">
                    <span className="font-bold block">Lý do chưa đạt:</span>
                    {summary.ldttResult.failedReasons.map((r, i) => (
                      <div key={i}>• {r}</div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* CSTĐCS Card */}
            <Card className="border border-slate-200">
              <CardHeader className="bg-slate-50/60 pb-3 border-b">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base text-slate-800 font-bold flex items-center gap-2">
                    <Award className="h-4 w-4 text-amber-600" />
                    2. Tiêu chuẩn Chiến sĩ thi đua cơ sở
                  </CardTitle>
                  {summary.cstdcsResult.eligible ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                </div>
                <CardDescription>Căn cứ Khoản 1.2 Điều 2 Công văn 882</CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-sm">
                {/* 1. Tiền đề LĐTT */}
                <div className="flex items-start gap-2">
                  {summary.ldttResult.eligible ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                  )}
                  <span className="text-slate-700">
                    Tiền đề: <strong>{summary.ldttResult.eligible ? "Đạt danh hiệu Lao động tiên tiến" : "Chưa đạt danh hiệu Lao động tiên tiến"}</strong>
                  </span>
                </div>

                {/* 2. Tiêu chuẩn thành tích / Xếp loại năm */}
                <div className="flex items-start gap-2">
                  {isCstdcsAnnualOrInnovationOk ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                  )}
                  <span className="text-slate-700">
                    Thành tích / Xếp loại năm: <strong>{hasInnovation ? "Có sáng kiến được công nhận đạt" : formatAnnualRating(snapshot?.annualRating)}</strong> (yêu cầu có Sáng kiến đạt hoặc Hoàn thành xuất sắc nhiệm vụ)
                  </span>
                </div>

                {/* 3. Xếp loại tháng */}
                <div className="flex items-start gap-2">
                  {isCstdcsMonthOk ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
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
                    <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                  )}
                  <span className="text-slate-700">
                    Sáng kiến / NCKH: <strong>{hasInnovation ? "1 sáng kiến cấp trường đã công nhận đạt" : "Chưa có sáng kiến kinh nghiệm hoặc đề tài NCKH được Hội đồng công nhận đạt"}</strong>
                  </span>
                </div>

                {!summary.cstdcsResult.eligible && summary.cstdcsResult.failedReasons.length > 0 && (
                  <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 space-y-1">
                    <span className="font-bold block">Lý do chưa đạt:</span>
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
