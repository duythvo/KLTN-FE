import { useState, useEffect } from "react";
import { Award, CheckCircle2, XCircle, AlertCircle, HelpCircle, ShieldCheck } from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, PersonalEligibilitySummaryDto } from "@/services/evaluation.types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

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

        <div className="w-64">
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
      </div>

      {loading ? (
        <div className="py-16 text-center text-slate-500">Đang đối soát điều kiện thi đua...</div>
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
                    className={summary.ldttResult.eligible ? "bg-blue-600 text-white" : ""}
                  >
                    LĐTT: {summary.ldttResult.eligible ? "ĐẠT" : "KHÔNG ĐẠT"}
                  </Badge>
                  <Badge
                    variant={summary.cstdcsResult.eligible ? "default" : "secondary"}
                    className={summary.cstdcsResult.eligible ? "bg-amber-600 text-white" : ""}
                  >
                    CSTĐCS: {summary.cstdcsResult.eligible ? "ĐẠT" : "KHÔNG ĐẠT"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Details 2 Columns: LĐTT vs CSTĐCS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* LĐTT Card */}
            <Card className="border border-slate-200">
              <CardHeader className="bg-slate-50/60 pb-3 border-b">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base text-slate-800 font-bold">1. Tiêu chuẩn Lao động tiên tiến</CardTitle>
                  {summary.ldttResult.eligible ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                </div>
                <CardDescription>Căn cứ Khoản 1.1 Điều 2 Công văn 882</CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-sm">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#21409A] mt-0.5 shrink-0" />
                  <span className="text-slate-700">
                    Xếp loại năm: <strong>Hoàn thành tốt nhiệm vụ trở lên</strong>
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#21409A] mt-0.5 shrink-0" />
                  <span className="text-slate-700">
                    Xếp loại tháng: Đạt tối thiểu 10 tháng loại A (hoặc 11 tháng nếu không nghỉ chế độ). Không có tháng C hoặc D.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#21409A] mt-0.5 shrink-0" />
                  <span className="text-slate-700">Kỷ luật: Không bị xử lý kỷ luật từ mức Khiển trách trở lên.</span>
                </div>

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
                  <CardTitle className="text-base text-slate-800 font-bold">2. Tiêu chuẩn Chiến sĩ thi đua cơ sở</CardTitle>
                  {summary.cstdcsResult.eligible ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                </div>
                <CardDescription>Căn cứ Khoản 1.2 Điều 2 Công văn 882</CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-sm">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <span className="text-slate-700">Tiền đề: Đạt danh hiệu Lao động tiên tiến.</span>
                </div>
                <div className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <span className="text-slate-700">Xếp loại tháng: Đạt tối thiểu 11 tháng loại A trong năm học.</span>
                </div>
                <div className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <span className="text-slate-700">
                    Sáng kiến: Có sáng kiến kinh nghiệm hoặc đề tài NCKH đã được Hội đồng nghiệm thu/công nhận đạt.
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
