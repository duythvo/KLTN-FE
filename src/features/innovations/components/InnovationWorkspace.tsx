import { InnovationReviews } from "./InnovationReviews";
import { pageTitle } from "@/constants/navigation";
import { useInnovationReviews } from "../hooks/useInnovationReviews";
import { InnovationIndicators } from "./InnovationIndicators";
import { InnovationStatusBadge } from "./InnovationStatusBadge";
import { PageHeader } from "@/components/common/PageHeader";
import { ProgressSteps } from "@/components/common/ProgressSteps";
import { DossierTaskList, type DossierTask } from "./DossierTaskList";
import { StepTimeline, type TimelineEvent } from "@/components/common/StepTimeline";
import { innovationSteps } from "../innovationSteps";
import { showDraftUpdate, useInnovationHistory } from "../hooks/useInnovationHistory";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/context/AuthContext";
import { getNavOrigin, originLabel } from "@/lib/navOrigin";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import { useInnovationOperationWindow } from "@/features/innovationRounds/hooks/useInnovationOperationWindow";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import type { InnovationCoInnovationRequest, InnovationCreateRequest } from "@/services/innovation.types";
import { useQuery } from "@tanstack/react-query";
import { unitSignatureApi } from "@/features/unitSignatures/api";
import { format } from "date-fns";
import {
  ArrowLeft,
  Award,
  Building2,
  Calendar,
  Clock,
  FileCheck,
  FileSpreadsheet,
  FileText,
  MessageSquare,
  Plus,
  Save,
  Send,
  Pencil,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { innovationApi } from "../api";
import { useCreateInnovation, useUpdateInnovation } from "../hooks/useInnovationMutations";
import { InnovationDocuments } from "./InnovationDocuments";
import { DuplicateCheckPanel } from "@/features/duplicateCheck/DuplicateCheckPanel";
import { InnovationFormContent } from "./InnovationFormContent";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { recognitionApi } from "@/features/recognition/api";
import { getErrorMessage } from "@/lib/utils";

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

/** Trang làm việc của một sáng kiến: thông tin, tài liệu, kết quả xét duyệt, lịch sử. */
export function InnovationWorkspace({ innovationId: propId, isCreateMode = false }: InnovationWorkspaceProps) {
  const navigate = useNavigate();
  const { id: routeId } = useParams<{ id: string }>();
  const id = propId || routeId;
  const { user } = useAuth();
  const { departments: deptList = [] } = useAllDepartments();
  const departmentNames = deptList.length > 0 ? deptList.map((d) => d.departmentName) : DEFAULT_DEPARTMENTS;

  const isNew = isCreateMode || !id;

  // ── Trạng thái 6 khung thông tin ──
  const [innovationName, setInnovationName] = useState("");
  const [isScore, setIsScore] = useState(true);
  const [department, setDepartment] = useState(user?.departmentName || "Khoa Công nghệ thông tin");
  const [academicYear, setAcademicYear] = useState("2026 – 2027");
  const [selectedRoundId, setSelectedRoundId] = useState("");
  const { data: operationWindow, refetch: refreshOperationWindow } = useInnovationOperationWindow(selectedRoundId);

  // ── Trạng thái 4 tab phía dưới ──
  const [activeTab, setActiveTab] = useState("overview");

  // Tab 1: đồng tác giả
  const [coInnovators, setCoInnovators] = useState<InnovationCoInnovationRequest[]>([]);
  const [newCoName, setNewCoName] = useState("");
  const [newCoEmail, setNewCoEmail] = useState("");
  const [newCoDept, setNewCoDept] = useState("Khoa Công nghệ thông tin");
  const [showAddCoModal, setShowAddCoModal] = useState(false);

  const reviewsQuery = useInnovationReviews(isNew ? undefined : id);
  const signaturesQuery = useQuery({
    queryKey: ["unit-signatures", "history", id],
    enabled: !isNew && !!id,
    queryFn: () => unitSignatureApi.history(id!),
  });
  // Lấy danh sách đợt
  const { rounds = [] } = useInnovationRounds({ page: 0, size: 20 });

  useEffect(() => {
    if (rounds.length > 0 && !selectedRoundId) {
      setSelectedRoundId(rounds[0].id);
    }
  }, [rounds, selectedRoundId]);

  // Ở chế độ sửa thì lấy sáng kiến có sẵn
  const {
    data: existingInnovationRes,
    isPending: loadingInnovation,
    isError: innovationError,
  } = useQuery({
    queryKey: ["innovation-workspace", user?.id, id],
    queryFn: () => innovationApi.getById(id!),
    enabled: !isNew && !!id,
  });

  const existingInnovation = existingInnovationRes?.data?.result;
  const historyQuery = useInnovationHistory(isNew ? undefined : id);
  const documents = useQuery({
    queryKey: ["innovation-documents", id],
    queryFn: async () => (await innovationApi.documents(id!)).data.result,
    enabled: !!id,
  });

  useEffect(() => {
    if (existingInnovation) {
      setInnovationName(existingInnovation.innovationName || "");
      setDepartment(existingInnovation.departmentName || "—");
      setIsScore(existingInnovation.isScore ?? false);
      setCoInnovators(existingInnovation.coInnovations ?? []);
      if (existingInnovation.innovationRoundResponse?.id) {
        setSelectedRoundId(existingInnovation.innovationRoundResponse.id);
      }
      if (existingInnovation.innovationRoundResponse?.academicYear) {
        setAcademicYear(existingInnovation.innovationRoundResponse.academicYear);
      }
    }
  }, [existingInnovation]);

  const editable = isNew || (existingInnovation?.status === "DRAFT" && existingInnovation?.authorId === user?.id);
  // đã nộp mà còn trong hạn nộp: tác giả mở lại trình sửa hồ sơ (lưu xong vẫn là đã nộp)
  const submittedEditable =
    useQuery({
      queryKey: ["innovation-editable", id],
      queryFn: async () => (await innovationApi.canEdit(id!)).data.result,
      enabled: !!id && existingInnovation?.status === "SUBMITTED" && existingInnovation?.authorId === user?.id,
    }).data === true;

  // Thay đổi dữ liệu
  const { mutate: createInnovation, isPending: isCreating } = useCreateInnovation();
  const { mutate: updateInnovation, isPending: isSubmitting } = useUpdateInnovation(id || "");

  // Thêm đồng tác giả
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
    toast.success(COMMON_UI_MESSAGES.coAuthorAdded);
  };

  const handleRemoveCoInnovator = (index: number) => {
    setCoInnovators((prev) => prev.filter((_, i) => i !== index));
  };

  // Xử lý Lưu / Tạo
  const handleSaveDraft = async (andSubmit = false) => {
    if (!editable) return;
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
      basicText: existingInnovation?.basicText,
      isScore,
      action: andSubmit ? "SUBMIT" : "DRAFT",
      coInnovations: coInnovators,
    };

    if (isNew) {
      createInnovation(payload, {
        onSuccess: (res) => {
          const newId = res.data.result.id;
          toast.success(andSubmit ? COMMON_UI_MESSAGES.innovationSubmitted : COMMON_UI_MESSAGES.innovationDraftSaved);
          navigate(`/innovations/${newId}`);
        },
        onError: () => toast.error(COMMON_UI_MESSAGES.innovationSaveFailed),
      });
    } else {
      updateInnovation(payload, {
        onSuccess: () => {
          toast.success(andSubmit ? COMMON_UI_MESSAGES.innovationSubmitted : COMMON_UI_MESSAGES.innovationDraftUpdated);
        },
        onError: () => toast.error(COMMON_UI_MESSAGES.innovationSaveFailed),
      });
    }
  };

  const innovationTasks: (DossierTask & { tab: string })[] = [
    {
      key: "info",
      label: "Nhập tên và chọn đợt sáng kiến",
      level: "required",
      tab: "overview",
      href: "#sk-thong-tin",
      done: !!innovationName.trim() && !!selectedRoundId,
    },
    {
      key: "co",
      label: "Thêm đồng tác giả",
      level: "optional",
      tab: "overview",
      href: "#sk-thong-tin",
      done: coInnovators.length > 0,
    },
    {
      key: "docs",
      label: "Tải tài liệu minh chứng",
      level: "recommended",
      tab: "documents",
      href: "#sk-tabs",
      done: (documents.data?.length ?? 0) > 0,
    },
    {
      key: "submit",
      label: "Nộp sáng kiến",
      level: "required",
      tab: "overview",
      href: "#sk-thong-tin",
      done: !!existingInnovation && existingInnovation.status !== "DRAFT",
    },
  ];
  const openInnovationTask = (task: DossierTask) => {
    setActiveTab(innovationTasks.find((t) => t.key === task.key)?.tab ?? "overview");
    setTimeout(() => document.querySelector(task.href)?.scrollIntoView({ behavior: "smooth" }), 50);
  };
  const innovationEvents: TimelineEvent[] = [
    ...(existingInnovation?.createdAt
      ? [{ step: "draft", label: "Tạo sáng kiến", at: existingInnovation.createdAt }]
      : []),
    ...(showDraftUpdate(
      existingInnovation?.status,
      existingInnovation?.createdAt,
      existingInnovation?.updatedAt,
      historyQuery.data?.find((e) => e.label === "Nộp sáng kiến")?.at,
    )
      ? [{ step: "draft", label: "Cập nhật sáng kiến", at: existingInnovation!.updatedAt! }]
      : []),
    ...(historyQuery.data ?? []),
    ...(reviewsQuery.data ?? []).flatMap((g) =>
      g.members.flatMap((m) =>
        (m.deviationEvents ?? []).map((e) => ({
          step: g.level === "KHOA" ? "khoa" : "truong",
          label: e.action === "RESCORE_REQUESTED" ? "Yêu cầu chấm lại" : "Chấp nhận phiếu lệch",
          actor: m.name,
          note: e.reason,
          at: e.at,
          tone: e.action === "RESCORE_REQUESTED" ? ("danger" as const) : ("success" as const),
        })),
      ),
    ),
    ...(reviewsQuery.data ?? []).flatMap((g) =>
      g.members
        .filter((m) => m.submitted && m.updatedAt)
        .map((m) => ({
          step: g.level === "KHOA" ? "khoa" : "truong",
          // đã chấm sau một lần bị yêu cầu chấm lại → ghi "Chấm lại"
          label:
            g.level === "KHOA" || g.voting === false
              ? `${(m.deviationEvents ?? []).some((e) => e.action === "RESCORE_REQUESTED" && new Date(e.at) < new Date(m.updatedAt!)) ? "Chấm lại" : "Chấm điểm"}${m.score != null ? `: ${m.score}đ` : ""}`
              : m.approved
                ? "Biểu quyết đồng ý"
                : "Biểu quyết không đồng ý",
          actor: m.name,
          note: m.comment,
          at: m.updatedAt!,
          tone: g.level === "TRUONG" && m.approved === false ? ("danger" as const) : ("default" as const),
        })),
    ),
    ...(signaturesQuery.data ?? []).map((s) => ({
      step: "khoa",
      label: `Đơn vị ký xác nhận ${s.documentName ?? "văn bản"}`,
      actor: s.signerName,
      note: s.method === "DRAWN" ? "Ký tay trên web" : "Chữ ký hệ thống",
      at: s.signedAt,
      tone: "success" as const,
    })),
  ];

  if (!isNew && loadingInnovation) return <p role="status">Đang tải sáng kiến…</p>;
  if (!isNew && innovationError)
    return <p role="alert">Không thể xem sáng kiến này hoặc bạn không có quyền truy cập.</p>;

  // quay về trang danh sách người dùng vừa rời (khoa / toàn trường / hội đồng…), không mặc định "Sáng kiến của tôi"
  const origin = isNew ? null : getNavOrigin();
  const backHref = origin ? origin.pathname + origin.search : "/innovations";

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Top Bar with Back & Action Buttons ── */}
      <PageHeader
        breadcrumbs={[
          { label: originLabel(origin), href: backHref },
          { label: isNew ? pageTitle("createInnovation") : innovationName || "Hồ sơ sáng kiến" },
        ]}
        title={isNew ? pageTitle("createInnovation") : innovationName || "Hồ sơ sáng kiến"}
        badge={
          !isNew ? (
            <InnovationIndicators
              isScore={existingInnovation?.isScore}
              coAuthorCount={existingInnovation?.coAuthorCount ?? existingInnovation?.coInnovations?.length ?? 0}
              lateSubmitted={existingInnovation?.lateSubmitted}
            />
          ) : undefined
        }
        className="mb-0"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(backHref)}
              className="text-xs text-slate-600 gap-1 h-8"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Quay lại
            </Button>
            {editable && (
              <>
                <Button
                  variant="soft"
                  size="sm"
                  onClick={() => handleSaveDraft(false)}
                  disabled={
                    isCreating ||
                    isSubmitting ||
                    !operationWindow?.submissionAllowed ||
                    (!isNew && existingInnovation?.status !== "DRAFT")
                  }
                  className="text-xs gap-1.5 border-slate-300 text-slate-700 hover:bg-slate-50 h-8"
                >
                  <Save className="h-3.5 w-3.5" />
                  Lưu bản nháp
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleSaveDraft(true)}
                  disabled={
                    isCreating ||
                    isSubmitting ||
                    !operationWindow?.submissionAllowed ||
                    (!isNew && existingInnovation?.status !== "DRAFT")
                  }
                  className="text-xs gap-1.5 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-medium shadow-2xs h-8"
                >
                  <Send className="h-3.5 w-3.5" />
                  Nộp sáng kiến
                </Button>
              </>
            )}
            {submittedEditable && (
              <Button
                size="sm"
                onClick={() => navigate(`/innovations/create?edit=${id}`)}
                className="text-xs gap-1.5 bg-[#21409A] hover:bg-[#21409A]/90 text-white font-medium shadow-2xs h-8"
              >
                <Pencil className="h-3.5 w-3.5" />
                Sửa hồ sơ đã nộp
              </Button>
            )}
          </div>
        }
      />

      {selectedRoundId && !operationWindow?.submissionAllowed && (
        <p role="status" className="rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-700">
          Đợt được chọn hiện không tiếp nhận hồ sơ. Tạo, lưu và nộp sáng kiến chỉ thực hiện trong thời gian tiếp nhận;
          giai đoạn chấm điểm và công bố đã khóa chỉnh sửa.
        </p>
      )}

      {!isNew && (
        <Card className="border border-slate-200 px-2 py-4 shadow-xs">
          <ProgressSteps {...innovationSteps(existingInnovation?.status, existingInnovation?.isScore ?? true)} />
        </Card>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_272px]">
        <aside className="space-y-4 xl:sticky xl:top-20 xl:order-last">
          {editable && <DossierTaskList tasks={innovationTasks} onSelect={openInnovationTask} />}
          {!isNew && (
            <StepTimeline
              {...innovationSteps(existingInnovation?.status, existingInnovation?.isScore ?? true)}
              events={innovationEvents}
              className="p-4"
            />
          )}
        </aside>
        <div className="min-w-0 space-y-6">
          {/* ══════════════════════════════════════════════════════════════════════ */}
          {/* PHẦN TRÊN: 6 KHUNG THÔNG TIN CƠ BẢN                                   */}
          {/* ══════════════════════════════════════════════════════════════════════ */}
          <Card id="sk-thong-tin" className="scroll-mt-24 border border-slate-200 bg-white shadow-xs">
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                Thông tin cơ bản hồ sơ sáng kiến
              </CardTitle>
              <Badge variant="outline" className="text-xs bg-blue-50 text-[#21409A] border-blue-200">
                Hồ sơ năm học {academicYear}
              </Badge>
            </CardHeader>

            <CardContent className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* KHUNG 1: Thông tin về tác giả chính */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-[#21409A]" />
                  Tác giả chính
                </span>
                <p className="text-sm font-bold text-slate-900 truncate">
                  {existingInnovation?.authorName || user?.fullName || "—"}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  Email: {existingInnovation?.authorEmail || user?.email || "—"}
                </p>
                <p className="text-xs text-slate-500 truncate">Khoa: {department}</p>
              </div>

              {/* KHUNG 2: Loại sáng kiến (Có/Không chấm điểm) */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-2 flex flex-col justify-between">
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 text-[#21409A]" />
                  Loại sáng kiến
                </span>
                <div className="flex items-center justify-between pt-1">
                  <Label htmlFor="switch-score" className="text-xs font-medium text-slate-700 cursor-pointer">
                    {isScore ? "Đăng ký có chấm điểm thi đua" : "Không đăng ký chấm điểm"}
                  </Label>
                  <Switch disabled={!editable} id="switch-score" checked={isScore} onCheckedChange={setIsScore} />
                </div>
              </div>

              {/* KHUNG 3: Khoa nào */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-[#21409A]" />
                  Khoa / Đơn vị
                </span>
                <Select disabled={!editable} value={department} onValueChange={setDepartment}>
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
                  Năm học
                </span>
                <Select disabled={!editable} value={academicYear} onValueChange={setAcademicYear}>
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
                  Đợt sáng kiến
                </span>
                <Select
                  value={selectedRoundId}
                  onValueChange={setSelectedRoundId}
                  disabled={!!existingInnovation?.innovationRoundResponse?.id}
                >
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
                  Tên sáng kiến <span className="text-red-500">*</span>
                </span>
                <Input
                  disabled={!editable}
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
          <Tabs id="sk-tabs" value={activeTab} onValueChange={setActiveTab} className="scroll-mt-24 space-y-4">
            <TabsList className="bg-slate-100 p-1 border border-slate-200 w-full sm:w-auto grid grid-cols-2 sm:grid-cols-4">
              <TabsTrigger value="overview" className="gap-1.5 text-xs font-medium">
                <Users className="h-3.5 w-3.5" />
                Tổng quan
              </TabsTrigger>
              <TabsTrigger value="forms" className="gap-1.5 text-xs font-medium">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Nội dung form
              </TabsTrigger>
              <TabsTrigger value="documents" className="gap-1.5 text-xs font-medium">
                <FileText className="h-3.5 w-3.5" />
                Tài liệu
              </TabsTrigger>
              <TabsTrigger value="reviews" className="gap-1.5 text-xs font-medium">
                <MessageSquare className="h-3.5 w-3.5" />
                Nhận xét đánh giá
              </TabsTrigger>
            </TabsList>

            {/* ── THẺ 1: TỔNG QUAN ────────────────────────────────────────────── */}
            <TabsContent value="overview" className="space-y-4 mt-0">
              {/* hai thẻ rộng bằng nhau, cao bằng nhau (theo thẻ cao hơn) */}
              <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-2">
                {/* Component 1 (Số người tham gia dạng thẻ: tên, mail, khoa) */}
                <div className="flex min-w-0 flex-col">
                  <Card className="flex h-full flex-col border border-slate-200 bg-white shadow-xs">
                    <CardHeader className="min-h-14 p-4 border-b border-slate-100 flex flex-row items-center justify-between gap-3 space-y-0">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        Danh sách người tham gia sáng kiến ({coInnovators.length + 1} người)
                      </CardTitle>
                      <Button
                        size="sm"
                        variant="soft"
                        disabled={!editable}
                        onClick={() => setShowAddCoModal((prev) => !prev)}
                        className="h-7 text-xs border-slate-300 text-[#21409A] hover:bg-blue-50"
                      >
                        <Plus className="mr-1 h-3.5 w-3.5" />
                        Thêm đồng tác giả
                      </Button>
                    </CardHeader>
                    <CardContent className="flex-1 p-4 space-y-3">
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
                              disabled={!editable}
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
                            {(existingInnovation?.authorName || user?.fullName)?.charAt(0) || "T"}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-bold text-slate-900">
                                {existingInnovation?.authorName || user?.fullName || "Giảng viên chủ nhiệm"}
                              </p>
                              <Badge className="bg-[#21409A]/10 text-[#21409A] border-0 text-xs">Tác giả chính</Badge>
                            </div>
                            <p className="text-xs text-slate-500">
                              Email: {existingInnovation?.authorEmail || user?.email || "Chưa cập nhật"} • Khoa:{" "}
                              {department}
                            </p>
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
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-slate-900">{co.coInnovatorFullName}</p>
                                <Badge variant="outline" className="text-xs text-slate-600">
                                  Đồng tác giả {idx + 1}
                                </Badge>
                              </div>
                              <p className="text-xs text-slate-500">
                                Email: {co.contactInfo || "Chưa cập nhật"} • Khoa:{" "}
                                {co.coInnovatorDepartmentName || department}
                              </p>
                            </div>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={!editable}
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
                <div className="flex min-w-0 flex-col">
                  <Card className="flex h-full flex-col border border-slate-200 bg-white shadow-xs">
                    <CardHeader className="min-h-14 p-4 border-b border-slate-100 flex flex-row items-center space-y-0">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        Thống kê hồ sơ sáng kiến
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col gap-4 p-4">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                        <div className="flex items-center gap-2.5">
                          <FileText className="h-5 w-5 text-blue-600" />
                          <div>
                            <p className="text-xs font-medium text-slate-500">Số tài liệu lưu trữ</p>
                            <p className="text-lg font-bold text-slate-900">{documents.data?.length ?? "\u2014"}</p>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-xs bg-white">
                          Word & PDF
                        </Badge>
                      </div>

                      {/* one row per council that reviewed it: faculty scores, school votes */}
                      {reviewsQuery.data?.length ? (
                        reviewsQuery.data.map((g) => (
                          <div
                            key={g.councilId}
                            className="flex items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-100"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Award
                                className={`h-5 w-5 shrink-0 ${g.level === "KHOA" ? "text-emerald-600" : "text-[#21409A]"}`}
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-slate-500">
                                  {g.level === "KHOA" ? "Phiếu chấm" : "Phiếu biểu quyết"}
                                </p>
                                <p className="text-lg font-bold text-slate-900">
                                  {g.submittedCount}/{g.eligibleCount} phiếu
                                </p>
                                <p className="text-xs text-slate-600">
                                  {g.level === "KHOA"
                                    ? g.averageScore != null
                                      ? `Điểm TB ${g.averageScore.toFixed(1)}đ · chuẩn ≥ ${g.passingScore}đ`
                                      : "Chưa có điểm"
                                    : `${g.yes} đồng ý · ${g.no} không đồng ý`}
                                </p>
                              </div>
                            </div>
                            <Badge
                              variant="outline"
                              className={`shrink-0 text-xs ${g.level === "KHOA" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-blue-50 text-[#21409A] border-blue-200"}`}
                            >
                              {g.level === "KHOA" ? "HĐ Khoa" : "HĐ Trường"}
                            </Badge>
                          </div>
                        ))
                      ) : (
                        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-100">
                          <Award className="h-5 w-5 text-slate-400" />
                          <p className="text-sm text-slate-600">
                            {reviewsQuery.isPending && !isNew ? "Đang tải đánh giá…" : "Chưa được hội đồng đánh giá"}
                          </p>
                        </div>
                      )}

                      <div className="mt-auto pt-2 border-t border-slate-100 space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500">Trạng thái hiện tại:</span>
                          {existingInnovation?.status ? (
                            <InnovationStatusBadge status={existingInnovation.status} />
                          ) : (
                            <span className="font-semibold text-slate-800">Bản nháp</span>
                          )}
                        </div>
                        {existingInnovation?.recognitionDecisionId && (
                          <div className="flex justify-between gap-2 text-xs">
                            <span className="text-slate-500">Quyết định công bố:</span>
                            <button
                              type="button"
                              className="text-right font-medium text-[#21409A] hover:underline"
                              onClick={() =>
                                recognitionApi
                                  .openFile(existingInnovation.recognitionDecisionId!)
                                  .catch((e) => toast.error(getErrorMessage(e, "Không mở được file PDF")))
                              }
                            >
                              {existingInnovation.recognitionDecisionNumber}
                              {existingInnovation.recognitionIssuedDate
                                ? ` · ${format(new Date(existingInnovation.recognitionIssuedDate), "dd/MM/yyyy")}`
                                : ""}
                            </button>
                          </div>
                        )}
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500">Thời gian tạo:</span>
                          <span className="text-slate-700">
                            {existingInnovation?.createdAt
                              ? format(new Date(existingInnovation.createdAt), "dd/MM/yyyy")
                              : "\u2014"}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
              {id && !isNew && existingInnovation && (
                <DuplicateCheckPanel innovationId={id} isDraft={existingInnovation.status === "DRAFT"} />
              )}
            </TabsContent>

            {/* ── THẺ 2: NỘI DUNG FORM (2 BIỂU MẪU DỌC A4) ─────────────────────── */}
            <TabsContent value="forms" className="min-w-0 space-y-4 mt-0">
              {id && <InnovationFormContent innovationId={id} />}
            </TabsContent>

            {/* ── THẺ 3: TÀI LIỆU (TẢI WORD, PDF, XEM TRỰC TIẾP TRÊN WEB) ──────── */}
            <TabsContent value="documents" className="space-y-4 mt-0">
              {id && <InnovationDocuments innovationId={id} editable={editable} />}
            </TabsContent>

            {/* ── THẺ 4: NHẬN XÉT ĐÁNH GIÁ CỦA HỘI ĐỒNG ───────────────────────── */}
            <TabsContent value="reviews" className="mt-0 space-y-4">
              {id ? (
                <InnovationReviews isScore={isScore} id={id} name={innovationName} roundId={selectedRoundId} />
              ) : (
                <p>Lưu sáng kiến để theo dõi đánh giá.</p>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
