import { useState, useEffect } from "react";
import {
  FileText,
  Save,
  Send,
  CheckCircle2,
  ShieldAlert,
  Award,
  Info,
  AlertTriangle,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type {
  PeriodResponseDto,
  PersonalEvaluationResponseDto,
  PersonalEvaluationRequestDto,
  AnnualEvaluationRating,
  EvaluationFormType,
  PersonalEligibilitySummaryDto,
} from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function PersonalEvaluationDossierPage() {
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [dossier, setDossier] = useState<PersonalEvaluationResponseDto | null>(null);
  const [eligibility, setEligibility] = useState<PersonalEligibilitySummaryDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form states
  const [formType, setFormType] = useState<EvaluationFormType>("MAU_01_VIEN_CHUC");
  const [selfRating, setSelfRating] = useState<AnnualEvaluationRating>("HOAN_THANH_TOT_NHIEM_VU");
  const [registeredTitles, setRegisteredTitles] = useState<string[]>(["TITLE_LDTT_CN"]);
  const [strengths, setStrengths] = useState<string>("");
  const [weaknesses, setWeaknesses] = useState<string>("");
  const [remedies, setRemedies] = useState<string>("");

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
      .catch((err) => {
        const message = err?.response?.data?.message || err?.message || "Lỗi tải đợt đánh giá";
        toast.error(message);
      });
  }, []);

  const loadDossier = async (periodId: string) => {
    if (!periodId) return;
    setLoading(true);
    try {
      const [dossierRes, eligRes] = await Promise.allSettled([
        evaluationApi.getMyEvaluation(periodId),
        evaluationApi.getMyEligibility(periodId),
      ]);

      if (dossierRes.status === "fulfilled") {
        const data = dossierRes.value;
        setDossier(data);
        const rawForm = data.formType;
        const normalizedForm: EvaluationFormType =
          rawForm === "MAU_02_NGUOI_LAO_DONG" || rawForm === "MAU_06_NGUOI_LAO_DONG"
            ? "MAU_02_NGUOI_LAO_DONG"
            : "MAU_01_VIEN_CHUC";
        setFormType(normalizedForm);
        setSelfRating(data.selfRating || "HOAN_THANH_TOT_NHIEM_VU");
        setRegisteredTitles(data.registeredTitles || ["TITLE_LDTT_CN"]);
        setStrengths(data.strengths || "");
        setWeaknesses(data.weaknesses || "");
        setRemedies(data.remedies || "");
      } else {
        const err: any = dossierRes.reason;
        const message =
          err?.response?.data?.message || (err instanceof Error ? err.message : "Chưa thể lấy thông tin hồ sơ");
        toast.error(message);
      }

      if (eligRes.status === "fulfilled") {
        setEligibility(eligRes.value);
      } else {
        setEligibility(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPeriodId) {
      loadDossier(selectedPeriodId);
    }
  }, [selectedPeriodId]);

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const isPersonalDeadlinePassed = selectedPeriod?.personalDeadline
    ? new Date() > new Date(selectedPeriod.personalDeadline)
    : false;
  const isPeriodClosed = selectedPeriod?.status === "CLOSED";

  const isReadOnly =
    (dossier ? dossier.status !== "DRAFT" && dossier.status !== "RETURNED" : false) ||
    isPersonalDeadlinePassed ||
    isPeriodClosed;

  const formatDeadline = (dateStr?: string) => {
    if (!dateStr) return "17:00 ngày 10/07/2027";
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return "17:00 ngày 10/07/2027";
      const hours = date.getHours().toString().padStart(2, "0");
      const minutes = date.getMinutes().toString().padStart(2, "0");
      const day = date.getDate().toString().padStart(2, "0");
      const month = (date.getMonth() + 1).toString().padStart(2, "0");
      const year = date.getFullYear();
      return `${hours}:${minutes} ngày ${day}/${month}/${year}`;
    } catch {
      return "17:00 ngày 10/07/2027";
    }
  };

  const handleTitleToggle = (title: string) => {
    if (isReadOnly) return;
    setRegisteredTitles((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  const handleSaveDraft = async () => {
    if (!selectedPeriodId) return;
    setSaving(true);
    try {
      const req: PersonalEvaluationRequestDto = {
        periodId: selectedPeriodId,
        formType,
        selfRating,
        registeredTitles,
        strengths,
        weaknesses,
        remedies,
        isProxy: false,
      };
      const res = await evaluationApi.saveDraft(req);
      setDossier(res);
      toast.success("Đã lưu bản nháp thành công!");
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { message?: string } }; message?: string };
      const message =
        anyErr?.response?.data?.message || (err instanceof Error ? err.message : "Lỗi lưu bản nháp");
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPeriodId) return;
    if (!strengths.trim()) {
      toast.error("Vui lòng ghi tóm tắt kết quả công tác và ưu điểm nổi bật");
      return;
    }

    if (isPersonalDeadlinePassed) {
      toast.error(
        `Đợt tự đánh giá cá nhân đã kết thúc vào lúc ${formatDeadline(selectedPeriod?.personalDeadline)}. Hệ thống đã khóa chức năng nộp hồ sơ.`
      );
      return;
    }

    const confirm = window.confirm(
      "Sau khi nộp chính thức, hồ sơ sẽ chuyển sang trạng thái đã nộp và không thể chỉnh sửa trừ khi được cấp thẩm quyền trả về. Bạn có chắc chắn muốn nộp?"
    );
    if (!confirm) return;

    setSaving(true);
    try {
      const req: PersonalEvaluationRequestDto = {
        periodId: selectedPeriodId,
        formType,
        selfRating,
        registeredTitles,
        strengths,
        weaknesses,
        remedies,
        isProxy: false,
      };
      const res = await evaluationApi.submitEvaluation(req);
      setDossier(res);
      toast.success("Nộp hồ sơ tự đánh giá cá nhân thành công!");
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { code?: number; message?: string } }; message?: string };
      const backendMessage = anyErr?.response?.data?.message || (err instanceof Error ? err.message : "");

      if (anyErr?.response?.data?.code === 3004 || backendMessage.toLowerCase().includes("hạn chót")) {
        toast.error(
          `Đợt tự đánh giá cá nhân đã kết thúc vào lúc ${formatDeadline(selectedPeriod?.personalDeadline)}. Hệ thống đã khóa chức năng nộp hồ sơ.`
        );
      } else {
        toast.error(backendMessage || "Nộp hồ sơ thất bại. Vui lòng thử lại sau.");
      }
    } finally {
      setSaving(false);
    }
  };

  const renderStatusBadge = (status?: string) => {
    switch (status) {
      case "DRAFT":
        return <Badge variant="secondary" className="bg-slate-200 text-slate-700">Bản nháp (DRAFT)</Badge>;
      case "SUBMITTED":
        return <Badge className="bg-blue-600 text-white">Đã nộp (SUBMITTED)</Badge>;
      case "PARTY_REVIEWED":
        return <Badge className="bg-indigo-600 text-white">Chi bộ đã nhận xét</Badge>;
      case "UNIT_REVIEWED":
        return <Badge className="bg-amber-600 text-white">Đơn vị đã đánh giá</Badge>;
      case "FINAL_APPROVED":
        return <Badge className="bg-emerald-600 text-white">Trường đã phê duyệt</Badge>;
      case "RETURNED":
        return <Badge variant="destructive" className="bg-red-600 text-white">Bị trả về sửa lại</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="border-b pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <FileText className="h-6 w-6 text-[#21409A]" />
            Kê khai & Tự đánh giá Cá nhân
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Phiếu tự đánh giá, xếp loại chất lượng viên chức (Mẫu 01) và người lao động (Mẫu 02) theo biểu mẫu IUH.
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
        <div className="py-16 text-center text-slate-500">Đang tải hồ sơ tự đánh giá...</div>
      ) : !dossier ? (
        <div className="py-16 text-center text-slate-400">Không tìm thấy thông tin đợt đánh giá này.</div>
      ) : (
        <div className="space-y-6">
          {/* Overdue Banner (Case 2.1.3) */}
          {isPersonalDeadlinePassed && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-300 flex items-start gap-3 text-red-900 shadow-xs">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold text-red-800">
                  Cảnh báo: Đã quá hạn nộp hồ sơ tự đánh giá
                </strong>
                <p className="text-sm mt-0.5">
                  Đợt tự đánh giá cá nhân đã kết thúc vào lúc {formatDeadline(selectedPeriod?.personalDeadline)}. Hệ thống đã khóa chức năng nộp hồ sơ.
                </p>
              </div>
            </div>
          )}

          {/* Status Alert Banner */}
          {dossier.status === "RETURNED" && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-red-800">
              <ShieldAlert className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-semibold">Hồ sơ bị trả về yêu cầu chỉnh sửa:</strong>
                <p className="text-sm mt-0.5">{dossier.returnReason || "Vui lòng xem lại nội dung tự đánh giá và nộp lại."}</p>
              </div>
            </div>
          )}

          {!isPersonalDeadlinePassed && isReadOnly && dossier.status !== "DRAFT" && dossier.status !== "RETURNED" && (
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center gap-3 text-blue-800 text-sm">
              <Info className="h-5 w-5 text-blue-600 shrink-0" />
              <span>
                Hồ sơ của bạn đang ở trạng thái <strong>{renderStatusBadge(dossier.status)}</strong> và đã được khóa chỉnh sửa. Cấp thẩm quyền đang tiến hành thẩm định.
              </span>
            </div>
          )}

          {/* Administrative Info Card */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="bg-slate-50/70 border-b pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base text-slate-800 font-bold">1. Thông tin Hành chính Viên chức</CardTitle>
                <div>{renderStatusBadge(dossier.status)}</div>
              </div>
              <CardDescription>Dữ liệu nhân sự được đồng bộ tự động từ hệ thống</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-xs text-slate-400 block">Họ và tên cán bộ:</span>
                <strong className="text-slate-800">{dossier.fullName}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Mã cán bộ / Viên chức:</span>
                <strong className="font-mono text-[#21409A]">{dossier.personalId}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Đơn vị / Khoa:</span>
                <strong className="text-slate-800">{dossier.departmentName || "Khoa Công nghệ Thông tin"}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Phân loại đối tượng:</span>
                <div className="flex gap-2 mt-1">
                  <Badge variant={dossier.isManager ? "default" : "outline"} className={dossier.isManager ? "bg-purple-600" : ""}>
                    {dossier.isManager ? "Cán bộ quản lý" : "Viên chức thường"}
                  </Badge>
                  <Badge variant={dossier.isPartyMember ? "default" : "outline"} className={dossier.isPartyMember ? "bg-rose-600" : ""}>
                    {dossier.isPartyMember ? "Đảng viên" : "Chưa vào Đảng"}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-400 block mb-1">Biểu mẫu áp dụng:</span>
                {!isReadOnly ? (
                  <Select
                    value={
                      formType === "MAU_02_NGUOI_LAO_DONG" || formType === "MAU_06_NGUOI_LAO_DONG"
                        ? "MAU_02_NGUOI_LAO_DONG"
                        : "MAU_01_VIEN_CHUC"
                    }
                    onValueChange={(val) => setFormType(val as EvaluationFormType)}
                  >
                    <SelectTrigger className="h-8 text-xs font-semibold">
                      <SelectValue placeholder="Chọn biểu mẫu" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MAU_01_VIEN_CHUC">
                        Mẫu 01 (Dành cho Viên chức / Giảng viên)
                      </SelectItem>
                      <SelectItem value="MAU_02_NGUOI_LAO_DONG">
                        Mẫu 02 (Dành cho Người lao động)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <strong className="text-slate-800">
                    {formType === "MAU_02_NGUOI_LAO_DONG" || formType === "MAU_06_NGUOI_LAO_DONG"
                      ? "Mẫu 02 (Dành cho Người lao động)"
                      : "Mẫu 01 (Dành cho Viên chức)"}
                  </strong>
                )}
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Thời gian nộp:</span>
                <span className="text-slate-600">
                  {dossier.submittedAt ? new Date(dossier.submittedAt).toLocaleString("vi-VN") : "Chưa nộp"}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Self-Rating & Titles Selection */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="bg-slate-50/70 border-b pb-3">
              <CardTitle className="text-base text-slate-800 font-bold">2. Tự đánh giá Xếp loại & Đăng ký Danh hiệu</CardTitle>
              <CardDescription>Căn cứ kết quả 12 tháng và tiêu chuẩn tại CV 882</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-6">
              {/* Radio options for Self Rating */}
              <div>
                <Label className="text-sm font-semibold text-slate-700 mb-2 block">
                  Mức tự đánh giá xếp loại chất lượng năm học:
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { value: "HOAN_THANH_XUAT_SAC_NHIEM_VU", label: "Hoàn thành xuất sắc nhiệm vụ", desc: "Đạt trọn vẹn các tiêu chí & có đổi mới sáng tạo" },
                    { value: "HOAN_THANH_TOT_NHIEM_VU", label: "Hoàn thành tốt nhiệm vụ", desc: "Hoàn thành tốt mọi nhiệm vụ được giao" },
                    { value: "HOAN_THANH_NHIEM_VU", label: "Hoàn thành nhiệm vụ", desc: "Đáp ứng định mức nhiệm vụ cơ bản" },
                    { value: "KHONG_HOAN_THANH_NHIEM_VU", label: "Không hoàn thành nhiệm vụ", desc: "Có tiêu chí không đạt hoặc bị kỷ luật" },
                  ].map((item) => (
                    <label
                      key={item.value}
                      className={`p-3.5 rounded-xl border flex flex-col cursor-pointer transition-all ${
                        selfRating === item.value
                          ? "border-[#21409A] bg-blue-50/50 ring-1 ring-[#21409A]/40 shadow-xs"
                          : "border-slate-200 hover:bg-slate-50"
                      } ${isReadOnly ? "opacity-80 cursor-not-allowed" : ""}`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="selfRating"
                          value={item.value}
                          checked={selfRating === item.value}
                          disabled={isReadOnly}
                          onChange={(e) => setSelfRating(e.target.value as AnnualEvaluationRating)}
                          className="h-4 w-4 text-[#21409A]"
                        />
                        <span className="font-semibold text-sm text-slate-800">{item.label}</span>
                      </div>
                      <span className="text-xs text-slate-500 mt-1 ml-6">{item.desc}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Emulation Award Titles Registration */}
              <div>
                <Label className="text-sm font-semibold text-slate-700 mb-2 block">
                  Đăng ký danh hiệu thi đua:
                </Label>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap gap-4">
                    <label
                      className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer ${
                        registeredTitles.includes("TITLE_LDTT_CN")
                          ? "border-blue-600 bg-blue-50/40 text-blue-900 font-medium"
                          : "border-slate-200"
                      } ${isReadOnly ? "opacity-80 cursor-not-allowed" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={registeredTitles.includes("TITLE_LDTT_CN")}
                        disabled={isReadOnly}
                        onChange={() => handleTitleToggle("TITLE_LDTT_CN")}
                        className="h-4 w-4 rounded text-blue-600"
                      />
                      <Award className="h-4 w-4 text-blue-600" />
                      <span>Lao động tiên tiến (LĐTT)</span>
                    </label>

                    <label
                      className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer ${
                        registeredTitles.includes("TITLE_CSTDCS")
                          ? "border-amber-600 bg-amber-50/40 text-amber-900 font-medium"
                          : "border-slate-200"
                      } ${isReadOnly ? "opacity-80 cursor-not-allowed" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={registeredTitles.includes("TITLE_CSTDCS")}
                        disabled={isReadOnly}
                        onChange={() => handleTitleToggle("TITLE_CSTDCS")}
                        className="h-4 w-4 rounded text-amber-600"
                      />
                      <Award className="h-4 w-4 text-amber-600" />
                      <span>Chiến sĩ thi đua cơ sở (CSTĐCS)</span>
                    </label>
                  </div>

                  {/* Warning Box Under Checkbox (Case 2.1.2) */}
                  {registeredTitles.includes("TITLE_CSTDCS") &&
                    eligibility &&
                    (!eligibility.snapshot?.hasApprovedInnovation || !eligibility.cstdcsResult?.eligible) && (
                      <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 text-xs flex items-start gap-2.5 shadow-xs max-w-xl animate-in fade-in duration-200">
                        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-amber-800">Cảnh báo:</strong> Bạn hiện chưa có sáng kiến được công nhận trong năm học này. Hội đồng đơn vị có thể bác bỏ đề xuất danh hiệu này.
                        </div>
                      </div>
                    )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Self-Assessment Narrative (Strengths, Weaknesses, Remedies) */}
          <Card className="border border-slate-200 shadow-xs">
            <CardHeader className="bg-slate-50/70 border-b pb-3">
              <CardTitle className="text-base text-slate-800 font-bold">3. Tự nhận xét Ưu, Khuyết điểm</CardTitle>
              <CardDescription>Báo cáo tóm tắt kết quả rèn luyện, giảng dạy và nghiên cứu trong năm học</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <Label htmlFor="strengths" className="text-sm font-semibold text-slate-700 block mb-1">
                  1. Kết quả công tác & Ưu điểm nổi bật <span className="text-red-500">*</span>:
                </Label>
                <Textarea
                  id="strengths"
                  rows={4}
                  disabled={isReadOnly}
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  placeholder="Ghi rõ việc chấp hành đường lối chính sách, đạo đức lối sống, khối lượng giảng dạy, NCKH và các nhiệm vụ kiêm nhiệm hoàn thành..."
                />
              </div>

              <div>
                <Label htmlFor="weaknesses" className="text-sm font-semibold text-slate-700 block mb-1">
                  2. Tồn tại, hạn chế, khuyết điểm:
                </Label>
                <Textarea
                  id="weaknesses"
                  rows={3}
                  disabled={isReadOnly}
                  value={weaknesses}
                  onChange={(e) => setWeaknesses(e.target.value)}
                  placeholder="Những điểm cần khắc phục trong phương pháp giảng dạy, bài báo khoa học hoặc phối hợp công tác..."
                />
              </div>

              <div>
                <Label htmlFor="remedies" className="text-sm font-semibold text-slate-700 block mb-1">
                  3. Phương hướng, biện pháp khắc phục:
                </Label>
                <Textarea
                  id="remedies"
                  rows={3}
                  disabled={isReadOnly}
                  value={remedies}
                  onChange={(e) => setRemedies(e.target.value)}
                  placeholder="Kế hoạch nâng cao trình độ, đăng ký sáng kiến hoặc hoàn thành công trình nghiên cứu trong năm học tới..."
                />
              </div>
            </CardContent>
          </Card>

          {/* Party Cell Review Result (If Applicable) */}
          {dossier.partyCellReview && (
            <Card className="border border-indigo-200 bg-indigo-50/20 shadow-xs">
              <CardHeader className="border-b border-indigo-100 pb-3">
                <CardTitle className="text-base text-indigo-900 font-bold flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-indigo-600" />
                  Ý kiến Nhận xét của Cấp ủy Chi bộ
                </CardTitle>
                <CardDescription>
                  Người nhận xét: <strong>{dossier.partyCellReview.reviewerName || "Bí thư Chi bộ"}</strong> (
                  {new Date(dossier.partyCellReview.reviewedAt).toLocaleString("vi-VN")})
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-sm">
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">Về tư tưởng chính trị, đạo đức, lối sống:</span>
                  <p className="text-slate-800">{dossier.partyCellReview.politicalMoralAssessment}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">Về năng lực lãnh đạo, quản lý:</span>
                  <p className="text-slate-800">{dossier.partyCellReview.leadershipAssessment}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">Chi bộ đề xuất mức xếp loại:</span>
                  <strong className="text-indigo-800">{dossier.partyCellReview.suggestedRating}</strong>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Action Buttons */}
          {!isReadOnly && (
            <div className="flex items-center justify-end gap-3 pt-4 border-t">
              <Button
                variant="outline"
                disabled={saving}
                onClick={handleSaveDraft}
                className="flex items-center gap-1.5"
              >
                <Save className="h-4 w-4" />
                Lưu bản nháp
              </Button>
              <Button
                disabled={saving}
                onClick={handleSubmit}
                className="bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-1.5 shadow-sm"
              >
                <Send className="h-4 w-4" />
                Nộp hồ sơ tự đánh giá
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
