import { useState, useEffect } from "react";
import { Building2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { isAdmin } from "@/lib/roleUtils";
import {
  Users,
  Eye,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Search,
  Download,
  Award,
} from "lucide-react";
import { exportDocxWithData } from "@/lib/docxExportHelper";
import { evaluationApi } from "@/features/evaluation/api";
import { departmentApi } from "@/features/departments/api";
import { userApi } from "@/features/users/api";
import type {
  PeriodResponseDto,
  PersonalEvaluationResponseDto,
  AnnualEvaluationRating,
} from "@/services/evaluation.types";
import type { DepartmentResponse } from "@/services/department.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export default function UnitStaffEvaluationsPage() {
  const { user } = useAuth();
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");

  const [evaluations, setEvaluations] = useState<PersonalEvaluationResponseDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("PENDING"); // PENDING | RETURNED | REVIEWED | DRAFT | ALL

  // Dialog xem chi tiết
  const [viewingEval, setViewingEval] = useState<PersonalEvaluationResponseDto | null>(null);

  // Dialog trả về hồ sơ
  const [returningEval, setReturningEval] = useState<PersonalEvaluationResponseDto | null>(null);
  const [returnReason, setReturnReason] = useState("");
  const [processingReturn, setProcessingReturn] = useState(false);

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

  const loadEvaluations = async (periodId: string, deptId: string) => {
    if (!periodId || !deptId) return;
    setLoading(true);
    try {
      const data = await evaluationApi.getDepartmentEvaluations(deptId, periodId);
      setEvaluations(data || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Chưa thể lấy danh sách hồ sơ cán bộ";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPeriodId && selectedDeptId) {
      loadEvaluations(selectedPeriodId, selectedDeptId);
    }
  }, [selectedPeriodId, selectedDeptId]);

  const handleConfirmReturn = async () => {
    if (!returningEval) return;
    if (!returnReason.trim()) {
      toast.warning("Vui lòng ghi rõ lý do trả về để cán bộ chỉnh sửa!");
      return;
    }

    setProcessingReturn(true);
    try {
      await evaluationApi.returnEvaluation(returningEval.id, returnReason.trim());
      toast.success(`Đã trả về hồ sơ của cán bộ ${returningEval.fullName} thành công!`);
      setReturningEval(null);
      setReturnReason("");
      await loadEvaluations(selectedPeriodId, selectedDeptId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi trả về hồ sơ";
      toast.error(msg);
    } finally {
      setProcessingReturn(false);
    }
  };

  const handleExportCstdcsDocx = async (item: PersonalEvaluationResponseDto) => {
    try {
      let reportData: any = {};
      if (item.cstdcsReportJson) {
        try {
          reportData =
            typeof item.cstdcsReportJson === "string"
              ? JSON.parse(item.cstdcsReportJson)
              : item.cstdcsReportJson;
        } catch {
          reportData = {};
        }
      }

      const now = new Date(item.submittedAt || Date.now());
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const dataToMerge: Record<string, unknown> = {
        fullName: (item.fullName || "Cán bộ").toUpperCase(),
        departmentName: item.departmentName || "Khoa Công nghệ Thông tin",
        position: item.isManager ? "Trưởng đơn vị / Cán bộ quản lý" : "Giảng viên",
        birthDate: "...",
        gender: "Nam/Nữ",
        ethnicity: "Kinh",
        homeTown: "...",
        residence: "...",
        educationLevel: "Đại học",
        degree: "Tiến sĩ",
        initiativeName:
          reportData.initiativeName ||
          "Sáng kiến đổi mới phương pháp giảng dạy và ứng dụng công nghệ thông tin",
        decisionNumber: reportData.decisionNumber || "Số ... /QĐ-ĐHCN",
        initiativeSummary:
          reportData.initiativeSummary ||
          "Sáng kiến đã được áp dụng hiệu quả vào công tác đào tạo và nghiên cứu khoa học của Khoa và Nhà trường.",
        signDay,
        signMonth,
        signYear,
        signatureImage: item.signatureUrl || "",
      };

      await exportDocxWithData(
        "/templates/6 Bao cao thanh tich danh hieu CSTD Co So_template.docx",
        dataToMerge,
        `06_Bao_cao_CSTDCS_${item.personalId || "can_bo"}.docx`
      );
      toast.success("Đã xuất Báo cáo CSTĐCS (Mẫu 06) thành công!");
    } catch (err: any) {
      toast.error("Không thể xuất file CSTĐCS: " + (err?.message || err));
    }
  };

  const parseCriteria = (jsonStr?: string) => {
    if (!jsonStr) return {};
    try {
      return typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
    } catch {
      return {};
    }
  };

  const formatRatingText = (rating?: AnnualEvaluationRating) => {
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
        return "Chưa xếp loại";
    }
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "SUBMITTED":
        return (
          <Badge className="bg-blue-600 text-white font-medium flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> Đã nộp
          </Badge>
        );
      case "RETURNED":
        return (
          <Badge variant="destructive" className="flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" /> Bị trả về
          </Badge>
        );
      case "DRAFT":
        return (
          <Badge variant="secondary" className="flex items-center gap-1">
            <Clock className="h-3 w-3" /> Bản nháp
          </Badge>
        );
      case "PARTY_REVIEWED":
        return (
          <Badge className="bg-indigo-600 text-white flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> Chi bộ đã nhận xét
          </Badge>
        );
      case "UNIT_REVIEWED":
        return (
          <Badge className="bg-purple-600 text-white flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> Khoa đã bình xét
          </Badge>
        );
      case "FINAL_APPROVED":
      case "APPROVED":
        return (
          <Badge className="bg-emerald-600 text-white flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> Trường đã phê chuẩn
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const countTotal = evaluations.length;
  const countPending = evaluations.filter((e) => e.status === "SUBMITTED" || e.status === "PARTY_REVIEWED").length;
  const countDraft = evaluations.filter((e) => e.status === "DRAFT").length;
  const countReturned = evaluations.filter((e) => e.status === "RETURNED").length;
  const countReviewed = evaluations.filter(
    (e) => e.status === "UNIT_REVIEWED" || e.status === "FINAL_APPROVED"
  ).length;

  const filteredEvals = evaluations.filter((e) => {
    if (searchKeyword.trim()) {
      const kw = searchKeyword.toLowerCase();
      const match =
        e.fullName?.toLowerCase().includes(kw) ||
        e.personalId?.toLowerCase().includes(kw);
      if (!match) return false;
    }

    if (statusFilter === "PENDING") {
      return e.status === "SUBMITTED" || e.status === "PARTY_REVIEWED";
    }
    if (statusFilter === "RETURNED") {
      return e.status === "RETURNED";
    }
    if (statusFilter === "REVIEWED") {
      return e.status === "UNIT_REVIEWED" || e.status === "FINAL_APPROVED";
    }
    if (statusFilter === "DRAFT") {
      return e.status === "DRAFT";
    }
    return true; // "ALL"
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-7 w-7 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">
              Duyệt Hồ Sơ Tự Đánh Giá Cá Nhân (Mẫu 01 / Mẫu 02)
            </h1>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Thẩm tra nội dung tự đánh giá của cán bộ, giảng viên trong đơn vị; phê duyệt hoặc trả về yêu cầu sửa
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Đơn vị:</Label>
            {isAdmin(user) ? (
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
            ) : (
              <Badge variant="outline" className="px-3 py-1.5 text-sm font-semibold bg-primary/5 text-primary border-primary/20 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                {departments.find((d) => d.id === selectedDeptId)?.departmentName || user?.departmentName || "Đơn vị của bạn"}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Đợt:</Label>
            <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
              <SelectTrigger className="w-[160px]">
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

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card
          onClick={() => setStatusFilter("ALL")}
          className={`p-3.5 shadow-xs cursor-pointer transition-all ${
            statusFilter === "ALL" ? "border-[#21409A] ring-2 ring-[#21409A]/20 bg-blue-50/30" : "hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-muted-foreground">Tất cả nhân sự</div>
          <div className="text-xl font-bold mt-1 text-slate-800">{countTotal}</div>
        </Card>
        <Card
          onClick={() => setStatusFilter("PENDING")}
          className={`p-3.5 shadow-xs cursor-pointer transition-all ${
            statusFilter === "PENDING" ? "border-blue-600 ring-2 ring-blue-600/20 bg-blue-50/50" : "hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-muted-foreground flex items-center justify-between">
            <span>Cần duyệt (Đã nộp)</span>
            <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
          </div>
          <div className="text-xl font-bold mt-1 text-blue-600">{countPending}</div>
        </Card>
        <Card
          onClick={() => setStatusFilter("RETURNED")}
          className={`p-3.5 shadow-xs cursor-pointer transition-all ${
            statusFilter === "RETURNED" ? "border-rose-600 ring-2 ring-rose-600/20 bg-rose-50/30" : "hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-muted-foreground">Bị trả về</div>
          <div className="text-xl font-bold mt-1 text-rose-600">{countReturned}</div>
        </Card>
        <Card
          onClick={() => setStatusFilter("REVIEWED")}
          className={`p-3.5 shadow-xs cursor-pointer transition-all ${
            statusFilter === "REVIEWED" ? "border-purple-600 ring-2 ring-purple-600/20 bg-purple-50/30" : "hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-muted-foreground">Khoa đã bình xét</div>
          <div className="text-xl font-bold mt-1 text-purple-600">{countReviewed}</div>
        </Card>
        <Card
          onClick={() => setStatusFilter("DRAFT")}
          className={`p-3.5 shadow-xs cursor-pointer transition-all ${
            statusFilter === "DRAFT" ? "border-slate-500 ring-2 ring-slate-500/20 bg-slate-50" : "hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-muted-foreground">Bản nháp / Chưa nộp</div>
          <div className="text-xl font-bold mt-1 text-slate-500">{countDraft}</div>
        </Card>
      </div>

      {/* Main Table Card */}
      <Card className="border shadow-xs">
        <CardHeader className="pb-3 border-b bg-slate-50/50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-slate-800">
                Danh Sách Hồ Sơ Đánh Giá Cán Bộ - Giảng Viên
              </CardTitle>
              <CardDescription>
                Bấm "Xem hồ sơ" để kiểm tra toàn bộ tiêu chí Phần I & Phần II hoặc bấm "Trả về" nếu kê khai sai
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Tìm mã hoặc tên cán bộ..."
                className="pl-9 h-9 text-xs"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
              />
            </div>
          </div>

          {/* Quick Filter Tabs */}
          <div className="flex flex-wrap gap-1.5 pt-3 border-t mt-3">
            {[
              { id: "PENDING", label: `Chờ duyệt (${countPending})` },
              { id: "RETURNED", label: `Bị trả về (${countReturned})` },
              { id: "REVIEWED", label: `Khoa đã bình xét (${countReviewed})` },
              { id: "DRAFT", label: `Bản nháp (${countDraft})` },
              { id: "ALL", label: `Tất cả (${countTotal})` },
            ].map((tab) => (
              <Button
                key={tab.id}
                variant={statusFilter === tab.id ? "default" : "outline"}
                size="sm"
                className={`h-7 text-xs px-2.5 ${
                  statusFilter === tab.id
                    ? "bg-[#21409A] hover:bg-[#1a347d] text-white shadow-2xs font-semibold"
                    : "text-slate-600 bg-white"
                }`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-16 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : filteredEvals.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              Không có hồ sơ đánh giá nào trong đợt này.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs font-semibold text-slate-500 bg-slate-50/30">
                    <th className="py-3 px-4">Cán bộ</th>
                    <th className="py-3 px-4">Biểu mẫu</th>
                    <th className="py-3 px-4">Tự xếp loại</th>
                    <th className="py-3 px-4">Danh hiệu đăng ký</th>
                    <th className="py-3 px-4 text-center">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEvals.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{item.fullName}</div>
                        <div className="text-xs font-mono text-slate-400">{item.personalId}</div>
                        <div className="flex gap-1.5 mt-1">
                          {item.isManager && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] bg-purple-100 text-purple-700 font-medium">
                              Quản lý
                            </span>
                          )}
                          {item.isPartyMember && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] bg-rose-100 text-rose-700 font-medium">
                              Đảng viên
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-xs font-medium text-slate-700">
                          {item.formType === "MAU_02_NGUOI_LAO_DONG" ? "Mẫu 02 (NLĐ)" : "Mẫu 01 (VC)"}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-xs font-medium text-slate-800">
                          {formatRatingText(item.selfRating)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {item.registeredTitles?.map((t) => (
                            <Badge
                              key={t}
                              variant="outline"
                              className={
                                t.includes("CSTDCS") || t.includes("CSTĐCS")
                                  ? "border-amber-400 text-amber-700 bg-amber-50"
                                  : "border-blue-300 text-blue-700 bg-blue-50"
                              }
                            >
                              {t.includes("CSTDCS") || t.includes("CSTĐCS") ? "CSTĐCS" : "LĐTT"}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-block">{renderStatusBadge(item.status)}</div>
                        {item.status === "RETURNED" && item.returnReason && (
                          <div className="text-[11px] text-rose-600 mt-1 max-w-xs truncate" title={item.returnReason}>
                            Lý do: {item.returnReason}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {item.registeredTitles?.includes("TITLE_CSTDCS") && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 flex items-center gap-1 font-semibold"
                              onClick={() => handleExportCstdcsDocx(item)}
                              title="Tải Mẫu 06 Báo cáo CSTĐCS"
                            >
                              <Download className="h-3 w-3 text-amber-600" />
                              Mẫu 06
                            </Button>
                          )}

                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs flex items-center gap-1"
                            onClick={() => setViewingEval(item)}
                          >
                            <Eye className="h-3.5 w-3.5 text-blue-600" />
                            Xem hồ sơ
                          </Button>

                          {(item.status === "SUBMITTED" || item.status === "PARTY_REVIEWED") && (
                            <Button
                              variant="destructive"
                              size="sm"
                              className="h-8 text-xs flex items-center gap-1"
                              onClick={() => {
                                setReturningEval(item);
                                setReturnReason("");
                              }}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Trả về
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* DIALOG XEM CHI TIẾT HỒ SƠ */}
      {viewingEval && (
        <Dialog open={!!viewingEval} onOpenChange={(open) => !open && setViewingEval(null)}>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between border-b pb-2">
                <span>
                  Hồ Sơ Đánh Giá: {viewingEval.fullName} ({viewingEval.personalId})
                </span>
                <div>{renderStatusBadge(viewingEval.status)}</div>
              </DialogTitle>
              <DialogDescription>
                Biểu mẫu:{" "}
                <strong>
                  {viewingEval.formType === "MAU_02_NGUOI_LAO_DONG"
                    ? "Mẫu số 02 (Người lao động)"
                    : "Mẫu số 01 (Viên chức)"}
                </strong>{" "}
                • Thời gian nộp:{" "}
                {viewingEval.submittedAt
                  ? new Date(viewingEval.submittedAt).toLocaleString("vi-VN")
                  : "Chưa nộp"}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 text-sm pt-2">
              {/* Cảnh báo nếu bị trả về */}
              {viewingEval.status === "RETURNED" && viewingEval.returnReason && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-900 text-xs">
                  <strong className="block font-semibold">Lý do đã trả về hồ sơ:</strong>
                  <p className="mt-0.5">{viewingEval.returnReason}</p>
                </div>
              )}

              {/* PHẦN I: KẾT QUẢ TỰ ĐÁNH GIÁ */}
              <div className="border rounded-lg p-4 space-y-3 bg-slate-50/50">
                <h4 className="font-bold text-slate-800 uppercase text-xs border-b pb-1">
                  I. Kết quả tự đánh giá
                </h4>
                {(() => {
                  const criteria = parseCriteria(viewingEval.criteriaScoresJson);
                  return (
                    <div className="space-y-2 text-xs">
                      <div>
                        <strong className="text-slate-600 block">1. Chính trị tư tưởng:</strong>
                        <p className="text-slate-800">{criteria.politicalIdeology || "—"}</p>
                      </div>
                      <div>
                        <strong className="text-slate-600 block">2. Đạo đức, lối sống:</strong>
                        <p className="text-slate-800">{criteria.ethicsLifestyle || "—"}</p>
                      </div>
                      <div>
                        <strong className="text-slate-600 block">3. Tác phong, lề lối làm việc:</strong>
                        <p className="text-slate-800">{criteria.workStyle || "—"}</p>
                      </div>
                      <div>
                        <strong className="text-slate-600 block">4. Ý thức tổ chức kỷ luật:</strong>
                        <p className="text-slate-800">{criteria.disciplineSense || "—"}</p>
                      </div>
                      <div>
                        <strong className="text-slate-600 block">5. Kết quả thực hiện chức trách, nhiệm vụ:</strong>
                        <p className="text-slate-800">{criteria.taskPerformance || "—"}</p>
                      </div>
                      <div>
                        <strong className="text-slate-600 block">6. Thái độ phục vụ phụ huynh, người học:</strong>
                        <p className="text-slate-800">{criteria.serviceAttitude || "—"}</p>
                      </div>

                      {/* Tiêu chí quản lý */}
                      {viewingEval.isManager && (
                        <div className="mt-3 pt-2 border-t border-purple-200 bg-purple-50/40 p-2 rounded space-y-2">
                          <span className="font-bold text-purple-900 uppercase block">
                            Phần dành riêng cho viên chức quản lý
                          </span>
                          <div>
                            <strong className="text-slate-600 block">7. Kết quả hoạt động của đơn vị:</strong>
                            <p className="text-slate-800">{criteria.unitOperationResult || "—"}</p>
                          </div>
                          <div>
                            <strong className="text-slate-600 block">8. Năng lực lãnh đạo, quản lý:</strong>
                            <p className="text-slate-800">{criteria.leadershipCapacity || "—"}</p>
                          </div>
                          <div>
                            <strong className="text-slate-600 block">9. Năng lực tập hợp, đoàn kết:</strong>
                            <p className="text-slate-800">{criteria.solidarityCapacity || "—"}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* PHẦN II: TỰ NHẬN XÉT, XẾP LOẠI */}
              <div className="border rounded-lg p-4 space-y-3 bg-slate-50/50">
                <h4 className="font-bold text-slate-800 uppercase text-xs border-b pb-1">
                  II. Tự nhận xét, xếp loại chất lượng
                </h4>
                <div className="space-y-2 text-xs">
                  <div>
                    <strong className="text-slate-600 block">- Ưu điểm:</strong>
                    <p className="text-slate-800">{viewingEval.strengths || "—"}</p>
                  </div>
                  <div>
                    <strong className="text-slate-600 block">- Tồn tại, hạn chế:</strong>
                    <p className="text-slate-800">{viewingEval.weaknesses || "—"}</p>
                  </div>
                  <div>
                    <strong className="text-slate-600 block">- Phương hướng, biện pháp khắc phục:</strong>
                    <p className="text-slate-800">{viewingEval.remedies || "—"}</p>
                  </div>
                  <div className="pt-2 border-t flex items-center justify-between">
                    <div>
                      <strong className="text-slate-600 block">Mức tự xếp loại:</strong>
                      <span className="font-bold text-primary">{formatRatingText(viewingEval.selfRating)}</span>
                    </div>
                    <div>
                      <strong className="text-slate-600 block">Danh hiệu đăng ký:</strong>
                      <div className="flex gap-1 mt-0.5">
                        {viewingEval.registeredTitles?.map((t) => (
                          <Badge key={t} variant="secondary">
                            {t.includes("CSTDCS") ? "CSTĐCS" : "LĐTT"}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* PHẦN III: BÁO CÁO THÀNH TÍCH CSTĐCS (NẾU CÓ ĐĂNG KÝ CSTĐCS) */}
              {viewingEval.registeredTitles?.includes("TITLE_CSTDCS") && (
                <div className="border border-amber-300 rounded-lg p-4 space-y-3 bg-amber-50/50">
                  <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                    <h4 className="font-bold text-amber-950 uppercase text-xs flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-600" />
                      III. Báo cáo thành tích Chiến sĩ thi đua cơ sở (Mẫu 06)
                    </h4>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleExportCstdcsDocx(viewingEval)}
                      className="h-7 text-xs bg-white text-amber-900 border-amber-300 hover:bg-amber-100 flex items-center gap-1 font-semibold"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-600" />
                      Tải Báo cáo Mẫu 06 (Word)
                    </Button>
                  </div>
                  {(() => {
                    let parsed: any = {};
                    if (viewingEval.cstdcsReportJson) {
                      try {
                        parsed =
                          typeof viewingEval.cstdcsReportJson === "string"
                            ? JSON.parse(viewingEval.cstdcsReportJson)
                            : viewingEval.cstdcsReportJson;
                      } catch {
                        parsed = {};
                      }
                    }
                    return (
                      <div className="space-y-2 text-xs bg-white p-3 rounded border border-amber-200 text-slate-800">
                        <div>
                          <strong className="text-slate-600 block">Tên sáng kiến / Đề tài NCKH:</strong>
                          <p className="font-medium text-slate-900">{parsed.initiativeName || "—"}</p>
                        </div>
                        <div>
                          <strong className="text-slate-600 block">Số quyết định / Giấy công nhận:</strong>
                          <p className="font-mono text-blue-700">{parsed.decisionNumber || "—"}</p>
                        </div>
                        <div>
                          <strong className="text-slate-600 block">Tóm tắt hiệu quả áp dụng:</strong>
                          <p className="text-slate-700 leading-relaxed">{parsed.initiativeSummary || "—"}</p>
                        </div>
                        {parsed.duties && (
                          <div>
                            <strong className="text-slate-600 block">Nhiệm vụ được giao:</strong>
                            <p className="text-slate-700">{parsed.duties}</p>
                          </div>
                        )}
                        {parsed.results && (
                          <div>
                            <strong className="text-slate-600 block">Kết quả công tác cá nhân:</strong>
                            <p className="text-slate-700">{parsed.results}</p>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            <DialogFooter className="border-t pt-3 flex justify-between items-center">
              <div>
                {(viewingEval.status === "SUBMITTED" || viewingEval.status === "PARTY_REVIEWED") && (
                  <Button
                    variant="destructive"
                    size="sm"
                    className="flex items-center gap-1.5"
                    onClick={() => {
                      setReturningEval(viewingEval);
                      setViewingEval(null);
                      setReturnReason("");
                    }}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Trả về hồ sơ này
                  </Button>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={() => setViewingEval(null)}>
                Đóng
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* DIALOG XÁC NHẬN TRẢ VỀ HỒ SƠ */}
      {returningEval && (
        <Dialog open={!!returningEval} onOpenChange={(open) => !open && setReturningEval(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-rose-700">
                <RotateCcw className="h-5 w-5" />
                Trả Về Hồ Sơ Yêu Cầu Chỉnh Sửa
              </DialogTitle>
              <DialogDescription>
                Cán bộ: <strong>{returningEval.fullName}</strong> ({returningEval.personalId})
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-sm">
              <Label htmlFor="returnReasonInput" className="font-semibold block">
                Lý do trả về hồ sơ <span className="text-red-500">*</span>:
              </Label>
              <Textarea
                id="returnReasonInput"
                rows={4}
                placeholder="Nêu rõ lý do trả về (ví dụ: Thiếu nội dung tiêu chí 5, tự đánh giá chưa khớp với kết quả giảng dạy, cần bổ sung minh chứng...)"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Sau khi trả về, cán bộ sẽ nhận được thông báo kèm lý do này và được mở khóa quyền chỉnh sửa hồ sơ.
              </p>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                disabled={processingReturn}
                onClick={() => setReturningEval(null)}
              >
                Hủy bỏ
              </Button>
              <Button
                variant="destructive"
                disabled={processingReturn || !returnReason.trim()}
                onClick={handleConfirmReturn}
                className="flex items-center gap-1.5"
              >
                <RotateCcw className="h-4 w-4" />
                {processingReturn ? "Đang xử lý..." : "Xác nhận trả về"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

