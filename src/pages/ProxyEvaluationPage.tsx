import { useState, useEffect } from "react";
import {
  FileText,
  Save,
  Send,
  Upload,
  UserCheck,
  Users,
  Search,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import { userApi } from "@/features/users/api";
import { departmentApi } from "@/features/departments/api";
import type {
  PeriodResponseDto,
  PersonalEvaluationResponseDto,
  PersonalEvaluationRequestDto,
  AnnualEvaluationRating,
  EvaluationFormType,
} from "@/services/evaluation.types";
import type { UserResponse } from "@/services/user.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";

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
  const [proxySignatureScanUrl, setProxySignatureScanUrl] = useState<string>("");

  // Existing evaluations in department
  const [deptEvaluations, setDeptEvaluations] = useState<PersonalEvaluationResponseDto[]>([]);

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
        toast.error(`Mã nhân sự [${trimmed}] không tồn tại trong hệ thống IUH`);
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
      toast.success(`Tìm thấy nhân sự: ${user.fullName} (${user.personalId})`);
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
    } else {
      // Default reset
      setFormType("MAU_01_VIEN_CHUC");
      setSelfRating("HOAN_THANH_TOT_NHIEM_VU");
      setRegisteredTitles(["TITLE_LDTT_CN"]);
      setStrengths("");
      setWeaknesses("");
      setRemedies("");
      setProxySignatureScanUrl("");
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
      toast.success("Lưu bản nháp nhập hộ thành công!");
      loadDeptEvaluations();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Lỗi lưu bản nháp"));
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
      toast.error(
        "Theo CV 882: Khi Thư ký nhập hộ bắt buộc phải cung cấp bản scan chữ ký hoặc tài liệu ủy quyền của cán bộ!"
      );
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
      toast.success("Nộp hồ sơ đánh giá thay cho cán bộ thành công!");
      loadDeptEvaluations();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Lỗi khi nộp hồ sơ"));
    } finally {
      setSaving(false);
    }
  };

  const selectedTargetUser = departmentUsers.find((u) => u.id === selectedTargetUserId);

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <UserCheck className="h-7 w-7 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">
              Nhập Hộ Đánh Giá Cá Nhân (Thư Ký / Quản Trị Đơn Vị)
            </h1>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Hỗ trợ nhập hồ sơ tự đánh giá cho cán bộ, giảng viên theo Mẫu 01/02 (Tuân thủ biểu mẫu IUH và Công văn 882/ĐHCN-TCHC)
          </p>
        </div>

        {/* Period Selector */}
        <div className="flex items-center gap-3">
          <Label className="whitespace-nowrap font-medium text-sm">Đợt đánh giá:</Label>
          <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
            <SelectTrigger className="w-[260px]">
              <SelectValue placeholder="Chọn đợt đánh giá..." />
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
      </div>

      {/* Target User Selection */}
      <Card className="border-blue-200 bg-blue-50/40">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2 text-blue-900">
            <Users className="h-5 w-5 text-blue-600" />
            Bước 1: Chọn Cán Bộ Cần Nhập Hộ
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
      <Card className="border-amber-300 bg-amber-50/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2 text-amber-900">
            <Upload className="h-5 w-5 text-amber-600" />
            Bước 2: Đính Kèm Bản Scan Chữ Ký / Văn Bản Ủy Quyền
          </CardTitle>
          <CardDescription className="text-amber-800">
            Theo quy định, nhập hộ bắt buộc phải có đường dẫn file ảnh scan chữ ký hoặc biên bản đồng thuận của cán bộ.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="proxySignature" className="text-sm font-medium">
              Đường dẫn (URL) bản scan chữ ký xác nhận <span className="text-red-500">*</span>:
            </Label>
            <Input
              id="proxySignature"
              placeholder="https://storage.iuh.edu.vn/signatures/2026/signature_scan_cb01.pdf hoặc link file đính kèm"
              value={proxySignatureScanUrl}
              onChange={(e) => setProxySignatureScanUrl(e.target.value)}
              className="bg-white"
            />
            <p className="text-xs text-muted-foreground">
              Nhập link tài liệu lưu trữ nội bộ của đơn vị (Drive / Cloud / Server IUH).
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Form Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            Bước 3: Nội Dung Tự Đánh Giá (Mẫu 01 / Mẫu 02)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Form Type & Self Rating */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Loại Biểu Mẫu Đánh Giá:</Label>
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
              <Label className="text-sm font-semibold">Mức Tự Xếp Loại Đề Xuất:</Label>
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
            <Label className="text-sm font-semibold">Danh Hiệu Thi Đua Cá Nhân Đăng Ký:</Label>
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
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-primary"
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
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-primary"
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
          <div className="flex items-center justify-end gap-3 pt-4 border-t">
            <Button
              variant="outline"
              disabled={saving || !selectedTargetUserId}
              onClick={handleSaveDraft}
              className="gap-2"
            >
              <Save className="h-4 w-4" />
              Lưu Bản Nháp
            </Button>
            <Button
              disabled={saving || !selectedTargetUserId}
              onClick={handleSubmit}
              className="gap-2"
            >
              <Send className="h-4 w-4" />
              Nộp Hồ Sơ Hộ
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Overview Table of Department Submissions */}
      {deptEvaluations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Hồ Sơ Đã Nộp Trong Đơn Vị ({deptEvaluations.length})
            </CardTitle>
            <CardDescription>
              Theo dõi tình trạng nộp hồ sơ của toàn bộ cán bộ thuộc đơn vị trong đợt này
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground text-xs font-semibold">
                    <th className="py-2.5 px-3">Cán bộ</th>
                    <th className="py-2.5 px-3">Biểu mẫu</th>
                    <th className="py-2.5 px-3">Tự xếp loại</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                    <th className="py-2.5 px-3">Nhập hộ</th>
                    <th className="py-2.5 px-3 text-right">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {deptEvaluations.map((ev) => (
                    <tr key={ev.id} className="hover:bg-muted/40">
                      <td className="py-2.5 px-3 font-medium">
                        {ev.fullName}
                        <div className="text-xs text-muted-foreground">{ev.personalId}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge variant="outline">
                          {ev.formType === "MAU_02_NGUOI_LAO_DONG" || ev.formType === "MAU_06_NGUOI_LAO_DONG"
                            ? "Mẫu 02 (Người lao động)"
                            : "Mẫu 01 (Viên chức)"}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3">{ev.selfRating || "—"}</td>
                      <td className="py-2.5 px-3">
                        <Badge
                          variant={
                            ev.status === "FINAL_APPROVED"
                              ? "default"
                              : ev.status === "SUBMITTED"
                              ? "secondary"
                              : "outline"
                          }
                        >
                          {ev.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3">
                        {ev.isProxy ? (
                          <Badge variant="destructive" className="text-xs">
                            Có (Bản scan đính kèm)
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">Tự nộp</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleSelectTargetUser(ev.userId)}
                        >
                          Chọn sửa
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
