import { useState, useEffect, useRef } from "react";
import {
  Award,
  FileCheck,
  Save,
  Send,
  AlertTriangle,
  Upload,
  Users,
  CheckCircle2,
  FileText,
  AlertCircle,
  UploadCloud,
  X,
  Link2,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import { departmentApi } from "@/features/departments/api";
import { userApi } from "@/features/users/api";
import type {
  PeriodResponseDto,
  EmulationDossierResponseDto,
  EmulationDossierRequestDto,
  EmulationNominationDto,
  UnitPrecheckSummaryDto,
} from "@/services/evaluation.types";
import type { DepartmentResponse } from "@/services/department.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

interface AttachmentUploaderProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  helpText?: string;
}

function AttachmentUploader({
  label,
  value,
  onChange,
  disabled = false,
  required = false,
  placeholder = "https://storage.iuh.edu.vn/...",
  helpText,
}: AttachmentUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string>("");

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      toast.error("File tải lên vượt quá dung lượng tối đa cho phép (20MB)!");
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const simulatedUrl = `https://storage.iuh.edu.vn/dossiers/2026-2027/${safeName}`;
    setSelectedFileName(file.name);
    onChange(simulatedUrl);
    toast.success(`Đã đính kèm file: ${file.name}`);
  };

  const handleClear = () => {
    setSelectedFileName("");
    onChange("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Derive display name from value if not set
  const displayName = selectedFileName || (value ? value.split("/").pop() || value : "");

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-semibold text-slate-800">
          {label} {required && <span className="text-red-500">*</span>}
        </Label>
        {!disabled && (
          <button
            type="button"
            onClick={() => setShowUrlInput(!showUrlInput)}
            className="text-[11px] text-blue-600 hover:text-blue-800 flex items-center gap-1 underline underline-offset-2"
          >
            <Link2 className="h-3 w-3" />
            {showUrlInput ? "Ẩn nhập link" : "Nhập URL trực tiếp"}
          </button>
        )}
      </div>

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept=".pdf,.png,.jpg,.jpeg"
        onChange={handleFileSelect}
        disabled={disabled}
      />

      {value ? (
        <div className="flex items-center justify-between p-3 bg-emerald-50/70 border border-emerald-300 rounded-lg text-xs">
          <div className="flex items-center gap-2 overflow-hidden">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <div className="truncate">
              <div className="font-semibold text-emerald-950 truncate">{displayName}</div>
              <div className="text-[11px] text-emerald-700 truncate">{value}</div>
            </div>
          </div>
          {!disabled && (
            <div className="flex items-center gap-1 shrink-0 ml-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs bg-white hover:bg-emerald-100 border-emerald-300"
                onClick={() => fileInputRef.current?.click()}
              >
                Đổi file
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-slate-500 hover:text-red-600"
                onClick={handleClear}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div
          onClick={() => !disabled && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-lg p-3.5 text-center transition-colors ${
            disabled
              ? "bg-slate-50 border-slate-200 cursor-not-allowed"
              : "border-slate-300 hover:border-primary hover:bg-slate-50/80 cursor-pointer"
          }`}
        >
          <UploadCloud className="h-6 w-6 text-slate-400 mx-auto mb-1" />
          <span className="text-xs font-medium text-slate-700 block">
            Bấm vào đây để chọn file scan từ máy tính
          </span>
          <span className="text-[10px] text-slate-400 mt-0.5 block">
            Chấp nhận định dạng: .pdf, .jpg, .png (tối đa 20MB)
          </span>
        </div>
      )}

      {showUrlInput && (
        <div className="pt-1">
          <Input
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            className="text-xs h-8 bg-white"
          />
        </div>
      )}

      {helpText && <p className="text-[11px] text-muted-foreground">{helpText}</p>}
    </div>
  );
}

export default function UnitEmulationProposalPage() {
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");

  const [dossier, setDossier] = useState<EmulationDossierResponseDto | null>(null);
  const [precheck, setPrecheck] = useState<UnitPrecheckSummaryDto | null>(null);
  const [saving, setSaving] = useState(false);

  // Form states
  const [proposalNumber, setProposalNumber] = useState("");
  const [proposalDate, setProposalDate] = useState("");
  const [unitTitleProposed, setUnitTitleProposed] = useState("TITLE_LDTT_TT");

  const [meetingMinutesNumber, setMeetingMinutesNumber] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [attendeeCount, setAttendeeCount] = useState<number>(0);
  const [absentCount, setAbsentCount] = useState<number>(0);

  const [nominations, setNominations] = useState<EmulationNominationDto[]>([]);

  // Soft-block explanation states
  const [hasExceptionExplanation, setHasExceptionExplanation] = useState(false);
  const [exceptionExplanationText, setExceptionExplanationText] = useState("");
  const [exceptionAttachmentUrl, setExceptionAttachmentUrl] = useState("");

  // Scan attachments
  const [scannedProposalUrl, setScannedProposalUrl] = useState("");
  const [scannedMinutesUrl, setScannedMinutesUrl] = useState("");

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        setPeriods(data);
        const active = data.find((p) => p.status === "OPEN") || data[0];
        if (active) setSelectedPeriodId(active.id);
      })
      .catch((err) => toast.error(err.message || "Lỗi tải đợt đánh giá"));

    Promise.all([departmentApi.getAll({ size: 100 }), userApi.getMyInfo()])
      .then(([deptRes, userRes]) => {
        const depts = deptRes.data.result.content || [];
        setDepartments(depts);
        const u = userRes.data.result;
        const matched = depts.find((d) => d.departmentName === u.departmentName);
        if (matched) {
          setSelectedDeptId(matched.id);
        } else if (depts.length > 0) {
          setSelectedDeptId(depts[0].id);
        }
      })
      .catch(() => toast.error("Không thể tải thông tin đơn vị"));
  }, []);

  const loadData = async (periodId: string, deptId: string) => {
    if (!periodId || !deptId) return;
    try {
      const [dossierData, precheckData] = await Promise.all([
        evaluationApi.getEmulationDossier(periodId, deptId),
        evaluationApi.getUnitPrecheckSummary(periodId, deptId),
      ]);

      setDossier(dossierData);
      setPrecheck(precheckData);

      setProposalNumber(dossierData.proposalNumber || `.../TTr-${deptId}`);
      setProposalDate(dossierData.proposalDate ? dossierData.proposalDate.split("T")[0] : "");
      setUnitTitleProposed(dossierData.unitTitleProposed || "TITLE_LDTT_TT");

      setMeetingMinutesNumber(dossierData.meetingMinutesNumber || `.../BB-FIT`);
      setMeetingDate(dossierData.meetingDate ? dossierData.meetingDate.split("T")[0] : "");
      setAttendeeCount(dossierData.attendeeCount || precheckData.totalStaff);
      setAbsentCount(dossierData.absentCount || 0);

      setNominations(dossierData.nominations || []);
      setHasExceptionExplanation(dossierData.hasExceptionExplanation || false);
      setExceptionExplanationText(dossierData.exceptionExplanationText || "");
      setExceptionAttachmentUrl(dossierData.exceptionAttachmentUrl || "");

      setScannedProposalUrl(dossierData.scannedProposalUrl || "");
      setScannedMinutesUrl(dossierData.scannedMinutesUrl || "");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Chưa thể lấy thông tin hồ sơ thi đua";
      toast.error(msg);
    }
  };

  useEffect(() => {
    if (selectedPeriodId && selectedDeptId) {
      loadData(selectedPeriodId, selectedDeptId);
    }
  }, [selectedPeriodId, selectedDeptId]);

  // Realtime calculation of CSTĐCS nominations
  const cstdcsNominatedCount = nominations.filter(
    (n) =>
      (n.awardTitle?.toUpperCase() === "TITLE_CSTĐCS" || n.awardTitle?.toUpperCase() === "TITLE_CSTDCS") &&
      n.isRecommended
  ).length;

  const totalEligibleLdtt = precheck?.eligibleLdttCount ?? dossier?.totalEligibleLdtt ?? 0;
  const cstdcsQuota = precheck?.cstdcsQuota ?? dossier?.cstdcsQuota ?? 0;
  const isCeilingExceeded = cstdcsNominatedCount > cstdcsQuota || (totalEligibleLdtt < 7 && cstdcsNominatedCount > 0);

  const handleToggleNomination = (index: number) => {
    setNominations((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], isRecommended: !updated[index].isRecommended };
      return updated;
    });
  };

  const handleUpdateVote = (index: number, count: number, total: number) => {
    setNominations((prev) => {
      const updated = [...prev];
      const percentage = total > 0 ? (count * 100) / total : 0;
      updated[index] = {
        ...updated[index],
        voteCount: count,
        voteTotal: total,
        votePercentage: Math.round(percentage * 10) / 10,
      };
      return updated;
    });
  };

  const buildRequestDto = (): EmulationDossierRequestDto => {
    return {
      periodId: selectedPeriodId,
      departmentId: selectedDeptId,
      proposalNumber,
      proposalDate: proposalDate || undefined,
      unitTitleProposed,
      meetingMinutesNumber,
      meetingDate: meetingDate || undefined,
      attendeeCount,
      absentCount,
      nominations,
      hasExceptionExplanation: isCeilingExceeded ? hasExceptionExplanation : false,
      exceptionExplanationText: isCeilingExceeded ? exceptionExplanationText : undefined,
      exceptionAttachmentUrl: isCeilingExceeded ? exceptionAttachmentUrl : undefined,
      scannedProposalUrl,
      scannedMinutesUrl,
    };
  };

  const handleSaveDraft = async () => {
    if (!selectedPeriodId || !selectedDeptId) return;
    setSaving(true);
    try {
      const saved = await evaluationApi.saveEmulationDossierDraft(buildRequestDto());
      setDossier(saved);
      toast.success("Lưu bản nháp hồ sơ thi đua thành công!");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi lưu bản nháp";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPeriodId || !selectedDeptId) return;
    if (!scannedMinutesUrl.trim() && !scannedProposalUrl.trim()) {
      toast.error("Bắt buộc phải đính kèm đường dẫn bản scan Biên bản họp hoặc Tờ trình thi đua có chữ ký!");
      return;
    }
    if (isCeilingExceeded && (!hasExceptionExplanation || !exceptionExplanationText.trim())) {
      toast.error(
        `Số lượng CSTĐCS đề xuất (${cstdcsNominatedCount}) vượt trần quy định (${cstdcsQuota}). Bắt buộc phải tích chọn và nhập văn bản giải trình đặc cách theo CV 882!`
      );
      return;
    }

    setSaving(true);
    try {
      const submitted = await evaluationApi.submitEmulationDossier(buildRequestDto());
      setDossier(submitted);
      if (submitted.status === "PENDING_COUNCIL_EXCEPTION") {
        toast.info("Đã nộp hồ sơ thi đua dạng giải trình đặc cách (PENDING_COUNCIL_EXCEPTION) lên Hội đồng Trường!");
      } else {
        toast.success("Nộp chính thức gói hồ sơ thi đua cấp đơn vị thành công!");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi nộp hồ sơ thi đua";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const isReadOnly = dossier?.status === "SUBMITTED" || dossier?.status === "COUNCIL_APPROVED";

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-7 w-7 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">
              Bình Xét Thi Đua & Lập Tờ Trình Cấp Đơn Vị (Module 3)
            </h1>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Tờ trình số 01, Biên bản họp bình xét số 02, Bảng tổng hợp Mẫu 03 và kiểm soát trần 15% CSTĐCS
          </p>
        </div>

        {/* Selectors */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Đơn vị:</Label>
            <Select value={selectedDeptId} onValueChange={setSelectedDeptId}>
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder="Chọn đơn vị..." />
              </SelectTrigger>
              <SelectContent>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.departmentName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Đợt:</Label>
            <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Chọn đợt..." />
              </SelectTrigger>
              <SelectContent>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.academicYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Realtime 15% CSTĐCS Ceiling Tracker Widget */}
      <Card
        className={`border-2 transition-colors ${
          isCeilingExceeded
            ? "border-amber-400 bg-amber-50/60"
            : "border-green-300 bg-green-50/40"
        }`}
      >
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2 font-bold">
              {isCeilingExceeded ? (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              )}
              Kiểm Soát Tỷ Lệ Khống Chế Trần 15% Chiến Sĩ Thi Đua Cơ Sở (CV 882)
            </CardTitle>
            <Badge
              variant={isCeilingExceeded ? "destructive" : "default"}
              className="text-xs"
            >
              {isCeilingExceeded ? "CẢNH BÁO VƯỢT TRẦN / < 7 LĐTT" : "TRONG GIỚI HẠN TRẦN"}
            </Badge>
          </div>
          <CardDescription>
            Quy định: Quota CSTĐCS = floor(Số lượng LĐTT × 15%). Nếu đơn vị có dưới 7 LĐTT thì Quota = 0.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 pt-2">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-3 bg-white rounded-lg border text-sm">
            <div>
              <span className="text-muted-foreground">Số cá nhân đạt LĐTT tại đơn vị:</span>
              <div className="text-xl font-bold text-blue-700">{totalEligibleLdtt} cá nhân</div>
            </div>
            <div>
              <span className="text-muted-foreground">Chỉ tiêu trần 15% tối đa được duyệt:</span>
              <div className="text-xl font-bold text-amber-700">{cstdcsQuota} chỉ tiêu</div>
            </div>
            <div>
              <span className="text-muted-foreground">Số lượng CSTĐCS đang đề xuất:</span>
              <div
                className={`text-xl font-bold ${
                  isCeilingExceeded ? "text-red-600" : "text-green-700"
                }`}
              >
                {cstdcsNominatedCount} / {cstdcsQuota} đề xuất
              </div>
            </div>
          </div>

          {/* Soft-block Explanation Form if ceiling exceeded */}
          {isCeilingExceeded && (
            <div className="p-4 bg-amber-100/70 border border-amber-300 rounded-lg space-y-3">
              <div className="flex items-center gap-2 text-amber-950 font-bold text-sm">
                <AlertCircle className="h-5 w-5 text-amber-700 shrink-0" />
                Cơ chế Soft-block: Bắt buộc đính kèm văn bản giải trình đặc cách để nộp hồ sơ
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                Đơn vị đề xuất {cstdcsNominatedCount} CSTĐCS (vượt chỉ tiêu {cstdcsQuota} hoặc đơn vị có &lt; 7 LĐTT).
                Hệ thống cho phép nộp hồ sơ chuyển trạng thái <strong>PENDING_COUNCIL_EXCEPTION</strong> nếu có văn bản giải trình để Hội đồng Thi đua - Khen thưởng cấp Trường xem xét.
              </p>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-amber-950">
                  <input
                    type="checkbox"
                    checked={hasExceptionExplanation}
                    onChange={(e) => setHasExceptionExplanation(e.target.checked)}
                    className="h-4 w-4 rounded border-amber-400 text-amber-600"
                    disabled={isReadOnly}
                  />
                  Xác nhận đính kèm văn bản giải trình đặc cách đề xuất CSTĐCS
                </label>

                {hasExceptionExplanation && (
                  <div className="space-y-3 pt-2">
                    <div>
                      <Label className="text-xs font-semibold text-amber-950">
                        Nội dung tóm tắt giải trình đặc cách <span className="text-red-500">*</span>:
                      </Label>
                      <Textarea
                        rows={3}
                        placeholder="Nêu rõ lý do đặc cách: cá nhân có thành tích xuất sắc đột xuất, giải thưởng khoa học quốc tế, công trình trọng điểm..."
                        value={exceptionExplanationText}
                        onChange={(e) => setExceptionExplanationText(e.target.value)}
                        disabled={isReadOnly}
                        className="bg-white"
                      />
                    </div>
                    <div>
                      <AttachmentUploader
                        label="File văn bản giải trình đặc cách (PDF/Scan)"
                        value={exceptionAttachmentUrl}
                        onChange={setExceptionAttachmentUrl}
                        disabled={isReadOnly}
                        placeholder="https://storage.iuh.edu.vn/giai_trinh_dac_cach_cstdcs.pdf"
                        helpText="File scan bản giải trình có chữ ký của Trưởng đơn vị kèm minh chứng thành tích đặc cách."
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Collective Award Proposal for Unit */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            1. Đề Xuất Danh Hiệu Thi Đua Cho Tập Thể Đơn Vị
          </CardTitle>
          <CardDescription>
            Đơn vị tự chọn đề xuất danh hiệu tập thể dựa trên kết quả rà soát tiêu chuẩn
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label
              className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                unitTitleProposed === "TITLE_LDTT_TT"
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-muted/50"
              }`}
            >
              <input
                type="radio"
                name="unitTitle"
                value="TITLE_LDTT_TT"
                checked={unitTitleProposed === "TITLE_LDTT_TT"}
                onChange={(e) => setUnitTitleProposed(e.target.value)}
                disabled={isReadOnly}
                className="mt-1"
              />
              <div>
                <div className="font-semibold text-sm">Tập thể Lao động tiên tiến</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  100% CB-GV hoàn thành NV + Tối thiểu 70% đạt LĐTT + Không ai bị Cảnh cáo.
                </div>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                unitTitleProposed === "TITLE_LDXS_TT"
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-muted/50"
              }`}
            >
              <input
                type="radio"
                name="unitTitle"
                value="TITLE_LDXS_TT"
                checked={unitTitleProposed === "TITLE_LDXS_TT"}
                onChange={(e) => setUnitTitleProposed(e.target.value)}
                disabled={isReadOnly}
                className="mt-1"
              />
              <div>
                <div className="font-semibold text-sm">Tập thể Lao động xuất sắc</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  Đạt LĐTT_TT + Có ít nhất 01 cá nhân đạt CSTĐCS + Không ai bị Khiển trách.
                </div>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                unitTitleProposed === "NONE"
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-muted/50"
              }`}
            >
              <input
                type="radio"
                name="unitTitle"
                value="NONE"
                checked={unitTitleProposed === "NONE"}
                onChange={(e) => setUnitTitleProposed(e.target.value)}
                disabled={isReadOnly}
                className="mt-1"
              />
              <div>
                <div className="font-semibold text-sm">Không đề xuất</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  Đơn vị chưa đủ điều kiện hoặc không tham gia bình xét tập thể.
                </div>
              </div>
            </label>
          </div>

          {/* Precheck notes for unit */}
          {precheck && precheck.collectiveFailedReasons.length > 0 && (
            <div className="p-3 bg-muted/40 rounded border text-xs text-muted-foreground space-y-1">
              <div className="font-semibold text-slate-700">Lưu ý rà soát danh hiệu tập thể:</div>
              <ul className="list-disc list-inside space-y-0.5">
                {precheck.collectiveFailedReasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Individual Nominations Table (Bảng tổng hợp Mẫu 03) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <FileCheck className="h-5 w-5 text-primary" />
              2. Bảng Tổng Hợp Danh Sách Cá Nhân Đề Xuất (Mẫu 03)
            </span>
            <Badge variant="outline">{nominations.length} đề xuất</Badge>
          </CardTitle>
          <CardDescription>
            Kết quả bình xét và biểu quyết của cuộc họp Hội đồng Thi đua - Khen thưởng cấp đơn vị
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs font-semibold text-muted-foreground">
                  <th className="py-2.5 px-3">Cá nhân</th>
                  <th className="py-2.5 px-3">Danh hiệu đề xuất</th>
                  <th className="py-2.5 px-3 text-center">Số phiếu đồng ý</th>
                  <th className="py-2.5 px-3 text-center">Tỷ lệ biểu quyết</th>
                  <th className="py-2.5 px-3 text-center">Đề nghị</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {nominations.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground text-xs">
                      <FileCheck className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                      Chưa có cá nhân nào có hồ sơ nộp hợp lệ để đề xuất danh hiệu.
                      <div className="text-[11px] text-slate-400 mt-1">
                        (Các cá nhân có hồ sơ đang ở trạng thái Bản nháp hoặc Bị trả về sẽ không có đề xuất danh hiệu cho đến khi được hoàn thiện và nộp chính thức).
                      </div>
                    </td>
                  </tr>
                ) : (
                  nominations.map((nom, idx) => (
                    <tr key={idx} className="hover:bg-muted/30">
                      <td className="py-2.5 px-3 font-medium">
                        {nom.userFullName}
                        <div className="text-xs text-muted-foreground">{nom.personalId}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge
                          variant={
                            nom.awardTitle.includes("CSTĐCS") || nom.awardTitle.includes("CSTDCS")
                              ? "default"
                              : "outline"
                          }
                        >
                          {nom.awardTitle}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Input
                            type="number"
                            className="w-16 h-8 text-center text-xs"
                            value={nom.voteCount ?? 0}
                            onChange={(e) =>
                              handleUpdateVote(idx, Number(e.target.value), nom.voteTotal ?? 10)
                            }
                            disabled={isReadOnly}
                          />
                          <span className="text-xs text-muted-foreground">/</span>
                          <Input
                            type="number"
                            className="w-16 h-8 text-center text-xs"
                            value={nom.voteTotal ?? 10}
                            onChange={(e) =>
                              handleUpdateVote(idx, nom.voteCount ?? 0, Number(e.target.value))
                            }
                            disabled={isReadOnly}
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold">
                        {nom.votePercentage ?? 100}%
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={nom.isRecommended}
                          onChange={() => handleToggleNomination(idx)}
                          disabled={isReadOnly}
                          className="h-4 w-4 rounded border-gray-300 text-primary cursor-pointer"
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Tờ trình 01 & Biên bản 02 Information */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            3. Thông Tin Tờ Trình Số 01 & Biên Bản Họp Số 02
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Tờ trình */}
            <div className="p-4 bg-muted/20 border rounded-lg space-y-3">
              <div className="font-semibold text-sm">Tờ trình số 01 (Trưởng đơn vị)</div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Số hiệu tờ trình:</Label>
                <Input
                  placeholder="Ví dụ: 25/TTr-FIT"
                  value={proposalNumber}
                  onChange={(e) => setProposalNumber(e.target.value)}
                  disabled={isReadOnly}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Ngày ký tờ trình:</Label>
                <Input
                  type="date"
                  value={proposalDate}
                  onChange={(e) => setProposalDate(e.target.value)}
                  disabled={isReadOnly}
                />
              </div>
            </div>

            {/* Biên bản */}
            <div className="p-4 bg-muted/20 border rounded-lg space-y-3">
              <div className="font-semibold text-sm">Biên bản họp số 02 (Đơn vị)</div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Số hiệu biên bản:</Label>
                <Input
                  placeholder="Ví dụ: 12/BB-FIT"
                  value={meetingMinutesNumber}
                  onChange={(e) => setMeetingMinutesNumber(e.target.value)}
                  disabled={isReadOnly}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Ngày họp bình xét:</Label>
                <Input
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  disabled={isReadOnly}
                />
              </div>
            </div>
          </div>

          {/* Mandatory scanned files / URLs */}
          <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-lg space-y-4">
            <div className="font-bold text-sm text-blue-950 flex items-center gap-2">
              <Upload className="h-4 w-4 text-blue-600" />
              Đính Kèm Bản Scan Chữ Ký Tờ Trình & Biên Bản (Bắt buộc theo CV 882)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <AttachmentUploader
                label="Bản scan Biên bản họp số 02 có đầy đủ chữ ký"
                value={scannedMinutesUrl}
                onChange={setScannedMinutesUrl}
                disabled={isReadOnly}
                required
                placeholder="https://storage.iuh.edu.vn/minutes_scan.pdf"
                helpText="Tải lên bản scan Biên bản họp bình xét của đơn vị có chữ ký Chủ tọa & Thư ký."
              />
              <AttachmentUploader
                label="Bản scan Tờ trình số 01 có chữ ký Trưởng đơn vị"
                value={scannedProposalUrl}
                onChange={setScannedProposalUrl}
                disabled={isReadOnly}
                required
                placeholder="https://storage.iuh.edu.vn/proposal_scan.pdf"
                helpText="Tải lên bản scan Tờ trình đề nghị khen thưởng có chữ ký và đóng dấu của Trưởng đơn vị."
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-4 border-t">
        <Badge
          variant={
            dossier?.status === "COUNCIL_APPROVED"
              ? "default"
              : dossier?.status === "PENDING_COUNCIL_EXCEPTION"
              ? "destructive"
              : dossier?.status === "SUBMITTED"
              ? "secondary"
              : "outline"
          }
          className="text-sm px-3 py-1"
        >
          Trạng thái hồ sơ: {dossier?.status ?? "DRAFT"}
        </Badge>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            disabled={saving || isReadOnly}
            onClick={handleSaveDraft}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            Lưu Bản Nháp
          </Button>
          <Button
            disabled={saving || isReadOnly}
            onClick={handleSubmit}
            className="gap-2 bg-primary hover:bg-primary/90"
          >
            <Send className="h-4 w-4" />
            Nộp Hồ Sơ Thi Đua Lên Trường
          </Button>
        </div>
      </div>
    </div>
  );
}

