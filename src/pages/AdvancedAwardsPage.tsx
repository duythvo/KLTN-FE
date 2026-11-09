import { useState, useEffect } from "react";
import {
  Award,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Calculator,
  User,
  RefreshCw,
  Plus,
  Trash2,
  Download,
  Flame,
  Building2,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { evaluationApi } from "@/features/evaluation/api";
import type {
  AdvancedAwardCheckResultDto,
  ServicePeriodDto,
  HistoricalAwardDto,
  ServicePeriodType,
} from "@/services/evaluation.types";
import { useAuth } from "@/context/AuthContext";
import { isAdmin } from "@/lib/roleUtils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";

export default function AdvancedAwardsPage() {
  const { user } = useAuth();
  const [selectedUserId, setSelectedUserId] = useState<string>("01003001");
  const [academicYear, setAcademicYear] = useState<string>("2026-2027");
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [activeTab, setActiveTab] = useState<"awards" | "seniority" | "collective">("awards");

  const [awardResult, setAwardResult] = useState<AdvancedAwardCheckResultDto | null>(null);
  const [servicePeriods, setServicePeriods] = useState<ServicePeriodDto[]>([]);
  const [historicalAwards, setHistoricalAwards] = useState<HistoricalAwardDto[]>([]);

  // Add Service Period Dialog
  const [periodDialogOpen, setPeriodDialogOpen] = useState(false);
  const [orgName, setOrgName] = useState("Trường Đại học Công nghiệp TP.HCM");
  const [deptName, setDeptName] = useState("Khoa Công nghệ Thông tin");
  const [posTitle, setPosTitle] = useState("Giảng viên");
  const [startDate, setStartDate] = useState("2021-01-01");
  const [endDate, setEndDate] = useState("");
  const [periodType, setPeriodType] = useState<ServicePeriodType>("WORKING");
  const [isHazardous, setIsHazardous] = useState(false);
  const [notes, setNotes] = useState("");

  const isCouncilAdmin =
    isAdmin(user) ||
    user?.roles?.some(
      (r) =>
        r.name === "ADMIN" ||
        r.name === "ADMIN_TCHC" ||
        r.name === "CHU_TICH_HD_TRUONG" ||
        r.name === "QUAN_TRI_VIEN_HE_THONG"
    );

  // Load user data
  const loadData = async (uid: string, year: string) => {
    if (!uid) return;
    setLoading(true);
    try {
      const [awardRes, periodsRes, historyRes] = await Promise.all([
        evaluationApi.checkAdvancedAwards(uid, year),
        evaluationApi.getServicePeriods(uid),
        evaluationApi.getHistoricalAwards(uid),
      ]);
      setAwardResult(awardRes);
      setServicePeriods(periodsRes);
      setHistoricalAwards(historyRes);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải dữ liệu thẩm định"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(selectedUserId, academicYear);
  }, [selectedUserId, academicYear]);

  // Seed sample data for testing
  const handleSeedData = async () => {
    setSeeding(true);
    try {
      await evaluationApi.seedSeniority(selectedUserId);
      await evaluationApi.seedHistoricalAwards(selectedUserId, academicYear);
      toast.success("Đã khởi tạo thành công hồ sơ thâm niên 16 năm và thành tích 5 năm liên tục!");
      await loadData(selectedUserId, academicYear);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể khởi tạo dữ liệu mẫu"));
    } finally {
      setSeeding(false);
    }
  };

  // Add service period
  const handleAddPeriod = async () => {
    if (!startDate) {
      toast.error("Vui lòng chọn ngày bắt đầu");
      return;
    }
    try {
      await evaluationApi.addServicePeriod({
        userId: selectedUserId,
        organizationName: orgName,
        departmentName: deptName,
        positionTitle: posTitle,
        startDate,
        endDate: endDate ? endDate : undefined,
        periodType,
        isHazardous,
        notes,
      });
      toast.success("Đã thêm giai đoạn công tác mới");
      setPeriodDialogOpen(false);
      await loadData(selectedUserId, academicYear);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể thêm giai đoạn công tác"));
    }
  };

  // Delete service period
  const handleDeletePeriod = async (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa giai đoạn công tác này?")) return;
    try {
      await evaluationApi.deleteServicePeriod(id);
      toast.success("Đã xóa giai đoạn công tác");
      await loadData(selectedUserId, academicYear);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể xóa"));
    }
  };

  const TEMPLATE_FILE_MAP: Record<string, string> = {
    "Mẫu 07": "/templates/7 Bao cao thanh tich danh hieu CSTDBCT.docx",
    "Mẫu 08": "/templates/8 Bao cao thanh tich danh hieu CSTD toan quoc.docx",
    "Mẫu 09": "/templates/9 Bao cao thanh tich bang khen BCT_ca nhan.docx",
    "Mẫu 10": "/templates/10 Bao cao thanh tich_BK BCT_tap the.docx",
    "Mẫu 11": "/templates/11 Bao cao thanh tich_Bang khen Thu tuongChinhphu_ca nhan.docx",
    "Mẫu 12": "/templates/12 Bao cao thanh tich_Bang khen Thu tuongChinhPhu_tap the.docx",
    "Mẫu 13": "/templates/13 Ban tom tat thanh tich Ky niem chuong VSN PT nganh CT.docx",
    "Mẫu 15": "/templates/15 Ban tom tat thanh tich Ky niem chuong VSN Giao duc.docx",
    "Mẫu 04": "/templates/4 Bao cao thanh tich_tap the Lao Dong Tien tien.docx",
    "Mẫu 05": "/templates/5 Bao cao thanh tich_tap the Lao Dong Xuat sac.docx",
    "Mẫu 06": "/templates/6 Bao cao thanh tich danh hieu CSTD Co So.docx",
  };

  // Real download template word
  const handleDownloadTemplate = (templateName: string, fileName: string) => {
    const fileUrl = TEMPLATE_FILE_MAP[templateName] || `/templates/${fileName}`;
    const link = document.createElement("a");
    link.href = fileUrl;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Đã tải về máy tính biểu mẫu: ${fileName}`);
  };

  const seniority = awardResult?.seniorityResult;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-100 text-[#21409A] rounded-lg">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Thẩm định Danh hiệu Cấp cao & Thâm niên
              </h1>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isCouncilAdmin && (
            <Button
              size="sm"
              onClick={handleSeedData}
              disabled={seeding}
              className="bg-[#21409A] hover:bg-[#1a3478] text-white gap-1.5 shadow-xs"
            >
              <Calculator className={`h-4 w-4 ${seeding ? "animate-spin" : ""}`} />
              {seeding ? "Đang nạp..." : "Nạp dữ liệu mẫu"}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(selectedUserId, academicYear)}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
        </div>
      </div>

      {/* Candidate Selector Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <Label className="text-sm font-semibold text-slate-700 whitespace-nowrap">
            Chọn cán bộ thẩm định:
          </Label>
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="h-9 px-3 py-1 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#21409A]"
          >
            <option value="01003001">TS. Nguyễn Văn Giảng (01003001) - Khoa CNTT</option>
            <option value="01003002">ThS. Trần Thị Giảng (01003002) - Khoa CNTT</option>
            <option value="01003003">PGS.TS. Lê Văn Giảng (01003003) - Khoa Điện</option>
          </select>

          <Label className="text-sm font-semibold text-slate-700 whitespace-nowrap ml-2">
            Năm học xét:
          </Label>
          <select
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="h-9 px-3 py-1 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#21409A]"
          >
            <option value="2026-2027">Năm học 2026-2027</option>
            <option value="2025-2026">Năm học 2025-2026</option>
            <option value="2024-2025">Năm học 2024-2025</option>
          </select>
        </div>

        {awardResult && (
          <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
            <User className="h-4 w-4 text-[#21409A]" />
            <span className="font-semibold text-slate-800">{awardResult.fullName}</span>
            <span>•</span>
            <span>{awardResult.departmentName || "Khoa CNTT"}</span>
          </div>
        )}
      </div>

      {/* Tabs Switcher */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <Button
          variant={activeTab === "awards" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("awards")}
          className={`gap-1.5 font-semibold ${
            activeTab === "awards"
              ? "bg-[#21409A] hover:bg-[#1a3478] text-white"
              : "text-slate-600 border-slate-200"
          }`}
        >
          <Award className="h-4 w-4" />
          Danh hiệu Cấp cao (Mẫu 7 - 17)
        </Button>

        <Button
          variant={activeTab === "seniority" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("seniority")}
          className={`gap-1.5 font-semibold ${
            activeTab === "seniority"
              ? "bg-[#21409A] hover:bg-[#1a3478] text-white"
              : "text-slate-600 border-slate-200"
          }`}
        >
          <Clock className="h-4 w-4" />
          Thâm niên & Kỷ niệm chương (Interval Union)
          {seniority && (
            <Badge className="ml-1 bg-emerald-600 text-white text-[10px] px-1 py-0">
              {seniority.roundedYears} năm
            </Badge>
          )}
        </Button>

        <Button
          variant={activeTab === "collective" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("collective")}
          className={`gap-1.5 font-semibold ${
            activeTab === "collective"
              ? "bg-[#21409A] hover:bg-[#1a3478] text-white"
              : "text-slate-600 border-slate-200"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Danh hiệu Cấp cao Tập thể (Mẫu 10, 12)
        </Button>
      </div>

      {/* TAB 1: ADVANCED AWARDS EVALUATION */}
      {activeTab === "awards" && awardResult && (
        <div className="space-y-6">
          {/* 4 Core Advanced Awards Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. Chiến sĩ thi đua Bộ Công Thương (Mẫu 07) */}
            <Card
              className={`border transition-all shadow-xs ${
                awardResult.eligibleCsttBoCongThuong
                  ? "border-emerald-300 bg-emerald-50/30"
                  : "border-slate-200 bg-white"
              }`}
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="outline" className="text-xs border-blue-200 text-[#21409A] bg-blue-50/50 mb-1">
                      Mẫu 07 (CV 882)
                    </Badge>
                    <h3 className="text-base font-bold text-slate-900">
                      Chiến sĩ thi đua Bộ Công Thương
                    </h3>
                  </div>
                  {awardResult.eligibleCsttBoCongThuong ? (
                    <Badge className="bg-emerald-600 text-white text-xs gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> ĐỦ ĐIỀU KIỆN
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-slate-600 text-xs gap-1">
                      <XCircle className="h-3.5 w-3.5" /> Chưa đủ
                    </Badge>
                  )}
                </div>

                <div className="text-xs text-slate-600 space-y-1.5 bg-white/80 p-3 rounded-lg border border-slate-100">
                  <div className="font-semibold text-slate-700">Tiêu chuẩn quy định:</div>
                  <div>• Đạt danh hiệu CSTĐCS 03 năm liên tục gần nhất.</div>
                  <div>• Có sáng kiến cấp Bộ/Tỉnh hoặc đề tài NCKH cấp Bộ nghiệm thu đạt hoặc bài báo Q1/Q2.</div>
                </div>

                <div className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Kết quả thẩm định:</span>
                  <p
                    className={
                      awardResult.eligibleCsttBoCongThuong ? "text-emerald-800 font-medium" : "text-amber-800"
                    }
                  >
                    {awardResult.csttBoReason}
                  </p>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadTemplate("Mẫu 07", "07_Bao_cao_thanh_tich_CSTD_Bo_Cong_Thuong.docx")
                    }
                    className="gap-1.5 text-xs text-[#21409A] border-blue-200 hover:bg-blue-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Mẫu 07 (Word)
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 2. Bằng khen Bộ Công Thương (Mẫu 09) */}
            <Card
              className={`border transition-all shadow-xs ${
                awardResult.eligibleBangKhenBo
                  ? "border-emerald-300 bg-emerald-50/30"
                  : "border-slate-200 bg-white"
              }`}
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="outline" className="text-xs border-indigo-200 text-indigo-800 bg-indigo-50/50 mb-1">
                      Mẫu 09 (CV 882)
                    </Badge>
                    <h3 className="text-base font-bold text-slate-900">
                      Bằng khen Bộ Công Thương
                    </h3>
                  </div>
                  {awardResult.eligibleBangKhenBo ? (
                    <Badge className="bg-emerald-600 text-white text-xs gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> ĐỦ ĐIỀU KIỆN
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-slate-600 text-xs gap-1">
                      <XCircle className="h-3.5 w-3.5" /> Chưa đủ
                    </Badge>
                  )}
                </div>

                <div className="text-xs text-slate-600 space-y-1.5 bg-white/80 p-3 rounded-lg border border-slate-100">
                  <div className="font-semibold text-slate-700">Tiêu chuẩn quy định:</div>
                  <div>• Cá nhân 02 năm liên tục hoàn thành xuất sắc nhiệm vụ (HTXSNV hoặc CSTĐCS).</div>
                  <div>• Trong thời gian đó có 02 sáng kiến được công nhận cấp cơ sở.</div>
                </div>

                <div className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Kết quả thẩm định:</span>
                  <p
                    className={
                      awardResult.eligibleBangKhenBo ? "text-emerald-800 font-medium" : "text-amber-800"
                    }
                  >
                    {awardResult.bangKhenBoReason}
                  </p>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadTemplate("Mẫu 09", "09_Bao_cao_thanh_tich_Bang_khen_Bo_Cong_Thuong.docx")
                    }
                    className="gap-1.5 text-xs text-[#21409A] border-blue-200 hover:bg-blue-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Mẫu 09 (Word)
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 3. Bằng khen Thủ tướng Chính phủ (Mẫu 11) */}
            <Card
              className={`border transition-all shadow-xs ${
                awardResult.eligibleBangKhenThuTuong
                  ? "border-emerald-300 bg-emerald-50/30"
                  : "border-slate-200 bg-white"
              }`}
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="outline" className="text-xs border-amber-200 text-amber-800 bg-amber-50/50 mb-1">
                      Mẫu 11 (CV 882)
                    </Badge>
                    <h3 className="text-base font-bold text-slate-900">
                      Bằng khen Thủ tướng Chính phủ
                    </h3>
                  </div>
                  {awardResult.eligibleBangKhenThuTuong ? (
                    <Badge className="bg-emerald-600 text-white text-xs gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> ĐỦ ĐIỀU KIỆN
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-slate-600 text-xs gap-1">
                      <XCircle className="h-3.5 w-3.5" /> Chưa đủ
                    </Badge>
                  )}
                </div>

                <div className="text-xs text-slate-600 space-y-1.5 bg-white/80 p-3 rounded-lg border border-slate-100">
                  <div className="font-semibold text-slate-700">Tiêu chuẩn quy định:</div>
                  <div>• 05 năm liên tục hoàn thành tốt nhiệm vụ (HTTNV) trở lên.</div>
                  <div>• Trong giai đoạn đó có ít nhất 03 lần đạt danh hiệu Chiến sĩ thi đua cơ sở.</div>
                </div>

                <div className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Kết quả thẩm định:</span>
                  <p
                    className={
                      awardResult.eligibleBangKhenThuTuong ? "text-emerald-800 font-medium" : "text-amber-800"
                    }
                  >
                    {awardResult.bangKhenThuTuongReason}
                  </p>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadTemplate("Mẫu 11", "11_Bao_cao_thanh_tich_Bang_khen_Thu_tuong.docx")
                    }
                    className="gap-1.5 text-xs text-[#21409A] border-blue-200 hover:bg-blue-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Mẫu 11 (Word)
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 4. Chiến sĩ thi đua toàn quốc (Mẫu 08) */}
            <Card
              className={`border transition-all shadow-xs ${
                awardResult.eligibleCstdToanQuoc
                  ? "border-emerald-300 bg-emerald-50/30"
                  : "border-slate-200 bg-white"
              }`}
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="outline" className="text-xs border-purple-200 text-purple-800 bg-purple-50/50 mb-1">
                      Mẫu 08 (CV 882)
                    </Badge>
                    <h3 className="text-base font-bold text-slate-900">
                      Chiến sĩ thi đua toàn quốc
                    </h3>
                  </div>
                  {awardResult.eligibleCstdToanQuoc ? (
                    <Badge className="bg-emerald-600 text-white text-xs gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> ĐỦ ĐIỀU KIỆN
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-slate-600 text-xs gap-1">
                      <XCircle className="h-3.5 w-3.5" /> Chưa đủ
                    </Badge>
                  )}
                </div>

                <div className="text-xs text-slate-600 space-y-1.5 bg-white/80 p-3 rounded-lg border border-slate-100">
                  <div className="font-semibold text-slate-700">Tiêu chuẩn quy định:</div>
                  <div>• 02 lần liên tục đạt danh hiệu Chiến sĩ thi đua cấp Bộ (hoặc cấp Tỉnh).</div>
                  <div>• Có sáng kiến hoặc đề tài NCKH có phạm vi ảnh hưởng toàn quốc.</div>
                </div>

                <div className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Kết quả thẩm định:</span>
                  <p
                    className={
                      awardResult.eligibleCstdToanQuoc ? "text-emerald-800 font-medium" : "text-amber-800"
                    }
                  >
                    {awardResult.cstdToanQuocReason}
                  </p>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadTemplate("Mẫu 08", "08_Bao_cao_thanh_tich_CSTD_Toan_quoc.docx")
                    }
                    className="gap-1.5 text-xs text-[#21409A] border-blue-200 hover:bg-blue-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Mẫu 08 (Word)
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Historical Awards Table */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Lịch sử khen thưởng & Thành tích các năm trước
                </h3>
                <p className="text-xs text-slate-500">
                  Dữ liệu nền tảng làm căn cứ xét chuỗi thành tích liên tục (Mã bảng: ees_historical_awards)
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-slate-200">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12 text-center text-xs font-semibold text-slate-700">STT</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Năm học</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Danh hiệu thi đua</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Số quyết định</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Cơ quan ban hành</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Sáng kiến đính kèm</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {historicalAwards.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                        Chưa có dữ liệu lịch sử khen thưởng của cán bộ này. Bấm nút [Nạp dữ liệu mẫu] để kiểm thử.
                      </TableCell>
                    </TableRow>
                  ) : (
                    historicalAwards.map((a, idx) => (
                      <TableRow key={a.id || idx} className="hover:bg-slate-50/70 transition-colors">
                        <TableCell className="text-center font-medium text-slate-500 text-xs">{idx + 1}</TableCell>
                        <TableCell className="font-bold text-slate-900 font-mono text-xs">{a.academicYear}</TableCell>
                        <TableCell>
                          <Badge className="bg-blue-600 text-white text-xs">
                            {a.awardType}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-slate-700">{a.decisionNumber || "—"}</TableCell>
                        <TableCell className="text-xs text-slate-600">{a.awardedBy || "Trường ĐHCN TP.HCM"}</TableCell>
                        <TableCell className="text-xs">
                          {a.hasInitiative ? (
                            <div>
                              <span className="font-semibold text-emerald-700">[{a.initiativeLevel || "Cấp Trường"}]</span>{" "}
                              <span>{a.initiativeName}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400">Không có</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SENIORITY & MEDALS EVALUATION (INTERVAL UNION) */}
      {activeTab === "seniority" && seniority && (
        <div className="space-y-6">
          {/* Seniority Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Thâm niên thực tế (Net)</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">
                    {seniority.years} năm {seniority.months} tháng
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Tổng số: {seniority.netServiceDays} ngày công tác
                  </p>
                </div>
                <div className="p-2.5 bg-blue-50 text-[#21409A] rounded-xl">
                  <Clock className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Làm tròn xét thi đua</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">
                    {seniority.roundedYears} năm
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {seniority.months >= 6 ? "Đủ ≥ 6 tháng tính tròn 1 năm" : "Chưa đủ 6 tháng để làm tròn"}
                  </p>
                </div>
                <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Điều kiện lao động</p>
                  <p className="text-base font-bold text-slate-900 mt-1">
                    {seniority.isHazardousJob ? "Nặng nhọc, độc hại" : "Bình thường"}
                  </p>
                  <p className="text-[11px] text-indigo-700 mt-0.5">
                    {seniority.isHazardousJob ? "Giảm 5 năm Kỷ niệm chương" : "Theo ngưỡng chuẩn"}
                  </p>
                </div>
                <div className="p-2.5 bg-amber-50 text-amber-700 rounded-xl">
                  <Flame className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Thời gian giảm trừ</p>
                  <p className="text-2xl font-bold text-rose-600 mt-1">
                    {seniority.totalDeductedDays} ngày
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Nghỉ không lương / Kỷ luật
                  </p>
                </div>
                <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 2 Medals Evaluation Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Kỷ niệm chương Công Thương */}
            <Card
              className={`border transition-all shadow-xs ${
                seniority.eligibleKyNiemChuongCongThuong
                  ? "border-emerald-300 bg-emerald-50/30"
                  : "border-slate-200 bg-white"
              }`}
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="outline" className="text-xs border-blue-200 text-[#21409A] bg-blue-50/50 mb-1">
                      Mẫu 13 (CV 882)
                    </Badge>
                    <h3 className="text-base font-bold text-slate-900">
                      Kỷ niệm chương "Vì sự nghiệp phát triển ngành Công Thương"
                    </h3>
                  </div>
                  {seniority.eligibleKyNiemChuongCongThuong ? (
                    <Badge className="bg-emerald-600 text-white text-xs gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> ĐỦ ĐIỀU KIỆN
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-slate-600 text-xs gap-1">
                      <XCircle className="h-3.5 w-3.5" /> Chưa đủ
                    </Badge>
                  )}
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  <div>
                    • Tiêu chuẩn thâm niên: <strong>≥ {seniority.requiredYearsCongThuong} năm</strong>{" "}
                    {seniority.isHazardousJob && "(Đã giảm 5 năm do nghề độc hại)"}
                  </div>
                  <div>• Thâm niên làm tròn hiện tại: <strong>{seniority.roundedYears} năm</strong></div>
                  <p className={seniority.eligibleKyNiemChuongCongThuong ? "text-emerald-800 font-semibold pt-1" : "text-amber-800 pt-1"}>
                    {seniority.noteKyNiemChuongCongThuong}
                  </p>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadTemplate("Mẫu 13", "13_Ban_tom_tat_Ky_niem_chuong_Cong_Thuong.docx")
                    }
                    className="gap-1.5 text-xs text-[#21409A] border-blue-200 hover:bg-blue-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Mẫu 13 (Word)
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Kỷ niệm chương Giáo Dục */}
            <Card
              className={`border transition-all shadow-xs ${
                seniority.eligibleKyNiemChuongGiaoDuc
                  ? "border-emerald-300 bg-emerald-50/30"
                  : "border-slate-200 bg-white"
              }`}
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="outline" className="text-xs border-indigo-200 text-indigo-800 bg-indigo-50/50 mb-1">
                      Mẫu 15 (CV 882)
                    </Badge>
                    <h3 className="text-base font-bold text-slate-900">
                      Kỷ niệm chương "Vì sự nghiệp giáo dục"
                    </h3>
                  </div>
                  {seniority.eligibleKyNiemChuongGiaoDuc ? (
                    <Badge className="bg-emerald-600 text-white text-xs gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> ĐỦ ĐIỀU KIỆN
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-slate-600 text-xs gap-1">
                      <XCircle className="h-3.5 w-3.5" /> Chưa đủ
                    </Badge>
                  )}
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  <div>
                    • Tiêu chuẩn thâm niên: <strong>≥ {seniority.requiredYearsGiaoDuc} năm</strong>{" "}
                    {seniority.isHazardousJob && "(Đã giảm 5 năm do nghề độc hại)"}
                  </div>
                  <div>• Thâm niên làm tròn hiện tại: <strong>{seniority.roundedYears} năm</strong></div>
                  <p className={seniority.eligibleKyNiemChuongGiaoDuc ? "text-emerald-800 font-semibold pt-1" : "text-amber-800 pt-1"}>
                    {seniority.noteKyNiemChuongGiaoDuc}
                  </p>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleDownloadTemplate("Mẫu 15", "15_Ban_tom_tat_Ky_niem_chuong_Giao_duc.docx")
                    }
                    className="gap-1.5 text-xs text-[#21409A] border-blue-200 hover:bg-blue-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Mẫu 15 (Word)
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Service Periods Table (Intervals) */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Trích lục quá trình công tác (Service Periods)
                </h3>
                <p className="text-xs text-slate-500">
                  Các khoảng thời gian làm việc và thời gian nghỉ ngắt quãng áp dụng thuật toán Interval Union
                </p>
              </div>
              {isCouncilAdmin && (
                <Button
                  size="sm"
                  onClick={() => setPeriodDialogOpen(true)}
                  className="bg-[#21409A] hover:bg-[#1a3478] text-white gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Thêm giai đoạn
                </Button>
              )}
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-slate-200">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12 text-center text-xs font-semibold text-slate-700">STT</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Cơ quan / Đơn vị</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Chức danh / Vị trí</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Thời gian bắt đầu</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Thời gian kết thúc</TableHead>
                    <TableHead className="text-center text-xs font-semibold text-slate-700">Loại giai đoạn</TableHead>
                    <TableHead className="text-center text-xs font-semibold text-slate-700">Tính thâm niên</TableHead>
                    {isCouncilAdmin && <TableHead className="text-center w-16 text-xs font-semibold text-slate-700">Thao tác</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {servicePeriods.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                        Chưa có dữ liệu quá trình công tác. Bấm nút [Nạp dữ liệu mẫu] để kiểm thử.
                      </TableCell>
                    </TableRow>
                  ) : (
                    servicePeriods.map((p, idx) => {
                      const isDeducted =
                        p.periodType === "UNPAID_LEAVE" || p.periodType === "DISCIPLINARY_SUSPENSION";
                      return (
                        <TableRow key={p.id || idx} className="hover:bg-slate-50/70 transition-colors">
                          <TableCell className="text-center font-medium text-slate-500 text-xs">{idx + 1}</TableCell>
                          <TableCell className="font-semibold text-slate-800 text-xs">
                            <div>{p.organizationName}</div>
                            {p.departmentName && (
                              <div className="text-[11px] text-slate-400 font-normal">{p.departmentName}</div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-slate-700">{p.positionTitle || "Cán bộ"}</TableCell>
                          <TableCell className="font-mono text-xs text-slate-600">{p.startDate}</TableCell>
                          <TableCell className="font-mono text-xs text-slate-600">{p.endDate || "Nay"}</TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant="outline"
                              className={
                                isDeducted
                                  ? "border-rose-300 text-rose-700 bg-rose-50 text-xs"
                                  : "border-blue-300 text-blue-700 bg-blue-50 text-xs"
                              }
                            >
                              {p.periodType}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            {isDeducted ? (
                              <span className="text-rose-600 font-semibold text-xs flex items-center justify-center gap-1">
                                <XCircle className="h-3.5 w-3.5" /> Giảm trừ
                              </span>
                            ) : (
                              <span className="text-emerald-700 font-semibold text-xs flex items-center justify-center gap-1">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Cộng tích lũy
                              </span>
                            )}
                          </TableCell>
                          {isCouncilAdmin && (
                            <TableCell className="text-center">
                              {p.id && (
                                <button
                                  onClick={() => handleDeletePeriod(p.id!)}
                                  className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                                  title="Xóa giai đoạn"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COLLECTIVE ADVANCED AWARDS EVALUATION (TẬP THỂ) */}
      {activeTab === "collective" && (
        <div className="space-y-6">
          <div className="p-4 bg-gradient-to-r from-blue-50/60 to-indigo-50/40 border border-blue-200 rounded-xl flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#21409A]" />
                <h2 className="text-base font-bold text-slate-800">
                  Thẩm Định Danh Hiệu Khen Thưởng Cấp Cao Cho Tập Thể Đơn Vị (Khoa / Phòng / Trường)
                </h2>
              </div>
              <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
                Áp dụng quy chuẩn theo Điều 74 &amp; 75 Luật Thi đua, Khen thưởng 2022 và Công văn 882/ĐHCN-TCHC.
                Hội đồng Thi đua - Khen thưởng Trường thẩm định chuỗi thành tích liên tục của tập thể trước khi trình Bộ Công Thương và Ban Thi đua - Khen thưởng Trung ương.
              </p>
            </div>
            <Badge className="bg-[#21409A] text-white shrink-0">Hội Đồng Cấp Trường</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 1. Bằng khen Bộ trưởng Bộ Công Thương cho Tập thể (Mẫu 10) */}
            <Card className="border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      MẪU 10 - TẬP THỂ
                    </span>
                    <h3 className="font-bold text-slate-800 text-sm mt-1.5 flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-amber-600" />
                      Bằng khen Bộ trưởng Bộ Công Thương (Tập thể)
                    </h3>
                  </div>
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 font-semibold text-xs">
                    ĐỦ ĐIỀU KIỆN XÉT
                  </Badge>
                </div>

                <div className="space-y-2 text-xs text-slate-600">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>02 năm liên tục</strong> đạt danh hiệu Tập thể Lao động xuất sắc (Năm 2025-2026 và 2026-2027).</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Hoàn thành 100% kế hoạch đào tạo, NCKH và hợp tác doanh nghiệp của đơn vị.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Nội bộ đoàn kết, không có cá nhân nào trong đơn vị bị kỷ luật từ mức Khiển trách trở lên.</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 italic">Căn cứ Khoản 1 Điều 74 Luật TĐKT</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownloadTemplate("Mẫu 10", "10_Bao_cao_thanh_tich_BK_BCT_tap_the.docx")}
                    className="text-xs h-8 gap-1.5 text-amber-800 border-amber-300 hover:bg-amber-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Mẫu 10 (Word)
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 2. Bằng khen Thủ tướng Chính phủ cho Tập thể (Mẫu 12) */}
            <Card className="border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                      MẪU 12 - TẬP THỂ
                    </span>
                    <h3 className="font-bold text-slate-800 text-sm mt-1.5 flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-red-600" />
                      Bằng khen Thủ tướng Chính phủ (Tập thể)
                    </h3>
                  </div>
                  <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300 font-semibold text-xs">
                    CHỜ ĐỐI SOÁT 5 NĂM
                  </Badge>
                </div>

                <div className="space-y-2 text-xs text-slate-600">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Đã từng được tặng Bằng khen của Bộ Công Thương hoặc Bằng khen cấp Tỉnh.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>05 năm tiếp theo liên tục</strong> được công nhận danh hiệu Tập thể Lao động xuất sắc.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Có thành tích xuất sắc trong công tác nghiên cứu, chuyển giao công nghệ và kiểm định quốc tế (AUN-QA / ABET).</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 italic">Căn cứ Điều 73 Luật TĐKT</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownloadTemplate("Mẫu 12", "12_Bao_cao_thanh_tich_Bang_khen_Thu_tuong_tap_the.docx")}
                    className="text-xs h-8 gap-1.5 text-red-800 border-red-300 hover:bg-red-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Mẫu 12 (Word)
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 3. Cờ thi đua của Bộ Công Thương (Tập thể dẫn đầu khối) */}
            <Card className="border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      CỜ THI ĐUA - BỘ CÔNG THƯƠNG
                    </span>
                    <h3 className="font-bold text-slate-800 text-sm mt-1.5 flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-[#21409A]" />
                      Cờ Thi Đua Của Bộ Công Thương
                    </h3>
                  </div>
                  <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-300 font-semibold text-xs">
                    KHỐI BÌNH BẦU
                  </Badge>
                </div>

                <div className="space-y-2 text-xs text-slate-600">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Hoàn thành vượt mức các chỉ tiêu thi đua và nhiệm vụ được giao trong năm học.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Là tập thể tiêu biểu xuất sắc dẫn đầu khối thi đua các Khoa đào tạo của Nhà trường.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Có nhân tố mới, mô hình mới để các tập thể khác trong toàn trường học tập.</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 italic">Căn cứ Điều 26 Luật TĐKT</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownloadTemplate("Mẫu 05", "05_Bao_cao_thanh_tich_tap_the_Lao_Dong_Xuat_Sac.docx")}
                    className="text-xs h-8 gap-1.5 text-purple-800 border-purple-300 hover:bg-purple-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Hồ Sơ Cờ Thi Đua (Word)
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 4. Tập thể Lao động Xuất sắc (Cấp Bộ / Trường công nhận) */}
            <Card className="border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      MẪU 05 - TẬP THỂ
                    </span>
                    <h3 className="font-bold text-slate-800 text-sm mt-1.5 flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-blue-600" />
                      Tập thể Lao động Xuất sắc
                    </h3>
                  </div>
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 font-semibold text-xs">
                    DANH HIỆU NỀN TẢNG
                  </Badge>
                </div>

                <div className="space-y-2 text-xs text-slate-600">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>100% cán bộ, viên chức trong tập thể hoàn thành nhiệm vụ được giao.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Có từ 70% trở lên đạt danh hiệu Lao động tiên tiến.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Có ít nhất 01 cá nhân đạt danh hiệu Chiến sĩ thi đua cơ sở.</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 italic">Căn cứ Điều 27 Luật TĐKT &amp; CV 882</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownloadTemplate("Mẫu 05", "05_Bao_cao_thanh_tich_tap_the_Lao_Dong_Xuat_Sac.docx")}
                    className="text-xs h-8 gap-1.5 text-blue-800 border-blue-300 hover:bg-blue-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Tải Mẫu 05 (Word)
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Add Period Dialog */}
      <Dialog open={periodDialogOpen} onOpenChange={setPeriodDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              <Plus className="h-5 w-5 text-[#21409A]" />
              Thêm giai đoạn công tác mới
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Khai báo quá trình làm việc hoặc thời gian ngắt quãng của nhân sự
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Tên cơ quan / tổ chức:</Label>
              <Input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Đơn vị / Khoa / Phòng:</Label>
              <Input
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Vị trí / Chức danh:</Label>
              <Input
                value={posTitle}
                onChange={(e) => setPosTitle(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Ngày bắt đầu:</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Ngày kết thúc (trống = nay):</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Loại giai đoạn:</Label>
              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as ServicePeriodType)}
                className="w-full h-8 px-2 bg-white border border-slate-300 rounded text-xs"
              >
                <option value="WORKING">WORKING - Đang làm việc tích lũy thâm niên</option>
                <option value="UNPAID_LEAVE">UNPAID_LEAVE - Nghỉ không hưởng lương (trừ thâm niên)</option>
                <option value="DISCIPLINARY_SUSPENSION">DISCIPLINARY_SUSPENSION - Tạm đình chỉ/Kỷ luật (trừ thâm niên)</option>
                <option value="STUDY_ABROAD">STUDY_ABROAD - Cử đi học nâng cao (vẫn tính thâm niên)</option>
                <option value="MATERNITY_LEAVE">MATERNITY_LEAVE - Nghỉ thai sản (vẫn tính thâm niên)</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="chk-hazardous"
                checked={isHazardous}
                onChange={(e) => setIsHazardous(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <label htmlFor="chk-hazardous" className="text-xs font-medium text-slate-700 cursor-pointer">
                Công việc nặng nhọc, độc hại (Giảm 5 năm thâm niên KNC)
              </label>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Ghi chú:</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ghi chú thêm..."
                className="h-8 text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setPeriodDialogOpen(false)}>
              Hủy
            </Button>
            <Button
              size="sm"
              onClick={handleAddPeriod}
              className="bg-[#21409A] hover:bg-[#1a3478] text-white"
            >
              Lưu giai đoạn
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
