import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FileText,
  User,
  Users,
  Building2,
  Calendar,
  Layers,
  Award,
  Download,
  Eye,
  Plus,
  Trash2,
  Clock,
  Send,
  Save,
  FileCheck,
  FileSpreadsheet,
  MessageSquare,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { useCreateInnovation, useUpdateInnovation } from "../hooks/useInnovationMutations";
import { useInnovationOperationWindow } from "@/features/innovationRounds/hooks/useInnovationOperationWindow";
import { innovationApi } from "../api";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import type { InnovationCoInnovationRequest, InnovationCreateRequest } from "@/services/innovation.types";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";

const DEFAULT_DEPARTMENTS = [
  "Khoa Công nghệ thông tin",
  "Khoa Điện - Điện tử",
  "Khoa Cơ khí",
  "Khoa Quản trị kinh doanh",
  "Khoa Tài chính - Ngân hàng",
  "Khoa Ngoại ngữ",
  "Khoa Công nghệ Hóa học",
  "Viện Khoa học Công nghệ & Môi trường",
];

const ACADEMIC_YEARS = ["2026 – 2027", "2025 – 2026", "2024 – 2025"];

interface InnovationWorkspaceProps {
  innovationId?: string;
  isCreateMode?: boolean;
}

export function InnovationWorkspace({ innovationId: propId, isCreateMode = false }: InnovationWorkspaceProps) {
  const navigate = useNavigate();
  const { id: routeId } = useParams<{ id: string }>();
  const id = propId || routeId;
  const { user } = useAuth();
  const { departments: deptList = [] } = useAllDepartments();
  const departmentNames = deptList.length > 0 ? deptList.map((d) => d.departmentName) : DEFAULT_DEPARTMENTS;

  const isNew = isCreateMode || !id;

  // ── 6 Khung Information States ──
  const [innovationName, setInnovationName] = useState("");
  const [isScore, setIsScore] = useState(true);
  const [department, setDepartment] = useState(
    user?.departmentName || "Khoa Công nghệ thông tin"
  );
  const [academicYear, setAcademicYear] = useState("2026 – 2027");
  const [selectedRoundId, setSelectedRoundId] = useState("");
  const { data: operationWindow, refetch: refreshOperationWindow } = useInnovationOperationWindow(selectedRoundId);

  // ── Bottom 4 Tabs States ──
  const [activeTab, setActiveTab] = useState("overview");

  // Tab 1: Co-innovators
  const [coInnovators, setCoInnovators] = useState<InnovationCoInnovationRequest[]>([]);
  const [newCoName, setNewCoName] = useState("");
  const [newCoEmail, setNewCoEmail] = useState("");
  const [newCoDept, setNewCoDept] = useState("Khoa Công nghệ thông tin");
  const [showAddCoModal, setShowAddCoModal] = useState(false);

  // Tab 2: 2 Form Templates (Vertical Stacked Flow)
  const [selectedFormKey, setSelectedFormKey] = useState<"FORM_1" | "FORM_2">("FORM_1");

  // Form 1: Báo cáo mô tả sáng kiến
  const [form1Data, setForm1Data] = useState({
    linhVuc: "Công nghệ thông tin & Đổi mới giảng dạy",
    mucDich: "Nâng cao chất lượng thực hành kỹ thuật phần mềm thông qua ứng dụng trí tuệ nhân tạo và tự động hóa đánh giá code của sinh viên.",
    tinhTrangTruoc: "Trước khi có sáng kiến, việc chấm bài thực hành lập trình được thực hiện thủ công, tốn nhiều thời gian và thiếu phản hồi tức thì cho người học.",
    banChatGiaiPhap: "Xây dựng hệ thống tự động kiểm thử và hỗ trợ gợi ý sửa lỗi thuật toán tích hợp AI, cung cấp phản hồi chi tiết về độ phức tạp và phong cách lập trình.",
    khaNangApDung: "Đã thử nghiệm cho 4 lớp học phần Công nghệ phần mềm tại Khoa CNTT với 240 sinh viên tham gia, đạt tỷ lệ hài lòng trên 92%.",
    hieuQuaKinhTeXaHoi: "Tiết kiệm 65% thời gian chấm bài của giảng viên, tăng 40% số lượng bài tập sinh viên hoàn thành đúng hạn, thúc đẩy tinh thần tự học.",
  });

  // Form 2: Đề nghị xét công nhận sáng kiến
  const [form2Data, setForm2Data] = useState({
    donViYeuCau: "Khoa Công nghệ thông tin – Trường Đại học Công nghiệp TP.HCM",
    chuDauTu: "Trường Đại học Công nghiệp TP. Hồ Chí Minh",
    thoiGianApDung: "Tháng 09/2026 đến tháng 02/2027",
    camKetQuyenTacGia: "Tác giả cam đoan sáng kiến này là kết quả nghiên cứu và cải tiến độc lập, không sao chép hoặc vi phạm quyền sở hữu trí tuệ của bất kỳ tổ chức, cá nhân nào.",
    deXuatKhenThuong: "Đề nghị Hội đồng sáng kiến cấp Trường xét công nhận đạt danh hiệu Sáng kiến cấp Cơ sở năm học 2026 – 2027.",
  });

  // Tab 3: Generated Documents
  const [generatedDocs] = useState([
    {
      id: "doc-1",
      name: "Báo cáo mô tả sáng kiến (Mẫu số 01).docx",
      pdfName: "Báo cáo mô tả sáng kiến.pdf",
      type: "Word (.docx)",
      updatedAt: new Date().toISOString(),
      size: "245 KB",
    },
    {
      id: "doc-2",
      name: "Đơn đề nghị xét công nhận sáng kiến (Mẫu số 02).docx",
      pdfName: "Đơn đề nghị xét công nhận sáng kiến.pdf",
      type: "Word (.docx)",
      updatedAt: new Date().toISOString(),
      size: "180 KB",
    },
  ]);

  // Tab 4: Reviews & Evaluations
  const [reviews] = useState([
    {
      id: "rev-1",
      reviewerName: "PGS. TS. Trần Văn Hưng",
      reviewerRole: "Chủ tịch Hội đồng Khoa",
      score: 88,
      decision: "THONG_QUA",
      comment: "Giải pháp có tính thời sự và ứng dụng tốt trong thực tiễn giảng dạy. Báo cáo rõ ràng, có số liệu đối chứng thuyết phục.",
      violation: null,
      evaluatedAt: new Date().toISOString(),
    },
    {
      id: "rev-2",
      reviewerName: "TS. Lê Hoàng Mai",
      reviewerRole: "Thư ký Hội đồng Khoa",
      score: 85,
      decision: "THONG_QUA",
      comment: "Đạt chuẩn quy định sáng kiến cấp Khoa. Đề xuất nhân rộng áp dụng cho các bộ môn khác trong khoa.",
      violation: null,
      evaluatedAt: new Date().toISOString(),
    },
  ]);

  // Preview dialog state
  const [previewDocState, setPreviewDocState] = useState<{
    open: boolean;
    fileName: string;
  }>({ open: false, fileName: "" });

  // Fetch rounds
  const { rounds = [] } = useInnovationRounds({ page: 0, size: 20 });

  useEffect(() => {
    if (rounds.length > 0 && !selectedRoundId) {
      setSelectedRoundId(rounds[0].id);
    }
  }, [rounds, selectedRoundId]);

  // If in edit mode, fetch existing innovation
  const { data: existingInnovationRes } = useQuery({
    queryKey: ["innovation-workspace", id],
    queryFn: () => innovationApi.getById(id!),
    enabled: !isNew && !!id,
  });

  const existingInnovation = existingInnovationRes?.data?.result;

  useEffect(() => {
    if (existingInnovation) {
      setInnovationName(existingInnovation.innovationName || "");
      setIsScore(existingInnovation.isScore ?? true);
      if (existingInnovation.innovationRoundResponse?.id) {
        setSelectedRoundId(existingInnovation.innovationRoundResponse.id);
      }
      if (existingInnovation.innovationRoundResponse?.acedamicYear) {
        setAcademicYear(existingInnovation.innovationRoundResponse.acedamicYear);
      }
    }
  }, [existingInnovation]);

  // Mutations
  const { mutate: createInnovation, isPending: isCreating } = useCreateInnovation();
  const { mutate: updateInnovation, isPending: isSubmitting } = useUpdateInnovation(id || "");

  // Add co-innovator
  const handleAddCoInnovator = () => {
    if (!newCoName.trim()) {
      toast.error("Vui lòng nhập họ tên đồng tác giả");
      return;
    }
    setCoInnovators((prev) => [
      ...prev,
      {
        coInnovatorFullName: newCoName.trim(),
        contactInfo: newCoEmail.trim(),
        coInnovatorDepartmentName: newCoDept,
      },
    ]);
    setNewCoName("");
    setNewCoEmail("");
    setShowAddCoModal(false);
    toast.success("Đã thêm đồng tác giả thành công");
  };

  const handleRemoveCoInnovator = (index: number) => {
    setCoInnovators((prev) => prev.filter((_, i) => i !== index));
  };

  // Save / Create handler
  const handleSaveDraft = async (andSubmit = false) => {
    if (!innovationName.trim()) {
      toast.error("Vui lòng nhập tên sáng kiến");
      return;
    }

    if (!selectedRoundId) {
      toast.error("Vui lòng chọn đợt sáng kiến.");
      return;
    }
    const refreshed = await refreshOperationWindow();
    if (refreshed.isError || !refreshed.data?.submissionAllowed) {
      toast.error("Đợt được chọn hiện không trong thời gian tiếp nhận sáng kiến.");
      return;
    }

    const payload: InnovationCreateRequest = {
      innovationName: innovationName.trim(),
      innovationRoundId: selectedRoundId || undefined,
      basicText: form1Data.mucDich,
      isScore,
      action: andSubmit ? "SUBMIT" : "DRAFT",
      coInnovations: coInnovators,
    };

    if (isNew) {
      createInnovation(payload, {
        onSuccess: (res) => {
          const newId = res.data.result.id;
          toast.success(andSubmit ? "Đã nộp sáng kiến thành công!" : "Đã lưu bản nháp sáng kiến!");
          navigate(`/innovations/${newId}`);
        },
        onError: () => toast.error("Không thể lưu sáng kiến"),
      });
    } else {
      updateInnovation(payload, {
        onSuccess: () => {
          toast.success(andSubmit ? "Đã nộp sáng kiến thành công!" : "Đã cập nhật bản nháp sáng kiến!");
        },
        onError: () => toast.error("Không thể lưu sáng kiến. Vui lòng kiểm tra thời gian của đợt."),
      });
    }
  };

  // Mock download functions for demo
  const handleDownloadWord = (fileName: string) => {
    toast.success(`Đang tải tệp Word: ${fileName}`);
    // Create a temporary text-based doc blob download
    const blob = new Blob(
      [
        `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\n${fileName}\n\nTên sáng kiến: ${innovationName}\nTác giả: ${user?.fullName}\nKhoa: ${department}\nNăm học: ${academicYear}\n\n1. Mục đích: ${form1Data.mucDich}\n2. Bản chất giải pháp: ${form1Data.banChatGiaiPhap}\n3. Hiệu quả: ${form1Data.hieuQuaKinhTeXaHoi}`,
      ],
      { type: "application/msword;charset=utf-8" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = (fileName: string) => {
    toast.success(`Đang xuất tệp PDF: ${fileName}`);
    window.print();
  };

  const handlePreviewWeb = (fileName: string) => {
    setPreviewDocState({ open: true, fileName });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      {/* ── Top Bar with Back & Action Buttons ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/innovations")}
            className="h-8 w-8 text-slate-500 hover:text-slate-800"
            title="Quay lại danh sách"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {isNew ? "Đăng ký Sáng kiến Mới" : innovationName || "Hồ sơ Sáng kiến"}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Quy chuẩn biên soạn 6 khung cơ bản & 4 thẻ biểu mẫu hành chính A4
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleSaveDraft(false)}
            disabled={isCreating || isSubmitting || !operationWindow?.submissionAllowed || (!isNew && existingInnovation?.status !== "DRAFT")}
            className="text-xs gap-1.5 border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <Save className="h-3.5 w-3.5" />
            Lưu bản nháp
          </Button>
          <Button
            size="sm"
            onClick={() => handleSaveDraft(true)}
            disabled={isCreating || isSubmitting || !operationWindow?.submissionAllowed || (!isNew && existingInnovation?.status !== "DRAFT")}
            className="text-xs gap-1.5 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-medium shadow-2xs"
          >
            <Send className="h-3.5 w-3.5" />
            Nộp sáng kiến
          </Button>
        </div>
      </div>

      {selectedRoundId && !operationWindow?.submissionAllowed && (
        <p role="status" className="rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-700">
          Đợt được chọn hiện không tiếp nhận hồ sơ. Tạo, lưu và nộp sáng kiến chỉ thực hiện trong thời gian tiếp nhận; giai đoạn chấm điểm và công bố đã khóa chỉnh sửa.
        </p>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* PHẦN TRÊN: 6 KHUNG THÔNG TIN CƠ BẢN                                   */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
          <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#21409A]" />
            Thông tin cơ bản hồ sơ sáng kiến
          </CardTitle>
          <Badge variant="outline" className="text-[11px] bg-blue-50 text-[#21409A] border-blue-200">
            Hồ sơ năm học {academicYear}
          </Badge>
        </CardHeader>

        <CardContent className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* KHUNG 1: Thông tin về tác giả chính */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-[#21409A]" />
              1. Tác giả chính
            </span>
            <p className="text-sm font-bold text-slate-900 truncate">
              {user?.fullName || "Giảng viên hướng dẫn"}
            </p>
            <p className="text-xs text-slate-500 truncate">
              Email: {user?.email || "giangvien@iuh.edu.vn"}
            </p>
            <p className="text-xs text-slate-500 truncate">
              Khoa: {department}
            </p>
          </div>

          {/* KHUNG 2: Loại sáng kiến (Có/Không chấm điểm) */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-2 flex flex-col justify-between">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Award className="h-3.5 w-3.5 text-[#21409A]" />
              2. Loại sáng kiến
            </span>
            <div className="flex items-center justify-between pt-1">
              <Label htmlFor="switch-score" className="text-xs font-medium text-slate-700 cursor-pointer">
                {isScore ? "Đăng ký có chấm điểm thi đua" : "Không đăng ký chấm điểm"}
              </Label>
              <Switch
                id="switch-score"
                checked={isScore}
                onCheckedChange={setIsScore}
              />
            </div>
            <p className="text-[11px] text-slate-400">
              {isScore ? "Hội đồng Khoa & Trường sẽ chấm điểm thẩm định" : "Chỉ lưu trữ và công nhận cấp cơ sở"}
            </p>
          </div>

          {/* KHUNG 3: Khoa nào */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-[#21409A]" />
              3. Đơn vị / Khoa
            </span>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                <SelectValue placeholder="Chọn khoa" />
              </SelectTrigger>
              <SelectContent>
                {departmentNames.map((dept) => (
                  <SelectItem key={dept} value={dept} className="text-xs">
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* KHUNG 4: Năm học nào */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#21409A]" />
              4. Năm học
            </span>
            <Select value={academicYear} onValueChange={setAcademicYear}>
              <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                <SelectValue placeholder="Chọn năm học" />
              </SelectTrigger>
              <SelectContent>
                {ACADEMIC_YEARS.map((yr) => (
                  <SelectItem key={yr} value={yr} className="text-xs">
                    Năm học {yr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* KHUNG 5: Đợt nào */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#21409A]" />
              5. Đợt sáng kiến
            </span>
            <Select value={selectedRoundId} onValueChange={setSelectedRoundId} disabled={!!existingInnovation?.innovationRoundResponse?.id}>
              <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                <SelectValue placeholder="Chọn đợt" />
              </SelectTrigger>
              <SelectContent>
                {rounds.map((r) => (
                  <SelectItem key={r.id} value={r.id} className="text-xs">
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* KHUNG 6: Tên sáng kiến */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5 lg:col-span-1">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <FileCheck className="h-3.5 w-3.5 text-[#21409A]" />
              6. Tên sáng kiến <span className="text-red-500">*</span>
            </span>
            <Input
              placeholder="Nhập tên đầy đủ của sáng kiến..."
              value={innovationName}
              onChange={(e) => setInnovationName(e.target.value)}
              className="h-8 text-xs bg-white border-slate-200"
            />
          </div>
        </CardContent>
      </Card>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* PHẦN DƯỚI: 4 THẺ CHỨC NĂNG (TABS)                                      */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-slate-100 p-1 border border-slate-200 w-full sm:w-auto grid grid-cols-2 sm:grid-cols-4">
          <TabsTrigger value="overview" className="gap-1.5 text-xs font-medium">
            <Users className="h-3.5 w-3.5" />
            1. Tổng quan
          </TabsTrigger>
          <TabsTrigger value="forms" className="gap-1.5 text-xs font-medium">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            2. Nội dung Form (2 mẫu)
          </TabsTrigger>
          <TabsTrigger value="documents" className="gap-1.5 text-xs font-medium">
            <FileText className="h-3.5 w-3.5" />
            3. Tài liệu
          </TabsTrigger>
          <TabsTrigger value="reviews" className="gap-1.5 text-xs font-medium">
            <MessageSquare className="h-3.5 w-3.5" />
            4. Nhận xét đánh giá
          </TabsTrigger>
        </TabsList>

        {/* ── THẺ 1: TỔNG QUAN ────────────────────────────────────────────── */}
        <TabsContent value="overview" className="space-y-4 mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Component 1 (Số người tham gia dạng thẻ: tên, mail, khoa) */}
            <div className="lg:col-span-8 space-y-3">
              <Card className="border border-slate-200 bg-white shadow-xs">
                <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
                  <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#21409A]" />
                    Danh sách người tham gia sáng kiến ({coInnovators.length + 1} người)
                  </CardTitle>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowAddCoModal((prev) => !prev)}
                    className="h-7 text-xs border-slate-300 text-[#21409A] hover:bg-blue-50"
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Thêm đồng tác giả
                  </Button>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  {/* Inline add form */}
                  {showAddCoModal && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-3">
                      <p className="text-xs font-bold text-[#21409A]">Thêm đồng tác giả mới</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <Input
                          placeholder="Họ và tên..."
                          value={newCoName}
                          onChange={(e) => setNewCoName(e.target.value)}
                          className="h-8 text-xs bg-white border-slate-200"
                        />
                        <Input
                          placeholder="Email liên hệ..."
                          value={newCoEmail}
                          onChange={(e) => setNewCoEmail(e.target.value)}
                          className="h-8 text-xs bg-white border-slate-200"
                        />
                        <Select value={newCoDept} onValueChange={setNewCoDept}>
                          <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                            <SelectValue placeholder="Khoa" />
                          </SelectTrigger>
                          <SelectContent>
                            {departmentNames.map((d) => (
                              <SelectItem key={d} value={d} className="text-xs">
                                {d}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setShowAddCoModal(false)}
                          className="h-7 text-xs"
                        >
                          Hủy
                        </Button>
                        <Button
                          size="sm"
                          onClick={handleAddCoInnovator}
                          className="h-7 text-xs bg-[#21409A] text-white"
                        >
                          Xác nhận thêm
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Tác giả chính Card */}
                  <div className="flex items-center justify-between rounded-lg border border-blue-100 bg-blue-50/30 p-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#21409A] text-white font-bold text-sm">
                        {user?.fullName?.charAt(0) || "T"}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-900">{user?.fullName || "Giảng viên chủ nhiệm"}</p>
                          <Badge className="bg-[#21409A]/10 text-[#21409A] border-0 text-[10px]">
                            Tác giả chính
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500">Email: {user?.email} • Khoa: {department}</p>
                      </div>
                    </div>
                  </div>

                  {/* Đồng tác giả Cards */}
                  {coInnovators.map((co, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 hover:border-slate-300 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 font-bold text-sm">
                          {co.coInnovatorFullName?.charAt(0) || "Đ"}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900">{co.coInnovatorFullName}</p>
                            <Badge variant="outline" className="text-[10px] text-slate-600">
                              Đồng tác giả {idx + 1}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500">
                            Email: {co.contactInfo || "Chưa cập nhật"} • Khoa: {co.coInnovatorDepartmentName || department}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleRemoveCoInnovator(idx)}
                        className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50"
                        title="Xóa đồng tác giả"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}

                  {coInnovators.length === 0 && !showAddCoModal && (
                    <p className="text-xs text-slate-400 italic text-center py-2">
                      Chưa có đồng tác giả nào. Nhấn "Thêm đồng tác giả" nếu đề tài có nhiều thành viên tham gia.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Component 2 (Thống kê: số tài liệu, số đánh giá) */}
            <div className="lg:col-span-4 space-y-4">
              <Card className="border border-slate-200 bg-white shadow-xs">
                <CardHeader className="p-4 border-b border-slate-100">
                  <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <FileCheck className="h-4 w-4 text-[#21409A]" />
                    Thống kê hồ sơ sáng kiến
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <FileText className="h-5 w-5 text-blue-600" />
                      <div>
                        <p className="text-xs font-medium text-slate-500">Số tài liệu lưu trữ</p>
                        <p className="text-lg font-bold text-slate-900">{generatedDocs.length}</p>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px] bg-white">
                      Word & PDF
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <Award className="h-5 w-5 text-emerald-600" />
                      <div>
                        <p className="text-xs font-medium text-slate-500">Số lượt đánh giá</p>
                        <p className="text-lg font-bold text-slate-900">{reviews.length} lượt</p>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                      HĐ Khoa
                    </Badge>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">Trạng thái hiện tại:</span>
                      <span className="font-semibold text-slate-800">
                        {existingInnovation?.status || "Bản nháp (DRAFT)"}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">Thời gian tạo:</span>
                      <span className="text-slate-700">
                        {existingInnovation?.createdAt
                          ? format(new Date(existingInnovation.createdAt), "dd/MM/yyyy")
                          : format(new Date(), "dd/MM/yyyy")}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ── THẺ 2: NỘI DUNG FORM (2 BIỂU MẪU DỌC A4) ─────────────────────── */}
        <TabsContent value="forms" className="space-y-4 mt-0">
          <Card className="border border-slate-200 bg-white shadow-xs">
            {/* Form Selector Header */}
            <CardHeader className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-[#21409A]" />
                  Biên soạn Biểu mẫu Sáng kiến (Chuẩn dọc A4)
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Thiết kế theo chiều dọc xuyên suốt, chuẩn thể thức văn bản hành chính
                </p>
              </div>

              {/* Toggle 2 Form Templates */}
              <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedFormKey("FORM_1")}
                  className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                    selectedFormKey === "FORM_1"
                      ? "bg-white text-[#21409A] font-bold shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Mẫu 1: Báo cáo mô tả sáng kiến
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFormKey("FORM_2")}
                  className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                    selectedFormKey === "FORM_2"
                      ? "bg-white text-[#21409A] font-bold shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Mẫu 2: Đề nghị xét công nhận
                </button>
              </div>
            </CardHeader>

            <CardContent className="p-6">
              {/* ── FORM 1: BÁO CÁO MÔ TẢ SÁNG KIẾN (THEO CHIỀU DỌC XUYÊN SUỐT) ── */}
              {selectedFormKey === "FORM_1" && (
                <div className="max-w-3xl mx-auto space-y-6">
                  {/* Quốc hiệu tiêu ngữ mô phỏng A4 */}
                  <div className="text-center pb-4 border-b border-slate-200 space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                    </p>
                    <p className="text-xs font-semibold text-slate-600 underline underline-offset-4">
                      Độc lập – Tự do – Hạnh phúc
                    </p>
                    <h3 className="text-base font-bold text-slate-900 uppercase pt-3">
                      BÁO CÁO MÔ TẢ SÁNG KIẾN
                    </h3>
                  </div>

                  {/* Mục 1: Lĩnh vực */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      1. Lĩnh vực áp dụng sáng kiến:
                    </Label>
                    <Input
                      value={form1Data.linhVuc}
                      onChange={(e) => setForm1Data({ ...form1Data, linhVuc: e.target.value })}
                      className="text-sm bg-white border-slate-300"
                    />
                  </div>

                  {/* Mục 2: Mục đích sáng kiến */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      2. Mục đích của giải pháp / sáng kiến:
                    </Label>
                    <Textarea
                      rows={3}
                      value={form1Data.mucDich}
                      onChange={(e) => setForm1Data({ ...form1Data, mucDich: e.target.value })}
                      className="text-sm bg-white border-slate-300 resize-none"
                    />
                  </div>

                  {/* Mục 3: Tình trạng trước khi áp dụng */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      3. Tình trạng các giải pháp đã biết trước khi tạo ra sáng kiến:
                    </Label>
                    <Textarea
                      rows={4}
                      value={form1Data.tinhTrangTruoc}
                      onChange={(e) => setForm1Data({ ...form1Data, tinhTrangTruoc: e.target.value })}
                      className="text-sm bg-white border-slate-300 resize-none"
                    />
                  </div>

                  {/* Mục 4: Bản chất giải pháp */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      4. Bản chất của giải pháp mới (nêu rõ các bước thực hiện, tính mới và sáng tạo):
                    </Label>
                    <Textarea
                      rows={6}
                      value={form1Data.banChatGiaiPhap}
                      onChange={(e) => setForm1Data({ ...form1Data, banChatGiaiPhap: e.target.value })}
                      className="text-sm bg-white border-slate-300 resize-none"
                    />
                  </div>

                  {/* Mục 5: Khả năng áp dụng */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      5. Khả năng áp dụng của sáng kiến (phạm vi, đối tượng, kết quả thử nghiệm):
                    </Label>
                    <Textarea
                      rows={4}
                      value={form1Data.khaNangApDung}
                      onChange={(e) => setForm1Data({ ...form1Data, khaNangApDung: e.target.value })}
                      className="text-sm bg-white border-slate-300 resize-none"
                    />
                  </div>

                  {/* Mục 6: Hiệu quả kinh tế xã hội */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      6. Hiệu quả kinh tế – xã hội hoặc cải tiến quản lý đào tạo dự kiến mang lại:
                    </Label>
                    <Textarea
                      rows={4}
                      value={form1Data.hieuQuaKinhTeXaHoi}
                      onChange={(e) => setForm1Data({ ...form1Data, hieuQuaKinhTeXaHoi: e.target.value })}
                      className="text-sm bg-white border-slate-300 resize-none"
                    />
                  </div>
                </div>
              )}

              {/* ── FORM 2: ĐỀ NGHỊ XÉT CÔNG NHẬN SÁNG KIẾN (THEO CHIỀU DỌC XUYÊN SUỐT) ── */}
              {selectedFormKey === "FORM_2" && (
                <div className="max-w-3xl mx-auto space-y-6">
                  {/* Quốc hiệu tiêu ngữ mô phỏng A4 */}
                  <div className="text-center pb-4 border-b border-slate-200 space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                    </p>
                    <p className="text-xs font-semibold text-slate-600 underline underline-offset-4">
                      Độc lập – Tự do – Hạnh phúc
                    </p>
                    <h3 className="text-base font-bold text-slate-900 uppercase pt-3">
                      ĐƠN ĐỀ NGHỊ XÉT CÔNG NHẬN SÁNG KIẾN
                    </h3>
                  </div>

                  {/* Kính gửi */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      Kính gửi:
                    </Label>
                    <Input
                      readOnly
                      value="Hội đồng Sáng kiến Trường Đại học Công nghiệp TP. Hồ Chí Minh"
                      className="text-sm bg-slate-50 border-slate-200 cursor-not-allowed text-slate-600"
                    />
                  </div>

                  {/* Đơn vị yêu cầu */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      1. Đơn vị đề nghị:
                    </Label>
                    <Input
                      value={form2Data.donViYeuCau}
                      onChange={(e) => setForm2Data({ ...form2Data, donViYeuCau: e.target.value })}
                      className="text-sm bg-white border-slate-300"
                    />
                  </div>

                  {/* Chủ đầu tư */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      2. Chủ đầu tư tạo ra sáng kiến:
                    </Label>
                    <Input
                      value={form2Data.chuDauTu}
                      onChange={(e) => setForm2Data({ ...form2Data, chuDauTu: e.target.value })}
                      className="text-sm bg-white border-slate-300"
                    />
                  </div>

                  {/* Thời gian áp dụng */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      3. Thời gian đã áp dụng thử nghiệm sáng kiến:
                    </Label>
                    <Input
                      value={form2Data.thoiGianApDung}
                      onChange={(e) => setForm2Data({ ...form2Data, thoiGianApDung: e.target.value })}
                      className="text-sm bg-white border-slate-300"
                    />
                  </div>

                  {/* Cam kết quyền tác giả */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      4. Cam kết quyền tác giả & quyền sở hữu trí tuệ:
                    </Label>
                    <Textarea
                      rows={4}
                      value={form2Data.camKetQuyenTacGia}
                      onChange={(e) => setForm2Data({ ...form2Data, camKetQuyenTacGia: e.target.value })}
                      className="text-sm bg-white border-slate-300 resize-none"
                    />
                  </div>

                  {/* Đề xuất khen thưởng */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-800">
                      5. Đề xuất cấp công nhận & thi đua:
                    </Label>
                    <Textarea
                      rows={3}
                      value={form2Data.deXuatKhenThuong}
                      onChange={(e) => setForm2Data({ ...form2Data, deXuatKhenThuong: e.target.value })}
                      className="text-sm bg-white border-slate-300 resize-none"
                    />
                  </div>
                </div>
              )}

              {/* Bottom Actions for Form Tab */}
              <div className="max-w-3xl mx-auto flex items-center justify-end gap-2 pt-6 border-t border-slate-200 mt-6">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toast.success("Đã lưu nội dung biểu mẫu thành công")}
                  className="text-xs"
                >
                  <Save className="mr-1.5 h-3.5 w-3.5" />
                  Lưu biểu mẫu
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    toast.success("Đã sinh tài liệu Word và PDF từ biểu mẫu!");
                    setActiveTab("documents");
                  }}
                  className="bg-[#21409A] hover:bg-[#21409A]/90 text-white text-xs"
                >
                  <FileCheck className="mr-1.5 h-3.5 w-3.5" />
                  Sinh tài liệu Word & PDF →
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── THẺ 3: TÀI LIỆU (TẢI WORD, PDF, XEM TRỰC TIẾP TRÊN WEB) ──────── */}
        <TabsContent value="documents" className="space-y-4 mt-0">
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#21409A]" />
                  Tài liệu biểu mẫu đã tạo & lưu trữ ({generatedDocs.length} tệp)
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tải về máy định dạng Word (.docx) hoặc PDF, hoặc xem trực tiếp trên nền web
                </p>
              </div>
            </CardHeader>

            <CardContent className="p-4 divide-y divide-slate-100">
              {generatedDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#21409A]">
                      <FileText className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{doc.name}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Kích thước: {doc.size} • Cập nhật: {format(new Date(doc.updatedAt), "dd/MM/yyyy HH:mm")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Xem trực tiếp Web */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handlePreviewWeb(doc.name)}
                      className="h-8 text-xs gap-1 border-slate-300 text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#21409A]" />
                      Xem trên Web
                    </Button>

                    {/* Tải Word (.docx) */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownloadWord(doc.name)}
                      className="h-8 text-xs gap-1 border-blue-200 text-[#21409A] hover:bg-blue-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Tải Word (.docx)
                    </Button>

                    {/* Tải PDF */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownloadPdf(doc.pdfName)}
                      className="h-8 text-xs gap-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Tải PDF
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── THẺ 4: NHẬN XÉT ĐÁNH GIÁ CỦA HỘI ĐỒNG ───────────────────────── */}
        <TabsContent value="reviews" className="space-y-4 mt-0">
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#21409A]" />
                  Nhận xét & Đánh giá từ Hội đồng Thẩm định ({reviews.length} lượt)
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ý kiến chuyên môn, điểm số và kết luận thẩm định từ các thành viên hội đồng
                </p>
              </div>

              {reviews.length > 0 && (
                <div className="text-right">
                  <span className="text-xs text-slate-500">Điểm trung bình:</span>
                  <span className="ml-1.5 text-base font-extrabold text-emerald-600">
                    {(reviews.reduce((s, r) => s + r.score, 0) / reviews.length).toFixed(1)} đ
                  </span>
                </div>
              )}
            </CardHeader>

            <CardContent className="p-4 space-y-4">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{rev.reviewerName}</p>
                      <p className="text-xs text-slate-500">{rev.reviewerRole}</p>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base font-extrabold text-[#21409A]">{rev.score}</span>
                        <span className="text-xs text-slate-400">/ 100đ</span>
                      </div>
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] mt-0.5">
                        {rev.decision === "THONG_QUA" ? "Thông qua" : "Không thông qua"}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 bg-white p-3 rounded-md border border-slate-200/80 leading-relaxed">
                    "{rev.comment}"
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span>
                      {rev.violation ? `Vi phạm: ${rev.violation}` : "Không phát hiện vi phạm"}
                    </span>
                    <span>
                      Thời gian: {format(new Date(rev.evaluatedAt), "dd/MM/yyyy HH:mm")}
                    </span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Document Preview Dialog (Xem trực tiếp trên Web) ── */}
      {previewDocState.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-white shadow-xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#21409A]" />
                <span className="text-sm font-bold text-slate-900 truncate">
                  Xem trước: {previewDocState.fileName}
                </span>
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setPreviewDocState({ open: false, fileName: "" })}
                className="h-7 w-7 text-slate-400 hover:text-slate-700"
              >
                ✕
              </Button>
            </div>

            {/* Document Body (A4 Simulation View) */}
            <div className="flex-1 overflow-y-auto p-8 bg-slate-100 flex justify-center">
              <div className="w-full max-w-2xl bg-white p-10 shadow-sm border border-slate-200 rounded-sm space-y-6 text-slate-800 font-serif leading-relaxed text-sm">
                <div className="text-center space-y-1">
                  <p className="font-bold uppercase text-xs">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
                  <p className="text-xs font-semibold underline underline-offset-4">Độc lập – Tự do – Hạnh phúc</p>
                  <h2 className="text-base font-bold uppercase pt-4 text-slate-900 font-sans">
                    {previewDocState.fileName.includes("02")
                      ? "ĐƠN ĐỀ NGHỊ XÉT CÔNG NHẬN SÁNG KIẾN"
                      : "BÁO CÁO MÔ TẢ SÁNG KIẾN"}
                  </h2>
                </div>

                <div className="space-y-3 font-sans text-xs">
                  <p><strong>Tên sáng kiến:</strong> {innovationName || "Chưa đặt tên"}</p>
                  <p><strong>Tác giả:</strong> {user?.fullName} ({department})</p>
                  <p><strong>Năm học:</strong> {academicYear}</p>
                  <p><strong>Mục đích:</strong> {form1Data.mucDich}</p>
                  <p><strong>Bản chất giải pháp:</strong> {form1Data.banChatGiaiPhap}</p>
                  <p><strong>Hiệu quả:</strong> {form1Data.hieuQuaKinhTeXaHoi}</p>
                  {previewDocState.fileName.includes("02") && (
                    <>
                      <p><strong>Đơn vị đề nghị:</strong> {form2Data.donViYeuCau}</p>
                      <p><strong>Cam kết:</strong> {form2Data.camKetQuyenTacGia}</p>
                    </>
                  )}
                </div>

                <div className="pt-8 flex justify-between font-sans text-xs text-center">
                  <div>
                    <p className="font-bold">XÁC NHẬN CỦA ĐƠN VỊ</p>
                    <p className="italic text-[11px] text-slate-400 mt-8">(Ký và ghi rõ họ tên)</p>
                  </div>
                  <div>
                    <p className="italic">TP. Hồ Chí Minh, ngày {new Date().getDate()} tháng {new Date().getMonth() + 1} năm {new Date().getFullYear()}</p>
                    <p className="font-bold mt-1">NGƯỜI NỘP ĐƠN</p>
                    <p className="font-semibold text-slate-900 mt-8">{user?.fullName}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 bg-white">
              <span className="text-xs text-slate-400">Trang 1 / 1 • Định dạng văn bản hành chính A4</span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDownloadWord(previewDocState.fileName)}
                  className="h-8 text-xs gap-1"
                >
                  <Download className="h-3.5 w-3.5" /> Tải Word (.docx)
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleDownloadPdf(previewDocState.fileName)}
                  className="h-8 text-xs gap-1 bg-[#21409A] text-white"
                >
                  <Download className="h-3.5 w-3.5" /> Xuất PDF
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
