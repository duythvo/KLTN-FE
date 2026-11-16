import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { isAdmin } from "@/lib/roleUtils";
import {
  Building2,
  Eye,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Search,
  Download,
} from "lucide-react";
import { getErrorMessage } from "@/lib/utils";
import { PageHeader } from "@/components/common/PageHeader";
import { UNIT_REVIEW_MESSAGES } from "@/constants/messages-unit-review";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DataTable } from "@/components/common/DataTable/index";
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
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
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
      .catch((err) => toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.loadPeriodsFailed)));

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
      .catch(() => toast.error(UNIT_REVIEW_MESSAGES.loadDepartmentFailed));
  }, []);

  const loadEvaluations = async (periodId: string, deptId: string) => {
    if (!periodId || !deptId) return;
    setLoading(true);
    try {
      const data = await evaluationApi.getDepartmentEvaluations(deptId, periodId);
      setEvaluations(data || []);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.loadStaffEvaluationsFailed));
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
      toast.warning(UNIT_REVIEW_MESSAGES.returnReasonRequired);
      return;
    }

    setProcessingReturn(true);
    try {
      await evaluationApi.returnEvaluation(returningEval.id, returnReason.trim());
      toast.success(UNIT_REVIEW_MESSAGES.returnSuccess);
      setReturningEval(null);
      setReturnReason("");
      await loadEvaluations(selectedPeriodId, selectedDeptId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.returnFailed));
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
      toast.success(UNIT_REVIEW_MESSAGES.exportCstdcsSuccess);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.exportCstdcsFailed));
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
          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 font-medium flex items-center gap-1">
            <Clock className="h-4 w-4" /> Đã nộp
          </Badge>
        );
      case "RETURNED":
        return (
          <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200 font-medium flex items-center gap-1">
            <AlertTriangle className="h-4 w-4" /> Bị trả về
          </Badge>
        );
      case "DRAFT":
        return (
          <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 font-medium flex items-center gap-1">
            Bản nháp
          </Badge>
        );
      case "PARTY_REVIEWED":
        return (
          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 font-medium flex items-center gap-1">
            <CheckCircle2 className="h-4 w-4" /> Chi bộ đã nhận xét
          </Badge>
        );
      case "UNIT_REVIEWED":
        return (
          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 font-medium flex items-center gap-1">
            <CheckCircle2 className="h-4 w-4" /> Khoa đã bình xét
          </Badge>
        );
      case "FINAL_APPROVED":
      case "APPROVED":
        return (
          <Badge className="bg-emerald-600 text-white font-medium flex items-center gap-1">
            <CheckCircle2 className="h-4 w-4" /> Trường đã phê chuẩn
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
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá thi đua" }, { label: "Hồ sơ cán bộ đơn vị" }]}
        title="Duyệt hồ sơ tự đánh giá"
        actions={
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
                <Building2 className="h-4 w-4" />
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
        }
      />

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card
          onClick={() => setStatusFilter("ALL")}
          className={`p-3.5 shadow-xs cursor-pointer transition-all ${
            statusFilter === "ALL" ? "border-[#21409A] ring-2 ring-[#21409A]/20" : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-slate-500">Tất cả nhân sự</div>
          <div className="text-xl font-bold mt-1 text-slate-900">{countTotal}</div>
        </Card>
        <Card
          onClick={() => setStatusFilter("PENDING")}
          className={`p-3.5 shadow-xs cursor-pointer transition-all ${
            statusFilter === "PENDING" ? "border-[#21409A] ring-2 ring-[#21409A]/20" : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-slate-500">Chờ duyệt</div>
          <div className="text-xl font-bold mt-1 text-amber-700">{countPending}</div>
        </Card>
        <Card
          onClick={() => setStatusFilter("RETURNED")}
          className={`p-3.5 shadow-xs cursor-pointer transition-all ${
            statusFilter === "RETURNED" ? "border-[#21409A] ring-2 ring-[#21409A]/20" : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-slate-500">Bị trả về</div>
          <div className="text-xl font-bold mt-1 text-red-600">{countReturned}</div>
        </Card>
        <Card
          onClick={() => setStatusFilter("REVIEWED")}
          className={`p-3.5 shadow-xs cursor-pointer transition-all ${
            statusFilter === "REVIEWED" ? "border-[#21409A] ring-2 ring-[#21409A]/20" : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-slate-500">Khoa đã bình xét</div>
          <div className="text-xl font-bold mt-1 text-emerald-700">{countReviewed}</div>
        </Card>
        <Card
          onClick={() => setStatusFilter("DRAFT")}
          className={`p-3.5 shadow-xs cursor-pointer transition-all ${
            statusFilter === "DRAFT" ? "border-[#21409A] ring-2 ring-[#21409A]/20" : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="text-xs text-slate-500">Bản nháp</div>
          <div className="text-xl font-bold mt-1 text-slate-500">{countDraft}</div>
        </Card>
      </div>

      {/* Main Table */}
      <DataTable
        columns={[
          {
            id: "staff",
            header: "Cán bộ",
            cell: (item) => (
              <div className="space-y-0.5">
                <div className="font-semibold text-slate-900">{item.fullName}</div>
                <div className="text-xs font-mono text-slate-500">{item.personalId}</div>
                <div className="flex gap-1.5 mt-1">
                  {item.isManager && (
                    <span className="px-1.5 rounded text-xs bg-slate-100 text-slate-700 font-medium">
                      Quản lý
                    </span>
                  )}
                  {item.isPartyMember && (
                    <span className="px-1.5 rounded text-xs bg-slate-100 text-slate-700 font-medium">
                      Đảng viên
                    </span>
                  )}
                </div>
              </div>
            ),
          },
          {
            id: "formType",
            header: "Biểu mẫu",
            width: "120px",
            cell: (item) => (
              <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                {item.formType === "MAU_02_NGUOI_LAO_DONG" ? "Mẫu 02 (NLĐ)" : "Mẫu 01 (VC)"}
              </span>
            ),
          },
          {
            id: "selfRating",
            header: "Tự xếp loại",
            width: "150px",
            cell: (item) => (
              <span className="text-xs font-medium text-slate-800">
                {formatRatingText(item.selfRating)}
              </span>
            ),
          },
          {
            id: "registeredTitles",
            header: "Danh hiệu đăng ký",
            cell: (item) => (
              <div className="flex flex-wrap gap-1">
                {item.registeredTitles?.map((t) => (
                  <Badge
                    key={t}
                    variant="outline"
                    className={
                      t.includes("CSTDCS") || t.includes("CSTĐCS")
                        ? "border-amber-200 text-amber-700 bg-amber-50"
                        : "border-slate-200 text-slate-700 bg-slate-50"
                    }
                  >
                    {t.includes("CSTDCS") || t.includes("CSTĐCS") ? "CSTĐCS" : "LĐTT"}
                  </Badge>
                ))}
              </div>
            ),
          },
          {
            id: "status",
            header: "Trạng thái",
            align: "center",
            width: "160px",
            cell: (item) => (
              <div>
                <div className="inline-block">{renderStatusBadge(item.status)}</div>
                {item.status === "RETURNED" && item.returnReason && (
                  <div className="text-xs text-red-600 mt-1 max-w-xs truncate" title={item.returnReason}>
                    Lý do: {item.returnReason}
                  </div>
                )}
              </div>
            ),
          },
          {
            id: "actions",
            header: "Thao tác",
            align: "right",
            width: "240px",
            cell: (item) => (
              <div className="flex items-center justify-end gap-1.5">
                {item.registeredTitles?.includes("TITLE_CSTDCS") && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs flex items-center gap-1.5"
                    onClick={() => handleExportCstdcsDocx(item)}
                    title="Tải Mẫu 06 Báo cáo CSTĐCS"
                  >
                    <Download className="h-4 w-4" />
                    Mẫu 06
                  </Button>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs flex items-center gap-1.5"
                  onClick={() => setViewingEval(item)}
                >
                  <Eye className="h-4 w-4" />
                  Xem
                </Button>

                {(item.status === "SUBMITTED" || item.status === "PARTY_REVIEWED") && (
                  <Button
                    variant="destructive"
                    size="sm"
                    className="h-8 text-xs flex items-center gap-1.5"
                    onClick={() => {
                      setReturningEval(item);
                      setReturnReason("");
                    }}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Trả về
                  </Button>
                )}
              </div>
            ),
          },
        ]}
        data={filteredEvals.slice(page * pageSize, (page + 1) * pageSize)}
        keyExtractor={(item) => item.id}
        isLoading={loading}
        loadingText="Đang tải danh sách hồ sơ đơn vị..."
        emptyTitle="Không có hồ sơ đánh giá nào trong đợt này"
        toolbar={
          <div className="p-4 space-y-3 bg-white border-b border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">Hồ sơ cán bộ</h3>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Tìm mã hoặc tên cán bộ..."
                  className="pl-9 h-9 text-xs"
                  value={searchKeyword}
                  onChange={(e) => {
                    setSearchKeyword(e.target.value);
                    setPage(0);
                  }}
                />
              </div>
            </div>

            {/* Quick Filter Tabs */}
            <Tabs
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(0);
              }}
            >
              <TabsList className="h-auto flex-wrap justify-start">
                {[
                  { id: "PENDING", label: `Chờ duyệt (${countPending})` },
                  { id: "RETURNED", label: `Bị trả về (${countReturned})` },
                  { id: "REVIEWED", label: `Khoa đã bình xét (${countReviewed})` },
                  { id: "DRAFT", label: `Bản nháp (${countDraft})` },
                  { id: "ALL", label: `Tất cả (${countTotal})` },
                ].map((tab) => (
                  <TabsTrigger key={tab.id} value={tab.id} className="text-xs">
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        }
        pagination={{
          page,
          pageSize,
          totalElements: filteredEvals.length,
          totalPages: Math.ceil(filteredEvals.length / pageSize),
          onPageChange: setPage,
          onPageSizeChange: (newPageSize) => {
            setPageSize(newPageSize);
            setPage(0);
          },
        }}
      />

      {/* DIALOG XEM CHI TIẾT HỒ SƠ */}
      {viewingEval && (
        <Dialog open={!!viewingEval} onOpenChange={(open) => !open && setViewingEval(null)}>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <span>
                  {viewingEval.fullName} ({viewingEval.personalId})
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
              <div className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50">
                <h4 className="font-semibold text-slate-900 text-sm border-b border-slate-200 pb-1">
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
                        <div className="mt-3 pt-2 border-t border-slate-200 bg-white p-2 rounded space-y-2">
                          <span className="font-semibold text-slate-900 block">
                            Dành cho viên chức quản lý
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
              <div className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50">
                <h4 className="font-semibold text-slate-900 text-sm border-b border-slate-200 pb-1">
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
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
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
                <div className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <h4 className="font-semibold text-slate-900 text-sm">
                      Báo cáo thành tích CSTĐCS (Mẫu 06)
                    </h4>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleExportCstdcsDocx(viewingEval)}
                      className="h-8 text-xs bg-white flex items-center gap-1.5"
                    >
                      <Download className="h-4 w-4" />
                      Tải Mẫu 06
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
                      <div className="space-y-2 text-xs bg-white p-3 rounded border border-slate-200 text-slate-800">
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

            <DialogFooter className="border-t border-slate-200 pt-3 flex justify-between items-center">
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
                    Trả về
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
              <DialogTitle className="flex items-center gap-2 text-slate-900">
                <RotateCcw className="h-5 w-5 text-red-600" />
                Trả về hồ sơ
              </DialogTitle>
              <DialogDescription>
                Cán bộ: <strong>{returningEval.fullName}</strong> ({returningEval.personalId})
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-sm">
              <Label htmlFor="returnReasonInput" className="font-semibold block">
                Lý do trả về <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="returnReasonInput"
                rows={4}
                placeholder="Nêu rõ lý do trả về (ví dụ: Thiếu nội dung tiêu chí 5, tự đánh giá chưa khớp với kết quả giảng dạy, cần bổ sung minh chứng...)"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
              />
              <p className="text-xs text-slate-500">
                Cán bộ sẽ nhận lý do này và được mở khóa chỉnh sửa hồ sơ.
              </p>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                disabled={processingReturn}
                onClick={() => setReturningEval(null)}
              >
                Hủy
              </Button>
              <Button
                variant="destructive"
                disabled={processingReturn || !returnReason.trim()}
                onClick={handleConfirmReturn}
                className="flex items-center gap-1.5"
              >
                <RotateCcw className="h-4 w-4" />
                {processingReturn ? "Đang xử lý..." : "Trả về"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

