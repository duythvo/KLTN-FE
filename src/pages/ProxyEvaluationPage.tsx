import { PageHeader } from "@/components/common/PageHeader";
import { ProgressSteps } from "@/components/common/ProgressSteps";
import { DossierTaskList, type DossierTask } from "@/features/evaluation/components/DossierTaskList";
import { StepTimeline } from "@/components/common/StepTimeline";
import { DOSSIER_STATUS_LABEL, dossierEvents, dossierSteps } from "@/features/evaluation/dossierSteps";
import { ActivePeriodLabel } from "@/components/evaluation/ActivePeriodLabel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card,CardContent,CardDescription,CardHeader,CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from "@/components/ui/select";
import { Table,TableBody,TableCell,TableHead,TableHeader,TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { departmentApi } from "@/features/departments/api";
import { evaluationApi } from "@/features/evaluation/api";
import { userApi } from "@/features/users/api";
import { getErrorMessage, scrollPageToTop } from "@/lib/utils";
import type {
AnnualEvaluationRating,
EvaluationFormType,
PeriodResponseDto,
PersonalEvaluationRequestDto,
PersonalEvaluationResponseDto,
} from "@/services/evaluation.types";
import type { UserResponse } from "@/services/user.types";
import {
CheckCircle,
Save,
Search,
Send,
XCircle
} from "lucide-react";
import { useEffect,useState } from "react";
import { toast } from "sonner";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

export default function ProxyEvaluationPage() {
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [currentUser, setCurrentUser] = useState<UserResponse | null>(null);
  const [departmentId, setDepartmentId] = useState<string>("");
  const [departmentUsers, setDepartmentUsers] = useState<UserResponse[]>([]);
  const [selectedTargetUserId, setSelectedTargetUserId] = useState<string>("");
    const [saving, setSaving] = useState(false);
  const [searchPersonalId, setSearchPersonalId] = useState("");
  const [checkingPersonalId, setCheckingPersonalId] = useState(false);
  const [personalIdCheckResult, setPersonalIdCheckResult] = useState<{
    checked: boolean;
    exists: boolean;
    message: string;
  } | null>(null);

  // Form states
  const [formType, setFormType] = useState<EvaluationFormType>("MAU_01_VIEN_CHUC");
  const [selfRating, setSelfRating] = useState<AnnualEvaluationRating>("HOAN_THANH_TOT_NHIEM_VU");
  const [registeredTitles, setRegisteredTitles] = useState<string[]>(["TITLE_LDTT_CN"]);
  const [strengths, setStrengths] = useState<string>("");
  const [weaknesses, setWeaknesses] = useState<string>("");
  const [remedies, setRemedies] = useState<string>("");
  /** Object key MinIO của bản scan chữ ký (do API tải lên cấp), không phải URL. */
  const [proxySignatureScanUrl, setProxySignatureScanUrl] = useState<string>("");
  const [scanFileName, setScanFileName] = useState<string>("");
  const [uploadingScan, setUploadingScan] = useState(false);

  // Existing evaluations in department
  const [deptEvaluations, setDeptEvaluations] = useState<PersonalEvaluationResponseDto[]>([]);
  const existingEvaluation = deptEvaluations.find((e) => e.userId === selectedTargetUserId);
  const existingEvaluationId = existingEvaluation?.id;

  useEffect(() => {
    // 1. Load active periods
    evaluationApi
      .getPeriods()
      .then((data) => {
        setPeriods(data);
        const active = data.find((p) => p.status === "OPEN");
        if (active) setSelectedPeriodId(active.id);
      })
      .catch((err) => toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.evaluationPeriodsLoadFailed)));

    // 2. Load current user info and departments
    Promise.all([userApi.getMyInfo(), departmentApi.getAll({ size: 100 })])
      .then(([userRes, deptRes]) => {
        const u = userRes.data.result;
        setCurrentUser(u);

        const depts = deptRes.data.result.content || [];
        const matchedDept = depts.find(
          (d) => d.departmentName === u.departmentName
        );
        if (matchedDept) {
          setDepartmentId(matchedDept.id);
          loadUsersInDepartment(matchedDept.id);
        } else {
          // If not matched by name, fallback to all users
          loadAllUsers();
        }
      })
      .catch(() => toast.error("Không thể tải thông tin cán bộ"));
  }, []);

  const loadUsersInDepartment = async (deptId: string) => {
    try {
      const res = await userApi.getAll({ departmentId: deptId, size: 100 });
      setDepartmentUsers(res.data.result.content || []);
    } catch {
      loadAllUsers();
    }
  };

  const loadAllUsers = async () => {
    try {
      const res = await userApi.getAll({ size: 100 });
      setDepartmentUsers(res.data.result.content || []);
    } catch {
      toast.error("Không thể tải danh sách cán bộ");
    }
  };

  const loadDeptEvaluations = async () => {
    if (!departmentId || !selectedPeriodId) return;
    try {
      const list = await evaluationApi.getDepartmentEvaluations(
        departmentId,
        selectedPeriodId
      );
      setDeptEvaluations(list);
    } catch {
      // User might not have permission to view all department evaluations yet
    }
  };

  useEffect(() => {
    if (departmentId && selectedPeriodId) {
      loadDeptEvaluations();
    }
  }, [departmentId, selectedPeriodId]);

    const handleCheckPersonalId = async () => {
    const trimmed = searchPersonalId.trim();
    if (!trimmed) {
      toast.warning("Vui lòng nhập mã nhân sự cần kiểm tra");
      return;
    }
    setCheckingPersonalId(true);
    try {
      const res = await userApi.getByPersonalId(trimmed);
      const user = res.data.result;
      if (!user) {
        setPersonalIdCheckResult({
          checked: true,
          exists: false,
          message: `Mã nhân sự [${trimmed}] không tồn tại trong hệ thống IUH`,
        });
        toast.error(`Không tìm thấy mã nhân sự ${trimmed}`);
        return;
      }
      setDepartmentUsers((prev) => {
        if (!prev.some((u) => u.id === user.id)) {
          return [...prev, user];
        }
        return prev;
      });
      handleSelectTargetUser(user.id);
      setPersonalIdCheckResult({
        checked: true,
        exists: true,
        message: `✓ Hợp lệ: ${user.fullName} (${user.personalId}) - ${user.departmentName || "IUH"}`,
      });
      toast.success(`Tìm thấy nhân sự ${user.fullName}`);
    } catch (err: unknown) {
      const msg = getErrorMessage(err, `Mã nhân sự [${trimmed}] không tồn tại trong hệ thống IUH`);
      setPersonalIdCheckResult({
        checked: true,
        exists: false,
        message: msg,
      });
      toast.error(msg);
    } finally {
      setCheckingPersonalId(false);
    }
  };

  const handleSelectTargetUser = (userId: string) => {
    setSelectedTargetUserId(userId);
    // Find if there is an existing evaluation in deptEvaluations
    const existing = deptEvaluations.find((e) => e.userId === userId);
    if (existing) {
      const existingForm =
        existing.formType === "MAU_02_NGUOI_LAO_DONG" || existing.formType === "MAU_06_NGUOI_LAO_DONG"
          ? "MAU_02_NGUOI_LAO_DONG"
          : "MAU_01_VIEN_CHUC";
      setFormType(existingForm);
      setSelfRating(existing.selfRating || "HOAN_THANH_TOT_NHIEM_VU");
      setRegisteredTitles(existing.registeredTitles || ["TITLE_LDTT_CN"]);
      setStrengths(existing.strengths || "");
      setWeaknesses(existing.weaknesses || "");
      setRemedies(existing.remedies || "");
      setProxySignatureScanUrl(existing.proxySignatureScanUrl || "");
      setScanFileName("");
    } else {
      // Default reset
      setFormType("MAU_01_VIEN_CHUC");
      setSelfRating("HOAN_THANH_TOT_NHIEM_VU");
      setRegisteredTitles(["TITLE_LDTT_CN"]);
      setStrengths("");
      setWeaknesses("");
      setRemedies("");
      setProxySignatureScanUrl("");
      setScanFileName("");
    }
  };

  const handleTitleToggle = (title: string) => {
    setRegisteredTitles((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  const handleSaveDraft = async () => {
    if (!selectedPeriodId || !selectedTargetUserId) {
      toast.warning("Vui lòng chọn đợt đánh giá và cán bộ cần nhập hộ");
      return;
    }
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
        isProxy: true,
        proxyTargetUserId: selectedTargetUserId,
        proxySignatureScanUrl: proxySignatureScanUrl.trim() || undefined,
      };
      await evaluationApi.saveDraft(req);
      toast.success(COMMON_UI_MESSAGES.proxyDraftSaved);
      loadDeptEvaluations();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.proxyDraftSaveFailed));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPeriodId || !selectedTargetUserId) {
      toast.warning("Vui lòng chọn đợt đánh giá và cán bộ cần nhập hộ");
      return;
    }
    if (!proxySignatureScanUrl.trim()) {
      toast.error(COMMON_UI_MESSAGES.proxySignatureRequired);
      return;
    }
    if (!strengths.trim() || !weaknesses.trim()) {
      toast.warning("Vui lòng nhập đầy đủ ưu điểm và tồn tại hạn chế");
      return;
    }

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
        isProxy: true,
        proxyTargetUserId: selectedTargetUserId,
        proxySignatureScanUrl: proxySignatureScanUrl.trim(),
      };
      await evaluationApi.submitEvaluation(req);
      scrollPageToTop(); // show the success state at the top
      toast.success(COMMON_UI_MESSAGES.proxyEvaluationSubmitted);
      loadDeptEvaluations();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.proxyEvaluationSubmitFailed));
    } finally {
      setSaving(false);
    }
  };

  const selectedTargetUser = departmentUsers.find((u) => u.id === selectedTargetUserId);
  const proxyTasks: DossierTask[] = [
    { key: "chon", label: "Chọn cán bộ cần nhập hộ", level: "required", href: "#chon-can-bo", done: !!selectedTargetUserId },
    { key: "ban-ky", label: "Đính kèm bản scan chữ ký", level: "required", href: "#ban-ky", done: !!proxySignatureScanUrl.trim() || !!existingEvaluation?.proxySignatureScanUrl },
    { key: "noi-dung", label: "Viết ưu điểm và tồn tại, hạn chế", level: "required", href: "#noi-dung", done: !!strengths.trim() && !!weaknesses.trim() },
    { key: "nop", label: "Nộp hồ sơ hộ", level: "required", href: "#nop", done: !!existingEvaluation && existingEvaluation.status !== "DRAFT" && existingEvaluation.status !== "RETURNED" },
  ];

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* Header */}
      <PageHeader title={"Nhập hộ đánh giá cá nhân"} breadcrumbs={[{ label: "Nhập hộ đánh giá cá nhân" }]} actions={<><div className="flex items-center gap-3">
          <Label className="whitespace-nowrap font-medium text-sm">Đợt đánh giá:</Label>
          <ActivePeriodLabel period={periods.find((p) => p.id === selectedPeriodId)} />
        </div></>} />

      {existingEvaluation && (
        <Card className="border border-slate-200 px-2 py-4">
          <ProgressSteps
            {...dossierSteps(existingEvaluation.status, existingEvaluation.history, !!existingEvaluation.isManager && !!existingEvaluation.isPartyMember)}
            error={existingEvaluation.status === "RETURNED"}
          />
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <aside className="space-y-4 lg:sticky lg:top-20 lg:order-last">
        <DossierTaskList tasks={proxyTasks} />
        {existingEvaluation && (
          <StepTimeline
            {...dossierSteps(existingEvaluation.status, existingEvaluation.history, !!existingEvaluation.isManager && !!existingEvaluation.isPartyMember)}
            error={existingEvaluation.status === "RETURNED"}
            events={dossierEvents(existingEvaluation.history, existingEvaluation.createdAt)}
          />
        )}
      </aside>
      <div className="min-w-0 space-y-6">
      {/* Target User Selection */}
      <Card id="chon-can-bo" className="scroll-mt-24">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            Chọn cán bộ cần nhập hộ
          </CardTitle>
          <CardDescription>
            Đơn vị: <strong>{currentUser?.departmentName || "Đơn vị của bạn"}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Search and Check Personal ID */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <Label className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                <Search className="h-4 w-4 text-[#21409A]" />
                Kiểm tra / Tìm kiếm theo Mã nhân sự (personalId):
              </Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Nhập mã nhân sự (ví dụ: CB001, 18012345...)"
                  value={searchPersonalId}
                  onChange={(e) => {
                    setSearchPersonalId(e.target.value);
                    if (personalIdCheckResult) setPersonalIdCheckResult(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCheckPersonalId();
                    }
                  }}
                  className="bg-white max-w-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCheckPersonalId}
                  disabled={checkingPersonalId || !searchPersonalId.trim()}
                  className="border-[#21409A] text-[#21409A] hover:bg-blue-50"
                >
                  {checkingPersonalId ? "Đang kiểm tra..." : "Kiểm tra mã"}
                </Button>
              </div>

              {personalIdCheckResult && (
                <div
                  className={`flex items-center gap-2 p-2 rounded text-xs font-medium ${
                    personalIdCheckResult.exists
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-red-50 text-red-800 border border-red-200"
                  }`}
                >
                  {personalIdCheckResult.exists ? (
                    <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-600 shrink-0" />
                  )}
                  <span>{personalIdCheckResult.message}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium mb-1.5 block">Hoặc chọn từ danh sách cán bộ:</Label>
              <Select value={selectedTargetUserId} onValueChange={handleSelectTargetUser}>
                <SelectTrigger>
                  <SelectValue placeholder="-- Chọn cán bộ cần nhập hộ --" />
                </SelectTrigger>
                <SelectContent>
                  {departmentUsers.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.fullName} ({u.personalId}) - {u.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedTargetUser && (
              <div className="p-3 bg-white rounded border border-blue-200 text-sm space-y-1">
                <div>
                  Họ tên: <strong>{selectedTargetUser.fullName}</strong>
                </div>
                <div>
                  Mã cán bộ: <strong>{selectedTargetUser.personalId}</strong>
                </div>
                <div>
                  Email: <span>{selectedTargetUser.email}</span>
                </div>
              </div>
            )}
          </div>
          </div>
        </CardContent>
      </Card>

      {/* Mandatory Signature Attachment for Proxy */}
      <Card id="ban-ky" className="scroll-mt-24">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            Đính kèm bản scan chữ ký hoặc văn bản ủy quyền
          </CardTitle>
          <CardDescription>
            Bắt buộc có bản scan chữ ký hoặc biên bản đồng thuận của cán bộ.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="proxySignature" className="text-sm font-medium">
              Bản scan chữ ký xác nhận (PDF, JPG, PNG; tối đa 10 MB) <span className="text-red-500">*</span>:
            </Label>
            <Input
              id="proxySignature"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              disabled={uploadingScan || !selectedPeriodId}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file || !selectedPeriodId) return;
                setUploadingScan(true);
                try {
                  const uploaded = await evaluationApi.uploadProxySignature(file, selectedPeriodId);
                  setProxySignatureScanUrl(uploaded.objectKey);
                  setScanFileName(uploaded.fileName);
                  toast.success("Đã tải lên bản scan chữ ký.");
                } catch (err) {
                  toast.error(getErrorMessage(err, "Không tải lên được bản scan."));
                } finally {
                  setUploadingScan(false);
                }
              }}
              className="bg-white"
            />
            {uploadingScan && <p className="text-xs text-slate-600">Đang tải lên…</p>}
            {proxySignatureScanUrl && (
              <p className="text-xs text-emerald-700">
                Đã đính kèm: {scanFileName || "bản scan đã lưu trên hệ thống"}
                {existingEvaluationId && !scanFileName && (
                  <Button type="button" variant="link" className="h-auto p-0 pl-2 text-xs"
                    onClick={() => evaluationApi.openProxySignature(existingEvaluationId)
                      .catch((err) => toast.error(getErrorMessage(err, "Không mở được bản scan.")))}>
                    Xem
                  </Button>
                )}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Form Details */}
      <Card id="noi-dung" className="scroll-mt-24">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            Nội dung tự đánh giá (Mẫu 01 / Mẫu 02)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Form Type & Self Rating */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Loại biểu mẫu đánh giá</Label>
              <Select
                value={
                  formType === "MAU_02_NGUOI_LAO_DONG" || formType === "MAU_06_NGUOI_LAO_DONG"
                    ? "MAU_02_NGUOI_LAO_DONG"
                    : "MAU_01_VIEN_CHUC"
                }
                onValueChange={(v) => setFormType(v as EvaluationFormType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MAU_01_VIEN_CHUC">
                    Mẫu 01: Phiếu đánh giá, xếp loại chất lượng Viên chức
                  </SelectItem>
                  <SelectItem value="MAU_02_NGUOI_LAO_DONG">
                    Mẫu 02: Phiếu đánh giá, xếp loại chất lượng Người lao động
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold">Mức tự xếp loại đề xuất</Label>
              <Select
                value={selfRating}
                onValueChange={(v) => setSelfRating(v as AnnualEvaluationRating)}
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
          </div>

          {/* Titles */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Danh hiệu thi đua đăng ký</Label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <label
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  registeredTitles.includes("TITLE_LDTT_CN")
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-primary"
                  checked={registeredTitles.includes("TITLE_LDTT_CN")}
                  onChange={() => handleTitleToggle("TITLE_LDTT_CN")}
                />
                <div>
                  <div className="font-medium text-sm">Lao động tiên tiến (LĐTT)</div>
                  <div className="text-xs text-muted-foreground">
                    Điều kiện: Xếp loại Hoàn thành tốt nhiệm vụ trở lên, không vi phạm kỷ luật.
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  registeredTitles.includes("TITLE_CSTĐCS")
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-primary"
                  checked={registeredTitles.includes("TITLE_CSTĐCS")}
                  onChange={() => handleTitleToggle("TITLE_CSTĐCS")}
                />
                <div>
                  <div className="font-medium text-sm">Chiến sĩ thi đua cơ sở (CSTĐCS)</div>
                  <div className="text-xs text-muted-foreground">
                    Điều kiện: Đạt LĐTT + Có sáng kiến hoặc đề tài NCKH được nghiệm thu.
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* Textareas */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">
                1. Ưu điểm nổi bật trong năm học <span className="text-red-500">*</span>:
              </Label>
              <Textarea
                rows={3}
                placeholder="Nhập tóm tắt kết quả giảng dạy, NCKH, phục vụ cộng đồng..."
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">
                2. Tồn tại, hạn chế và khuyết điểm <span className="text-red-500">*</span>:
              </Label>
              <Textarea
                rows={2}
                placeholder="Nêu các điểm còn hạn chế trong công tác..."
                value={weaknesses}
                onChange={(e) => setWeaknesses(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">
                3. Phương hướng và biện pháp khắc phục:
              </Label>
              <Textarea
                rows={2}
                placeholder="Kế hoạch nâng cao trình độ, cải thiện hiệu quả công tác..."
                value={remedies}
                onChange={(e) => setRemedies(e.target.value)}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div id="nop" className="scroll-mt-24 flex items-center justify-end gap-3 pt-4 border-t">
            <Button
              variant="outline"
              disabled={saving || !selectedTargetUserId}
              onClick={handleSaveDraft}
              loading={saving}
              className="gap-2"
            >
              {!saving && <Save className="h-4 w-4" />}
              Lưu bản nháp
            </Button>
            <Button
              disabled={saving || !selectedTargetUserId}
              onClick={handleSubmit}
              loading={saving}
              className="gap-2"
            >
              {!saving && <Send className="h-4 w-4" />}
              Nộp hồ sơ hộ
            </Button>
          </div>
        </CardContent>
      </Card>
      </div>
      </div>

      {/* Overview Table of Department Submissions */}
      {deptEvaluations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Hồ sơ đã nộp trong đơn vị ({deptEvaluations.length})
            </CardTitle>
            
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table className="w-full text-sm">
                <TableHeader>
                  <TableRow className="border-b text-left text-muted-foreground text-xs font-semibold">
                    <TableHead className="py-2.5 px-3">Cán bộ</TableHead>
                    <TableHead className="py-2.5 px-3">Biểu mẫu</TableHead>
                    <TableHead className="py-2.5 px-3">Tự xếp loại</TableHead>
                    <TableHead className="py-2.5 px-3">Trạng thái</TableHead>
                    <TableHead className="py-2.5 px-3">Nhập hộ</TableHead>
                    <TableHead className="py-2.5 px-3 text-right">Chi tiết</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y">
                  {deptEvaluations.map((ev) => (
                    <TableRow key={ev.id} className="hover:bg-muted/40">
                      <TableCell className="py-2.5 px-3 font-medium">
                        {ev.fullName}
                        <div className="text-xs text-muted-foreground">{ev.personalId}</div>
                      </TableCell>
                      <TableCell className="py-2.5 px-3">
                        <Badge variant="outline">
                          {ev.formType === "MAU_02_NGUOI_LAO_DONG" || ev.formType === "MAU_06_NGUOI_LAO_DONG"
                            ? "Mẫu 02 (Người lao động)"
                            : "Mẫu 01 (Viên chức)"}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2.5 px-3">{ev.selfRating || "—"}</TableCell>
                      <TableCell className="py-2.5 px-3">
                        <Badge
                          variant={
                            ev.status === "FINAL_APPROVED"
                              ? "default"
                              : ev.status === "SUBMITTED"
                              ? "secondary"
                              : "outline"
                          }
                        >
                          {DOSSIER_STATUS_LABEL[ev.status] ?? ev.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2.5 px-3">
                        {ev.isProxy ? (
                          <Badge variant="destructive" className="text-xs">
                            Có (Bản scan đính kèm)
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">Tự nộp</span>
                        )}
                      </TableCell>
                      <TableCell className="py-2.5 px-3 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleSelectTargetUser(ev.userId)}
                        >
                          Chọn sửa
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
