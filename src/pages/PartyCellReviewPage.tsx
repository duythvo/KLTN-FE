import { useState, useEffect } from "react";
import {
  Award,
  AlertCircle,
  Send,
  RotateCcw,
  UserCheck,
  Download,
  FileSignature,
  Pen,
  CheckCircle2,
} from "lucide-react";
import { exportDocxWithData } from "@/lib/docxExportHelper";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { evaluationApi } from "@/features/evaluation/api";
import type {
  PeriodResponseDto,
  PersonalEvaluationResponseDto,
  PartyCellReviewRequestDto,
  AnnualEvaluationRating,
} from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const PARTY_CELLS = [
  { id: "ALL", name: "Tất cả Chi bộ" },
  { id: "CB_CNTT", name: "Chi bộ Khoa CNTT" },
  { id: "pc-cntt-001", name: "Chi bộ 1 - Khoa CNTT" },
  { id: "pc-tchc-002", name: "Chi bộ 2 - Khối Phòng ban Quản lý" },
  { id: "pc-qtkd-003", name: "Chi bộ 3 - Khoa Quản trị kinh doanh" },
];

export default function PartyCellReviewPage() {
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [partyCellId, setPartyCellId] = useState<string>("ALL");
  const [evaluations, setEvaluations] = useState<PersonalEvaluationResponseDto[]>([]);
  const [selectedEval, setSelectedEval] = useState<PersonalEvaluationResponseDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Review Form state
  const [politicalMoralAssessment, setPoliticalMoralAssessment] = useState("");
  const [leadershipAssessment, setLeadershipAssessment] = useState("");
  const [suggestedRating, setSuggestedRating] =
    useState<AnnualEvaluationRating>("HOAN_THANH_TOT_NHIEM_VU");

  // Secretary Signature
  const [secretarySignature, setSecretarySignature] = useState<string>("");
  const [openSigModal, setOpenSigModal] = useState<boolean>(false);

  // Return Dialog state
  const [returnReason, setReturnReason] = useState("");
  const [isReturning, setIsReturning] = useState(false);

  useEffect(() => {
    // 1. Load active periods
    evaluationApi
      .getPeriods()
      .then((data) => {
        setPeriods(data);
        const active = data.find((p) => p.status === "OPEN") || data[0];
        if (active) setSelectedPeriodId(active.id);
      })
      .catch((err) => toast.error(err.message || "Lỗi tải đợt đánh giá"));
  }, []);

  const loadPartyEvaluations = async () => {
    if (!selectedPeriodId || !partyCellId) return;
    setLoading(true);
    try {
      const data = await evaluationApi.getPartyCellEvaluations(partyCellId, selectedPeriodId);
      setEvaluations(data);
      if (data.length > 0) {
        selectEvaluation(data[0]);
      } else {
        setSelectedEval(null);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi lấy danh sách hồ sơ Chi bộ";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPeriodId && partyCellId) {
      loadPartyEvaluations();
    }
  }, [selectedPeriodId, partyCellId]);

  const selectEvaluation = (ev: PersonalEvaluationResponseDto) => {
    setSelectedEval(ev);
    if (ev.partyCellReview) {
      setPoliticalMoralAssessment(ev.partyCellReview.politicalMoralAssessment || "");
      setLeadershipAssessment(ev.partyCellReview.leadershipAssessment || "");
      setSuggestedRating(ev.partyCellReview.suggestedRating || "HOAN_THANH_TOT_NHIEM_VU");
      setSecretarySignature(ev.partyCellReview.signatureUrl || "");
    } else {
      setPoliticalMoralAssessment("");
      setLeadershipAssessment("");
      setSuggestedRating(ev.selfRating || "HOAN_THANH_TOT_NHIEM_VU");
    }
  };

  const handleExportMau03Docx = async () => {
    if (!selectedEval) return;
    try {
      const now = new Date();
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const ratingLabelMap: Record<string, string> = {
        HOAN_THANH_XUAT_SAC_NHIEM_VU: "Hoàn thành xuất sắc nhiệm vụ",
        HOAN_THANH_TOT_NHIEM_VU: "Hoàn thành tốt nhiệm vụ",
        HOAN_THANH_NHIEM_VU: "Hoàn thành nhiệm vụ",
        KHONG_HOAN_THANH_NHIEM_VU: "Không hoàn thành nhiệm vụ",
      };

      const dataToMerge: Record<string, unknown> = {
        partyCellName: "Khoa Công nghệ Thông tin",
        fullName: (selectedEval.fullName || "").toUpperCase(),
        position: selectedEval.isManager ? "Trưởng đơn vị / Cán bộ quản lý" : "Giảng viên",
        departmentName: selectedEval.departmentName || "Khoa Công nghệ Thông tin",
        politicalMoralAssessment: politicalMoralAssessment || "Tư tưởng chính trị vững vàng, kiên định, chấp hành nghiêm túc chủ trương của Đảng.",
        leadershipAssessment: leadershipAssessment || "Có tinh thần trách nhiệm, năng lực lãnh đạo và đoàn kết nội bộ tốt.",
        suggestedRating: ratingLabelMap[suggestedRating] || suggestedRating,
        signDay,
        signMonth,
        signYear,
        secretarySignature: secretarySignature || selectedEval.partyCellReview?.signatureUrl || "",
        secretaryName: "Đ/c Lê Văn Bí Thư",
      };

      await exportDocxWithData(
        "/templates/03.Nhanxetcuacapuychibodoivoivienchucquanlyladangvien_template.docx",
        dataToMerge,
        `03_Nhan_xet_chi_bo_${selectedEval.personalId || "dang_vien"}.docx`
      );
      toast.success("Đã xuất file Word Mẫu 03 có chữ ký Bí thư Chi bộ thành công!");
    } catch (e: any) {
      toast.error("Lỗi xuất Mẫu 03 Word: " + (e?.message || e));
    }
  };

  const handleSubmitReview = async () => {
    if (!selectedEval) return;
    if (!politicalMoralAssessment.trim() || !leadershipAssessment.trim()) {
      toast.warning("Vui lòng nhập đầy đủ nhận xét về tư tưởng chính trị và năng lực lãnh đạo");
      return;
    }

    if (!secretarySignature) {
      toast.info("Vui lòng thực hiện ký tên của Bí thư Chi bộ trước khi gửi nhận xét.");
      setOpenSigModal(true);
      return;
    }

    setSubmitting(true);
    try {
      const req: PartyCellReviewRequestDto = {
        evaluationId: selectedEval.id,
        politicalMoralAssessment: politicalMoralAssessment.trim(),
        leadershipAssessment: leadershipAssessment.trim(),
        suggestedRating,
        signatureUrl: secretarySignature,
      };
      await evaluationApi.submitPartyCellReview(req);
      toast.success("Đã ký nhận xét và gửi hồ sơ Đảng viên lên cấp Đơn vị thành công!");
      await loadPartyEvaluations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi gửi nhận xét Chi bộ";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnEvaluation = async () => {
    if (!selectedEval) return;
    if (!returnReason.trim()) {
      toast.warning("Vui lòng ghi rõ lý do trả về hồ sơ");
      return;
    }

    setSubmitting(true);
    try {
      await evaluationApi.returnEvaluation(selectedEval.id, returnReason.trim());
      toast.success("Đã trả về hồ sơ yêu cầu cán bộ chỉnh sửa!");
      setIsReturning(false);
      setReturnReason("");
      await loadPartyEvaluations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi trả về hồ sơ";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-7 w-7 text-red-600" />
            <h1 className="text-2xl font-bold tracking-tight">
              Nhận Xét Của Cấp Ủy Chi Bộ (Cán Bộ Quản Lý Là Đảng Viên)
            </h1>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Quy trình bắt buộc theo CV 882/ĐHCN-TCHC: Cán bộ giữ chức vụ quản lý (Mẫu 06) là Đảng viên phải có nhận xét của Chi bộ trước khi Hội đồng Đơn vị họp.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Chi bộ:</Label>
            <Select value={partyCellId} onValueChange={setPartyCellId}>
              <SelectTrigger className="w-[210px] h-9">
                <SelectValue placeholder="Chọn Chi bộ..." />
              </SelectTrigger>
              <SelectContent>
                {PARTY_CELLS.map((cell) => (
                  <SelectItem key={cell.id} value={cell.id}>
                    {cell.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Đợt:</Label>
            <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
              <SelectTrigger className="w-[200px] h-9">
                <SelectValue placeholder="Chọn đợt..." />
              </SelectTrigger>
              <SelectContent>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.academicYear} - {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button size="sm" variant="outline" onClick={loadPartyEvaluations} disabled={loading}>
            Tải lại
          </Button>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: List of Managers */}
        <div className="lg:col-span-4 space-y-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center justify-between">
                <span>Danh Sách Cán Bộ Quản Lý</span>
                <Badge variant="outline">{evaluations.length}</Badge>
              </CardTitle>
              <CardDescription>
                Cán bộ quản lý thuộc diện Đảng viên cần Chi bộ nhận xét
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {evaluations.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground space-y-1.5">
                  <p className="font-medium text-slate-700">
                    {loading ? "Đang tải dữ liệu..." : "Chưa có hồ sơ của cán bộ quản lý nào cần nhận xét."}
                  </p>
                  <p className="text-xs text-slate-400">
                    (Cán bộ quản lý là Đảng viên như Trưởng khoa qtv_khoa cần nộp hồ sơ tự đánh giá Mẫu 01 trước để chuyển sang Chi bộ nhận xét).
                  </p>
                </div>
              ) : (
                <div className="divide-y max-h-[600px] overflow-y-auto">
                  {evaluations.map((ev) => {
                    const isSelected = selectedEval?.id === ev.id;
                    const hasReviewed = !!ev.partyCellReview;
                    return (
                      <div
                        key={ev.id}
                        onClick={() => selectEvaluation(ev)}
                        className={`p-3.5 cursor-pointer transition-colors hover:bg-muted/50 ${
                          isSelected ? "bg-primary/10 border-l-4 border-l-primary" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-semibold text-sm">{ev.fullName}</div>
                          {hasReviewed ? (
                            <Badge variant="default" className="text-[10px] bg-green-600">
                              Đã nhận xét
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[10px]">
                              Chưa nhận xét
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {ev.personalId} • {ev.departmentName}
                        </div>
                        <div className="mt-2 flex items-center gap-2 text-xs">
                          <span className="text-muted-foreground">Tự xếp loại:</span>
                          <span className="font-medium">{ev.selfRating}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Details & Review Form */}
        <div className="lg:col-span-8 space-y-6">
          {selectedEval ? (
            <>
              {/* Dossier Overview Card */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">
                        {selectedEval.fullName} ({selectedEval.personalId})
                      </CardTitle>
                      <CardDescription>
                        {selectedEval.departmentName} • Biểu mẫu:{" "}
                        <strong>{selectedEval.formType}</strong>
                      </CardDescription>
                    </div>
                    <Badge
                      variant={
                        selectedEval.status === "SUBMITTED"
                          ? "default"
                          : selectedEval.status === "RETURNED"
                          ? "destructive"
                          : "outline"
                      }
                    >
                      {selectedEval.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3 bg-muted/40 rounded-lg">
                    <div>
                      <span className="text-muted-foreground">Tự xếp loại: </span>
                      <strong>{selectedEval.selfRating}</strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Danh hiệu đăng ký: </span>
                      <strong>{selectedEval.registeredTitles?.join(", ") || "Không có"}</strong>
                    </div>
                  </div>

                  {selectedEval.strengths && (
                    <div>
                      <div className="font-semibold text-xs text-muted-foreground uppercase mb-1">
                        Ưu điểm nổi bật:
                      </div>
                      <div className="p-3 bg-card border rounded text-xs leading-relaxed whitespace-pre-wrap">
                        {selectedEval.strengths}
                      </div>
                    </div>
                  )}

                  {selectedEval.weaknesses && (
                    <div>
                      <div className="font-semibold text-xs text-muted-foreground uppercase mb-1">
                        Tồn tại, hạn chế:
                      </div>
                      <div className="p-3 bg-card border rounded text-xs leading-relaxed whitespace-pre-wrap">
                        {selectedEval.weaknesses}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Review Form Card */}
              <Card className="border-red-200">
                <CardHeader className="pb-3 bg-red-50/40 border-b border-red-100">
                  <CardTitle className="text-base text-red-900 flex items-center gap-2">
                    <UserCheck className="h-5 w-5 text-red-600" />
                    Biểu Mẫu Nhận Xét Của Cấp Ủy Chi Bộ
                  </CardTitle>
                  <CardDescription>
                    Ghi ý kiến nhận xét chính thức của Chi ủy / Bí thư Chi bộ vào hồ sơ đánh giá
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5 pt-4">
                  {/* Rating proposal */}
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold">
                      Đề xuất xếp loại của Chi bộ <span className="text-red-500">*</span>:
                    </Label>
                    <Select
                      value={suggestedRating}
                      onValueChange={(v) => setSuggestedRating(v as AnnualEvaluationRating)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="HOAN_THANH_XUAT_SAC_NHIEM_VU">
                          Hoàn thành xuất sắc nhiệm vụ
                        </SelectItem>
                        <SelectItem value="HOAN_THANH_TOT_NHIEM_VU">
                          Hoàn thành tốt nhiệm vụ
                        </SelectItem>
                        <SelectItem value="HOAN_THANH_NHIEM_VU">
                          Hoàn thành nhiệm vụ
                        </SelectItem>
                        <SelectItem value="KHONG_HOAN_THANH_NHIEM_VU">
                          Không hoàn thành nhiệm vụ
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Political Moral Assessment */}
                  <div className="space-y-1.5">
                    <Label className="text-sm font-semibold">
                      1. Về tư tưởng chính trị, đạo đức, lối sống, tác phong công tác, ý thức tổ chức kỷ luật <span className="text-red-500">*</span>:
                    </Label>
                    <Textarea
                      rows={3}
                      placeholder="Ghi nhận xét về lập trường tư tưởng, chấp hành chủ trương đường lối của Đảng, quy chế cơ quan..."
                      value={politicalMoralAssessment}
                      onChange={(e) => setPoliticalMoralAssessment(e.target.value)}
                    />
                  </div>

                  {/* Leadership Assessment */}
                  <div className="space-y-1.5">
                    <Label className="text-sm font-semibold">
                      2. Về kết quả thực hiện chức trách, nhiệm vụ được giao và năng lực lãnh đạo, quản lý <span className="text-red-500">*</span>:
                    </Label>
                    <Textarea
                      rows={3}
                      placeholder="Ghi nhận xét về hiệu quả quản lý điều hành đơn vị, tinh thần trách nhiệm, đổi mới sáng tạo..."
                      value={leadershipAssessment}
                      onChange={(e) => setLeadershipAssessment(e.target.value)}
                    />
                  </div>

                  {/* Chữ ký Bí thư Chi bộ */}
                  <div className="p-3 bg-red-50/50 border border-red-200 rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-red-950 flex items-center gap-1.5">
                        <FileSignature className="w-4 h-4 text-red-600" />
                        Chữ ký Bí thư Chi bộ (Đóng dấu Mẫu 03 tự động)
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setOpenSigModal(true)}
                        className="text-xs h-7 border-red-300 text-red-700 hover:bg-red-100 flex items-center gap-1"
                      >
                        <Pen className="w-3.5 h-3.5" />
                        {secretarySignature ? "Đổi chữ ký" : "Ký xác nhận"}
                      </Button>
                    </div>
                    {secretarySignature ? (
                      <div className="flex items-center gap-3">
                        <div className="bg-white p-2 rounded border border-red-100 shadow-xs max-h-16 flex items-center">
                          <img src={secretarySignature} alt="Chữ ký Bí thư" className="max-h-12 object-contain" />
                        </div>
                        <span className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          Chữ ký đã sẵn sàng đóng dấu Mẫu 03
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground italic">
                        Bí thư Chi bộ vui lòng ký tên để đóng dấu vào Mẫu 03 khi gửi nhận xét.
                      </p>
                    )}
                  </div>

                  {/* Document export */}
                  <div className="p-3 bg-slate-50 border rounded-lg flex items-center justify-between">
                    <span className="text-xs text-slate-700 font-medium flex items-center gap-1.5">
                      <Download className="w-4 h-4 text-primary" />
                      Xuất văn bản Mẫu 03 nhận xét đảng viên (Word):
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleExportMau03Docx}
                      className="text-xs h-7 bg-white text-slate-800 border-slate-300 hover:bg-slate-100 font-semibold flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Xuất Mẫu 03 (Word)
                    </Button>
                  </div>

                  {/* Return dialog toggle */}
                  {isReturning ? (
                    <div className="p-4 bg-amber-50 border border-amber-300 rounded-lg space-y-3">
                      <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
                        <AlertCircle className="h-4 w-4" />
                        Xác nhận trả về hồ sơ
                      </div>
                      <Textarea
                        rows={2}
                        placeholder="Nhập lý do chi tiết trả về để cán bộ bổ sung hoặc sửa đổi..."
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setIsReturning(false)}
                          disabled={submitting}
                        >
                          Hủy
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={handleReturnEvaluation}
                          disabled={submitting}
                        >
                          Xác nhận trả về
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-4 border-t">
                    <Button
                      variant="outline"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 gap-2"
                      onClick={() => setIsReturning(true)}
                      disabled={submitting || isReturning}
                    >
                      <RotateCcw className="h-4 w-4" />
                      Yêu Cầu Bổ Sung / Trả Về
                    </Button>

                    <Button
                      onClick={handleSubmitReview}
                      disabled={submitting}
                      className="gap-2 bg-red-600 hover:bg-red-700 text-white font-bold"
                    >
                      <Send className="h-4 w-4" />
                      Ký và Gửi Nhận Xét Chi Bộ Lên Đơn Vị
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <SignatureCaptureModal
                open={openSigModal}
                onOpenChange={setOpenSigModal}
                initialSignatureUrl={secretarySignature || undefined}
                title="Ký xác nhận Bí thư Chi bộ"
                description="Ký xác nhận của Cấp ủy Chi bộ để đóng dấu vào Mẫu 03 đối với viên chức quản lý là Đảng viên."
                onConfirm={(newSig) => {
                  setSecretarySignature(newSig);
                  toast.success("Đã ghi nhận chữ ký Bí thư Chi bộ!");
                }}
              />
            </>
          ) : (
            <Card className="p-12 text-center text-muted-foreground">
              Vui lòng chọn cán bộ quản lý ở danh sách bên trái để thực hiện nhận xét Chi bộ.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
