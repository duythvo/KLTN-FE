import { useInnovationRoundDetail } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { EVALUATION_FIELDS, RATING_LABELS, readScoreContent } from "@/features/councils/scoring";
import { SchoolVoteDialog } from "@/features/councils/components/SchoolVoteDialog";
import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import { PageHeader } from "@/components/common/PageHeader";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { Pagination } from "@/components/common/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card,CardContent,CardHeader,CardTitle } from "@/components/ui/card";
import {
Dialog,
DialogContent,
DialogDescription,
DialogHeader,
DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
Select,
SelectContent,
SelectItem,
SelectTrigger,
SelectValue,
} from "@/components/ui/select";
import {
Table,
TableBody,
TableCell,
TableHead,
TableHeader,
TableRow,
} from "@/components/ui/table";
import { Tabs,TabsContent,TabsList,TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { COUNCIL_MESSAGES } from "@/constants/messages";
import { useAuth } from "@/context/AuthContext";
import { councilApi } from "@/features/councils/api";
import { ScoreDialog } from "@/features/councils/components/ScoreDialog";
import {
useAddCouncilMember,
useAssignInnovations,
useCompleteCouncil,
useCouncil,
useCouncilInnovations,
useRemoveCouncilMember,
} from "@/features/councils/hooks/useCouncils";
import { useInnovationOperationWindow } from "@/features/innovationRounds/hooks/useInnovationOperationWindow";
import { useUsers } from "@/features/users/hooks/useUsers";
import { canManageCouncil } from "@/lib/roleUtils";
import type { CouncilInnovationResponse,CouncilMemberResponse } from "@/services/council.types";
import { useMutation,useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
ArrowLeft,
Award,
Building2,
CheckCircle2,
Eye,
FileText,
Loader2,
Lock,
Plus,
Trash2,
UserPlus,
Users
} from "lucide-react";
import { useMemo,useState } from "react";
import { useNavigate,useParams } from "react-router-dom";
import { toast } from "sonner";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

export default function CouncilDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [confirmAction, confirmDialog] = useConfirmDialog();
  const cache = useQueryClient();
  const resultAction = useMutation({
    mutationFn: ({ innovationId, approved }: { innovationId: string; approved: boolean }) =>
      councilApi.makeDecision(id, innovationId, { decision: approved ? "APPROVED" : "REJECTED" }),
    onSuccess: () => {
      toast.success(COUNCIL_MESSAGES.resultSaved);
      cache.invalidateQueries();
    },
    onError: () => toast.error(COUNCIL_MESSAGES.resultFailed),
  });

  const [activeTab, setActiveTab] = useState("overview");

  // Council queries
  const { data: council, isLoading, isError, refetch: refetchCouncil } = useCouncil(id);
  const canManage = canManageCouncil(user, council);
  const {data:roundDetail}=useInnovationRoundDetail(council?.roundId);
  const passingScore=roundDetail?.innovationDecisionResponse?.passingScore ?? 80;
  const members: CouncilMemberResponse[] = useMemo(() => council?.members ?? [], [council?.members]);
  const { data: operationWindow } = useInnovationOperationWindow(council?.roundId);
  const scoringAllowed = !!operationWindow && (council?.reviewCouncilLevel === "KHOA"
    ? operationWindow.khoaScoringAllowed : operationWindow.truongScoringAllowed);
  const [innovationPage, setInnovationPage] = useState(0);
  const [innovationKeyword, setInnovationKeyword] = useState("");
  const innovationPageSize = 10;
  const {
    data: innovationsData,
    isLoading: isInnovationsLoading,
    refetch: refetchInnovations,
  } = useCouncilInnovations(id, { page: innovationPage, size: innovationPageSize, keyword: innovationKeyword || undefined });

  // Mutations
  const { mutate: assignInnovations, isPending: isAssigning } = useAssignInnovations(id);
  const { mutate: completeCouncil, isPending: isCompleting } = useCompleteCouncil(id);
  const { mutate: addMember, isPending: isAddingMember } = useAddCouncilMember(id);
  const { mutate: removeMember, isPending: isRemovingMember } = useRemoveCouncilMember(id);

  // Modals state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [innovationIdsInput, setInnovationIdsInput] = useState("");

  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState("UY_VIEN");

  const [scoreModalState, setScoreModalState] = useState<{
    open: boolean;
    innovationId: string;
    innovationName: string;
  }>({ open: false, innovationId: "", innovationName: "" });

  // Detail result modal for Item 3 (Kết quả hội đồng chi tiết từng thành viên)
  const [resultDetailModal, setResultDetailModal] = useState<{
    open: boolean;
    innovationId: string;
    innovationName: string;
    loading: boolean;
    scores: any[];
  }>({ open: false, innovationId: "", innovationName: "", loading: false, scores: [] });

  // Users for adding members - Chỉ lấy user đang hoạt động, không phải admin hệ thống và chưa thuộc hội đồng
  const { users = [], isLoading: isLoadingUsers } = useUsers({ page: 0, size: 500 });

  const userOptions = useMemo(() => {
    return (users || [])
      .filter((u) => u.isActive !== false)
      .filter(
        (u) =>
          !u.roles?.some(
            (r) => r.name === "ADMIN" || r.name === "QUAN_TRI_VIEN_HE_THONG"
          )
      )
      .filter((u) => !members.some((m) => m.userId === u.id))
      // HĐ cấp Khoa chỉ nhận thành viên cùng khoa (backend kiểm tra COUNCIL_MEMBER_DEPARTMENT_MISMATCH)
      .filter(
        (u) =>
          council?.reviewCouncilLevel !== "KHOA" ||
          !council?.departmentName ||
          !u.departmentName ||
          u.departmentName === council.departmentName
      )
      .map((u) => ({
        value: u.id,
        label: u.fullName || u.email || u.personalId || "Chưa đặt tên",
        sublabel: [u.personalId, u.email, u.departmentName].filter(Boolean).join(" • "),
        badge: u.departmentName || undefined,
      }));
  }, [users, members, council?.reviewCouncilLevel, council?.departmentName]);

  // Kiểm tra thành viên hiện tại có thuộc hội đồng này không để hiển thị quyền chấm điểm
  const isMemberOfCouncil = members.some((m) => m.userId === user?.id);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#21409A]" />
      </div>
    );
  }

  if (isError || !council) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-600">
          Không tìm thấy thông tin hội đồng hoặc bạn không có quyền truy cập.
        </div>
      </div>
    );
  }

  const isCompleted = council.status === "COMPLETED";
  const innovations: CouncilInnovationResponse[] = innovationsData?.content ?? [];

  // Chair member
  const chairMember = members.find((m) => m.role === "CHU_TICH");

  // Calculate scoring progress (Mục 1.4: Tiến độ chấm điểm)
  const totalInnovations = council.assignedInnovationsCount ?? innovationsData?.totalElements ?? 0;
  const progress = council.progress;
  const totalToScore = progress ? progress.passed + progress.rejected + progress.pending : 0;
  const scoredInnovations = progress ? progress.passed + progress.rejected : 0;
  const completionPercentage = totalToScore > 0 ? Math.round(scoredInnovations / totalToScore * 100) : 0;
  const progressSummary = (
    <Card className="border border-slate-200 bg-white shadow-xs">
      <CardHeader className="p-4 border-b border-slate-100">
        <CardTitle className="text-lg font-semibold text-slate-900">Tiến độ đánh giá{!isCompleted ? " (tạm tính)" : ""}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        {progress ? <>
          <div className="grid grid-cols-3 gap-4">
            <div><p className="text-sm text-slate-600">Đạt</p><p className="text-2xl font-semibold text-emerald-700">{progress.passed}</p></div>
            <div><p className="text-sm text-slate-600">Từ chối</p><p className="text-2xl font-semibold text-red-700">{progress.rejected}</p></div>
            <div><p className="text-sm text-slate-600">Chờ</p><p className="text-2xl font-semibold text-slate-900">{progress.pending}</p></div>
          </div>
          <p className="text-sm text-slate-600">{council.reviewCouncilLevel === "TRUONG" ? "Đã chốt biểu quyết" : "Đã chấm đủ"} {scoredInnovations}/{totalToScore} sáng kiến · {progress.trackingOnly} sáng kiến chỉ theo dõi</p>
          <Progress value={completionPercentage} className="h-2 bg-slate-100" />
        </> : <p role="status">Chưa có dữ liệu tiến độ.</p>}
      </CardContent>
    </Card>
  );
  const innovationToolbar = <DataTableToolbar searchPlaceholder="Tìm theo tên sáng kiến..."
    searchValue={innovationKeyword} onSearch={value => { setInnovationKeyword(value); setInnovationPage(0); }}
    hasActiveFilters={!!innovationKeyword} onReset={() => { setInnovationKeyword(""); setInnovationPage(0); }} />;
  const innovationPagination = <Pagination page={innovationPage} pageSize={innovationPageSize}
    totalElements={innovationsData?.totalElements ?? 0} totalPages={innovationsData?.totalPages ?? 0}
    onPageChange={setInnovationPage} disabled={isInnovationsLoading} />;

  // Handlers
  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ids = innovationIdsInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (ids.length === 0) {
      toast.error("Vui lòng nhập ít nhất 1 mã ID sáng kiến");
      return;
    }

    assignInnovations(ids, {
      onSuccess: () => {
        toast.success(COMMON_UI_MESSAGES.councilInnovationsAssigned);
        setInnovationIdsInput("");
        setShowAssignModal(false);
        refetchInnovations();
        refetchCouncil();
      },
      onError: (err: unknown) =>
        toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.councilInnovationsAssignFailed)),
    });
  };

  const handleAddMember = () => {
    if (!selectedUserId) {
      toast.error("Vui lòng chọn nhân sự để thêm vào hội đồng");
      return;
    }
    addMember(
      { userId: selectedUserId, role: selectedRole },
      {
        onSuccess: () => {
          toast.success(COMMON_UI_MESSAGES.councilMemberAdded);
          setSelectedUserId("");
          setShowAddMemberModal(false);
          refetchCouncil();
        },
        onError: (err: unknown) =>
          toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.councilMemberAddFailed)),
      }
    );
  };

  const handleRemoveMember = async (userId: string, fullName: string) => {
    if (
      await confirmAction({
        title: COMMON_UI_MESSAGES.councilMemberRemoveConfirmTitle,
        description: `Thành viên "${fullName}" sẽ bị gỡ khỏi hội đồng này.`,
        confirmText: "Gỡ",
      })
    ) {
      removeMember(userId, {
        onSuccess: () => {
          toast.success(COMMON_UI_MESSAGES.councilMemberRemoved);
          refetchCouncil();
        },
        onError: (err: unknown) =>
          toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.councilMemberRemoveFailed)),
      });
    }
  };

  const handleCompleteCouncil = async () => {
    if (
      await confirmAction({
        title: COMMON_UI_MESSAGES.councilCloseConfirmTitle,
        description: COMMON_UI_MESSAGES.councilCloseConfirmDescription,
        confirmText: "Đóng",
        destructive: false,
      })
    ) {
      completeCouncil(undefined, {
        onSuccess: () => {
          toast.success(COMMON_UI_MESSAGES.councilClosed);
          refetchCouncil();
        },
        onError: (err: unknown) =>
          toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.councilCloseFailed)),
      });
    }
  };

  // View detailed score breakdown for Item 3
  const handleOpenResultDetail = async (innovationId: string, innovationName: string) => {
    setResultDetailModal({
      open: true,
      innovationId,
      innovationName,
      loading: true,
      scores: [],
    });

    try {
      const res = await councilApi.getInnovationScores(council.id, innovationId);
      const rawScores = res.data?.result || [];

      // Map member details with scores
      const detailedScores = members.map((m) => {
        const foundScore = rawScores.find(
          (s: any) => s.councilMemberId === m.id || s.councilMemberName === m.fullName
        );
        const content = foundScore?.content || {};
        return {
          memberName: m.fullName,
          memberEmail: m.email || "—",
          role: m.role,
          actualScore: foundScore ? foundScore.actualScore : null,
          decision: content.decision || (foundScore?.actualScore >= passingScore ? "THONG_QUA" : "KHONG_THONG_QUA"),
          evaluation: readScoreContent(content),
          comment: content.comment || (foundScore ? "" : "Chưa có nhận xét"),
          hasViolation: content.hasViolation || false,
          violation: content.violation || null,
          evaluatedAt: foundScore ? foundScore.createdAt : null,
        };
      });

      setResultDetailModal({
        open: true,
        innovationId,
        innovationName,
        loading: false,
        scores: detailedScores,
      });
    } catch {
      toast.error(COMMON_UI_MESSAGES.councilResultDetailLoadFailed);
      setResultDetailModal((prev) => ({ ...prev, loading: false }));
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Top Bar & Actions ── */}
      <PageHeader
        breadcrumbs={[
          { label: "Hội đồng Thẩm định", href: "/councils" },
          { label: council.name },
        ]}
        title={council.name}
        badge={
          <div className="flex items-center gap-2">
            {council.code && (
              <Badge variant="outline" className="text-xs bg-slate-50">
                {council.code}
              </Badge>
            )}
            {isCompleted ? (
              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">
                <CheckCircle2 className="mr-1 h-3 w-3" /> Đã kết thúc
              </Badge>
            ) : (
              <Badge className="bg-blue-50 text-[#21409A] border-blue-200">
                Đang hoạt động
              </Badge>
            )}
          </div>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/councils")}
              className="h-8 px-2.5 text-xs text-slate-600 gap-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Quay lại
            </Button>
            {canManage && !isCompleted && (
              <>
                {council.reviewCouncilLevel !== "KHOA" && <Button
                  onClick={() => setShowAssignModal(true)}
                  disabled={!scoringAllowed || council.status === "CANCELLED"}
                  title={scoringAllowed ? undefined : "Ch? ???c ph?n c?ng trong giai ?o?n ch?m ?i?m ??ng c?p h?i ??ng"}
                  variant="outline"
                  size="sm"
                  className="text-xs border-[#21409A] text-[#21409A] hover:bg-blue-50 h-8"
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Phân công sáng kiến
                </Button>}
                <Button
                  onClick={handleCompleteCouncil}
                  disabled={isCompleting || council.status === "CANCELLED" || !progress || progress.pending > 0 || totalInnovations === 0}
                  size="sm"
                  className="bg-[#21409A] hover:bg-[#21409A]/90 text-white text-xs h-8"
                >
                  {isCompleting ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Lock className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Đóng Hội đồng
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* ── 4 Key Functional Tabs ── */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-slate-100 p-1 border border-slate-200 w-full sm:w-auto grid grid-cols-2 sm:grid-cols-4">
          <TabsTrigger value="overview" className="gap-1.5 text-xs font-medium">
            <Building2 className="h-3.5 w-3.5" />
            Tổng quan & Tiến độ
          </TabsTrigger>
          <TabsTrigger value="members" className="gap-1.5 text-xs font-medium">
            <Users className="h-3.5 w-3.5" />
            Thành viên ({members.length})
          </TabsTrigger>
          <TabsTrigger value="innovations" className="gap-1.5 text-xs font-medium">
            <FileText className="h-3.5 w-3.5" />
            Sáng kiến ({totalInnovations})
          </TabsTrigger>
          <TabsTrigger value="results" className="gap-1.5 text-xs font-medium">
            <Award className="h-3.5 w-3.5" />
            Kết quả thẩm định
          </TabsTrigger>
        </TabsList>

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* TỔNG QUAN & TIẾN ĐỘ CHẤM ĐIỂM                                       */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="overview" className="space-y-6 mt-0">
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="p-4 border-b border-slate-100">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">

                Thông tin cơ bản Hội đồng
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3 space-y-1">
                <span className="text-xs text-slate-500 font-medium">Đợt sáng kiến:</span>
                <p className="text-sm font-bold text-slate-900 line-clamp-1">
                  {council.roundName || "—"}
                </p>
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3 space-y-1">
                <span className="text-xs text-slate-500 font-medium">Khoa / Đơn vị:</span>
                <p className="text-sm font-bold text-slate-900 line-clamp-1">
                  {council.departmentName || "—"}
                </p>
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3 space-y-1">
                <span className="text-xs text-slate-500 font-medium">Thành viên:</span>
                <p className="text-sm font-bold text-slate-900">
                  {members.length} thành viên
                </p>
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3 space-y-1">
                <span className="text-xs text-slate-500 font-medium">Sáng kiến được gán:</span>
                <p className="text-sm font-bold text-[#21409A]">
                  {totalInnovations} sáng kiến
                </p>
              </div>
            </CardContent>
          </Card>

          {/* 1.1 Thông tin chi tiết */}
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="p-4 border-b border-slate-100">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">

                Thông tin chi tiết quản trị
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3 space-y-1">
                <span className="text-xs text-slate-500 font-medium">Ngày tạo:</span>
                <p className="text-sm font-semibold text-slate-900">
                  {council.createdAt
                    ? format(new Date(council.createdAt), "dd/MM/yyyy HH:mm", { locale: vi })
                    : "—"}
                </p>
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3 space-y-1">
                <span className="text-xs text-slate-500 font-medium">Chủ tịch hội đồng:</span>
                <p className="text-sm font-bold text-[#21409A] line-clamp-1">
                  {chairMember?.fullName || "Chưa bổ nhiệm Chủ tịch"}
                </p>
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3 space-y-1">
                <span className="text-xs text-slate-500 font-medium">Người tạo (Tên):</span>
                <p className="text-sm font-semibold text-slate-900 line-clamp-1">
                  {council.createdBy || "—"}
                </p>
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3 space-y-1">
                <span className="text-xs text-slate-500 font-medium">Lần cập nhật cuối:</span>
                <p className="text-sm font-semibold text-slate-900">
                  {council.updatedAt
                    ? format(new Date(council.updatedAt), "dd/MM/yyyy HH:mm", { locale: vi })
                    : "—"}
                </p>
              </div>
            </CardContent>
          </Card>

          {progressSummary}
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* MỤC 1.2 THÀNH VIÊN HỘI ĐỒNG (CÓ NÚT CHỈNH SỬA THÊM/BỚT)             */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="members" className="space-y-4 mt-0">
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">

                  Danh sách thành viên
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tối thiểu 3 thành viên: 1 Chủ tịch, 1 Thư ký, 1 Ủy viên
                </p>
              </div>

              {canManage && !isCompleted && (
                <Button
                  size="sm"
                  onClick={() => setShowAddMemberModal(true)}
                  className="bg-[#21409A] hover:bg-[#21409A]/90 text-white text-xs gap-1.5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Thêm thành viên
                </Button>
              )}
            </CardHeader>

            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                    <TableHead className="w-12 text-center text-sm font-semibold text-slate-700">STT</TableHead>
                    <TableHead className="text-sm font-semibold text-slate-700">Tên thành viên</TableHead>
                    <TableHead className="text-sm font-semibold text-slate-700">Email</TableHead>
                    <TableHead className="text-sm font-semibold text-slate-700">Vai trò trong HĐ</TableHead>
                    {canManage && !isCompleted && (
                      <TableHead className="text-right text-sm font-semibold text-slate-700 pr-4">
                        Chỉnh sửa
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((m, idx) => (
                    <TableRow key={m.userId || idx} className="hover:bg-slate-50/60">
                      <TableCell className="text-center text-sm font-medium text-slate-500">
                        {idx + 1}
                      </TableCell>
                      <TableCell className="font-semibold text-slate-900 text-sm">
                        {m.fullName}
                      </TableCell>
                      <TableCell className="text-sm text-slate-500">
                        {m.email || `${m.userId.slice(0, 8)}@iuh.edu.vn`}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            m.role === "CHU_TICH"
                              ? "bg-purple-50 text-purple-700 border-purple-200"
                              : m.role === "THU_KY"
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : "bg-slate-100 text-slate-700 border-slate-200"
                          }
                        >
                          {m.role === "CHU_TICH"
                            ? "Chủ tịch"
                            : m.role === "THU_KY"
                            ? "Thư ký"
                            : "Ủy viên"}
                        </Badge>
                      </TableCell>
                      {canManage && !isCompleted && (
                        <TableCell className="text-right pr-4">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleRemoveMember(m.userId, m.fullName)}
                            disabled={isRemovingMember}
                            className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Xóa thành viên khỏi hội đồng"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* MỤC 1.3 SÁNG KIẾN CÓ CHẤM ĐIỂM                                      */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="innovations" className="space-y-4 mt-0">
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">

                  Sáng kiến cần thẩm định
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bao gồm sáng kiến có chấm điểm và sáng kiến chỉ theo dõi
                </p>
              </div>

              {canManage && !isCompleted && council.reviewCouncilLevel !== "KHOA" && (
                <Button
                  size="sm"
                  onClick={() => setShowAssignModal(true)}
                  disabled={!scoringAllowed || council.status === "CANCELLED"}
                  title={scoringAllowed ? undefined : "Ch? ???c ph?n c?ng trong giai ?o?n ch?m ?i?m ??ng c?p h?i ??ng"}
                  className="bg-[#21409A] hover:bg-[#21409A]/90 text-white text-xs gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Phân công thêm sáng kiến
                </Button>
              )}
            </CardHeader>

            <CardContent className="p-0">
              {innovationToolbar}
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                    <TableHead className="w-12 text-center text-sm font-semibold text-slate-700">STT</TableHead>
                    <TableHead className="text-sm font-semibold text-slate-700">Tên sáng kiến</TableHead>
                    <TableHead className="text-sm font-semibold text-slate-700">Tác giả chính</TableHead>
                    <TableHead className="text-sm font-semibold text-slate-700">Trạng thái của sáng kiến</TableHead>
                    <TableHead className="text-center text-sm font-semibold text-slate-700">Tiến độ chấm</TableHead>
                    <TableHead className="text-center text-sm font-semibold text-slate-700">Điểm trung bình</TableHead>
                    <TableHead className="text-right text-sm font-semibold text-slate-700 pr-4">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isInnovationsLoading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={7} className="py-4 text-center">
                          <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : innovations.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                        Chưa có sáng kiến nào được phân công vào hội đồng này
                      </TableCell>
                    </TableRow>
                  ) : (
                    innovations.map((item, idx) => {
                      const avg = item.averageScore ?? item.avgScore ?? 0;
                      const targetInnId = item.innovationId || item.id;
                      return (
                        <TableRow key={item.id} className="hover:bg-slate-50/60">
                          <TableCell className="text-center text-sm font-medium text-slate-500">
                            {innovationPage * innovationPageSize + idx + 1}
                          </TableCell>
                          <TableCell className="font-semibold text-slate-900 text-sm max-w-xs">
                            <div className="flex flex-col items-start gap-1">
                              <span>{item.innovationName}</span>
                              <InnovationIndicators isScore={item.isScore} coAuthorCount={item.coAuthorCount ?? item.coInnovations?.length ?? 0} />
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-slate-600">
                            {item.authorName || "Giảng viên hướng dẫn"}
                          </TableCell>
                          <TableCell>
                            {item.isScore ? <InnovationStatusBadge status={item.status} /> : <span className="text-sm text-slate-600">Chỉ theo dõi</span>}
                          </TableCell>
                          <TableCell className="text-center text-sm">
                            {council.reviewCouncilLevel === "TRUONG" ? "Xem phiếu biểu quyết" : item.isScore ? <><span className="font-bold text-[#21409A]">{item.scoreCount ?? 0}</span> / {item.eligibleMemberCount ?? 0} thành viên đủ điều kiện</> : "—"}
                          </TableCell>
                          <TableCell className="text-center text-sm">
                            {item.isScore && (item.scoreCount ?? 0) > 0 ? (
                              <span className={`font-bold ${avg >= passingScore ? "text-emerald-600" : "text-amber-600"}`}>
                                {avg.toFixed(1)} đ
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right pr-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => navigate(`/innovations/${targetInnId}`)}
                                className="h-7 text-xs text-[#21409A] hover:bg-blue-50"
                              >
                                <Eye className="mr-1 h-3.5 w-3.5" />
                                Xem
                              </Button>
                              {item.isScore && !isCompleted && council.status !== "CANCELLED" && isMemberOfCouncil && (
                                <Button
                                  size="sm"
                                  disabled={council.reviewCouncilLevel !== "TRUONG" && (!scoringAllowed || !item.canScore)}
                                   title={council.reviewCouncilLevel === "TRUONG" ? "Xem phiếu và quyền biểu quyết" : !item.canScore ? "Tác giả và đồng tác giả không được tự chấm" : scoringAllowed ? "Chấm điểm sáng kiến" : "Ngoài thời gian chấm điểm"}
                                  onClick={() =>
                                    setScoreModalState({
                                      open: true,
                                      innovationId: targetInnId,
                                      innovationName: item.innovationName,
                                    })
                                  }
                                  className="h-7 text-xs bg-[#21409A] text-white hover:bg-[#21409A]/90"
                                >
                                  <Award className="mr-1 h-3.5 w-3.5" />
                                   {council.reviewCouncilLevel === "TRUONG" ? item.schoolVote?.canVote ? "Biểu quyết" : "Xem phiếu" : item.ownScoreId ? "Sửa phiếu" : "Chấm"}
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
              {innovationPagination}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* MỤC 3: KẾT QUẢ HỘI ĐỒNG (BẢNG CHI TIẾT TỪNG THÀNH VIÊN)              */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="results" className="space-y-6 mt-0">
          {/* Thống kê kết quả */}
          {progressSummary}

          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">

                  Bảng tổng hợp Kết quả Thẩm định Sáng kiến
                </CardTitle>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {innovationToolbar}
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                    <TableHead className="w-12 text-center text-sm font-semibold text-slate-700">STT</TableHead>
                    <TableHead className="text-sm font-semibold text-slate-700">Tên sáng kiến</TableHead>
                    <TableHead className="text-sm font-semibold text-slate-700">Tác giả</TableHead>
                    <TableHead className="text-center text-sm font-semibold text-slate-700">Lượt chấm</TableHead>
                    <TableHead className="text-center text-sm font-semibold text-slate-700">Điểm TB (Chuẩn ≥ {passingScore}đ)</TableHead>
                    <TableHead className="text-center text-sm font-semibold text-slate-700">Kết luận</TableHead>
                    <TableHead className="text-right text-sm font-semibold text-slate-700 pr-4">Hành động</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {innovations.map((item, idx) => {
                    const avg = item.averageScore ?? item.avgScore ?? 0;
                    const targetInnId = item.innovationId || item.id;
                    const isPassed = avg >= passingScore;

                    return (
                      <TableRow key={item.id} className="hover:bg-slate-50/60">
                        <TableCell className="text-center text-sm font-medium text-slate-500">
                          {innovationPage * innovationPageSize + idx + 1}
                        </TableCell>
                        <TableCell className="font-semibold text-slate-900 text-sm max-w-sm">
                          <div className="flex flex-col items-start gap-1">
                            <span>{item.innovationName}</span>
                            <InnovationIndicators isScore={item.isScore} coAuthorCount={item.coAuthorCount ?? item.coInnovations?.length ?? 0} />
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {item.authorName || "Giảng viên"}
                        </TableCell>
                        <TableCell className="text-center text-sm">
                          {council.reviewCouncilLevel === "TRUONG" ? "Biểu quyết >50%" : item.isScore ? `${item.scoreCount ?? 0} / ${item.eligibleMemberCount ?? 0} phiếu` : "Chỉ theo dõi"}
                        </TableCell>
                        <TableCell className="text-center text-sm">
                          {item.isScore && (item.scoreCount ?? 0) > 0 ? (
                            <span className={`font-extrabold text-sm ${isPassed ? "text-emerald-600" : "text-amber-600"}`}>
                              {avg.toFixed(1)} đ
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {!item.isScore ? <span className="text-sm text-slate-600">Chỉ theo dõi</span> : isCompleted || council.reviewCouncilLevel === "TRUONG" ? <InnovationStatusBadge status={item.status} /> : <span className="text-sm">{(item.eligibleMemberCount ?? 0) > 0 && (item.scoreCount ?? 0) >= (item.eligibleMemberCount ?? 0) ? isPassed ? "Đạt (tạm tính)" : "Từ chối (tạm tính)" : "Chờ"}</span>}
                        </TableCell>
                        <TableCell className="text-right pr-4">
                          <div className="flex flex-wrap justify-end gap-2">
                          {canManage && council.reviewCouncilLevel === "KHOA" && isCompleted && ["PENDING_KHOA_REVIEW", "PENDING_TRUONG_REVIEW"].includes(item.status) && <Button size="sm" disabled={resultAction.isPending || !(item.scoreCount ?? 0)}
                            onClick={() => resultAction.mutate({ innovationId: targetInnId, approved: isPassed })}>Xác nhận kết quả</Button>}

                          {item.isScore && <Button
                            size="sm"
                            variant="outline"
                            onClick={() => council.reviewCouncilLevel === "TRUONG" ? setScoreModalState({ open: true, innovationId: targetInnId, innovationName: item.innovationName }) : handleOpenResultDetail(targetInnId, item.innovationName)}
                            className="h-7 text-xs border-[#21409A] text-[#21409A] hover:bg-blue-50"
                          >
                            Xem chi tiết →
                          </Button>}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {innovationPagination}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ══════════════════════════════════════════════════════════════════ */}
      {/* MODAL CHI TIẾT KẾT QUẢ CHẤM TỪNG THÀNH VIÊN                         */}
      {/* (Thành viên, vai trò, điểm, quyết định, nhận xét, vi phạm, thời gian)*/}
      {/* ══════════════════════════════════════════════════════════════════ */}
      <Dialog
        open={resultDetailModal.open}
        onOpenChange={(open) => setResultDetailModal((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-[#21409A] text-base font-bold flex items-center gap-2">
              <Award className="h-5 w-5" />
              Chi tiết Phiếu Chấm điểm của từng Thành viên Hội đồng
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Sáng kiến: <span className="font-semibold text-slate-800">{resultDetailModal.innovationName}</span>
            </DialogDescription>
          </DialogHeader>

          <div className="pt-2">
            {resultDetailModal.loading ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-[#21409A]" />
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead className="text-sm font-semibold text-slate-700">Thành viên</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-700">Vai trò</TableHead>
                      <TableHead className="text-center text-sm font-semibold text-slate-700">Điểm</TableHead>
                      <TableHead className="text-center text-sm font-semibold text-slate-700">Quyết định</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-700 min-w-[180px]">Nhận xét, đánh giá</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-700">Vi phạm</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-700">Thời gian</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {resultDetailModal.scores.map((sc, idx) => (
                      <TableRow key={idx} className="hover:bg-slate-50/60">
                        <TableCell className="font-semibold text-slate-900 text-sm">
                          {sc.memberName}
                        </TableCell>
                        <TableCell className="text-sm text-slate-500">
                          {sc.role === "CHU_TICH"
                            ? "Chủ tịch"
                            : sc.role === "THU_KY"
                            ? "Thư ký"
                            : "Ủy viên"}
                        </TableCell>
                        <TableCell className="text-center font-extrabold text-sm text-[#21409A]">
                          {sc.actualScore !== null ? `${sc.actualScore}đ` : "—"}
                        </TableCell>
                        <TableCell className="text-center">
                          {sc.decision === "THONG_QUA" ? (
                            <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                              Thông qua
                            </Badge>
                          ) : sc.actualScore !== null ? (
                            <Badge className="bg-red-50 text-red-700 border-red-200 text-xs">
                              Không thông qua
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs text-slate-400">
                              Chưa chấm
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-slate-700 leading-snug">
                          {sc.evaluation.strengths ? (
                            <dl className="space-y-1">
                              {sc.evaluation.rating && <dd><span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${RATING_LABELS[sc.evaluation.rating as keyof typeof RATING_LABELS].className}`}>{RATING_LABELS[sc.evaluation.rating as keyof typeof RATING_LABELS].label}</span></dd>}
                              {EVALUATION_FIELDS.map(field => <div key={field.key}><dt className="inline font-medium text-slate-900">{field.label}: </dt><dd className="inline whitespace-pre-wrap">{sc.evaluation[field.key]}</dd></div>)}
                            </dl>
                          ) : (sc.comment || "—")}
                        </TableCell>
                        <TableCell className="text-sm">
                          {sc.hasViolation ? (
                            <span className="text-red-600 font-semibold">{sc.violation}</span>
                          ) : (
                            <span className="text-slate-400">Không vi phạm</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-slate-400 whitespace-nowrap">
                          {sc.evaluatedAt
                            ? format(new Date(sc.evaluatedAt), "dd/MM/yyyy HH:mm")
                            : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Modal Thêm Thành viên ── */}
      <Dialog open={showAddMemberModal} onOpenChange={setShowAddMemberModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#21409A]">Thêm Thành viên vào Hội đồng</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Chọn giảng viên / nhân sự</Label>
              <SearchableSelect
                value={selectedUserId}
                onChange={setSelectedUserId}
                options={userOptions}
                placeholder="-- Tìm và chọn nhân sự --"
                searchPlaceholder="Tìm theo họ tên, email, mã số..."
                emptyMessage="Không tìm thấy nhân sự phù hợp"
                clearable={true}
                isLoading={isLoadingUsers}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Vai trò trong hội đồng</Label>
              <Select value={selectedRole} onValueChange={setSelectedRole}>
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="Chọn vai trò" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UY_VIEN" className="text-xs">Ủy viên hội đồng</SelectItem>
                  <SelectItem value="THU_KY" className="text-xs">Thư ký hội đồng</SelectItem>
                  <SelectItem value="CHU_TICH" className="text-xs">Chủ tịch hội đồng</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button size="sm" variant="outline" onClick={() => setShowAddMemberModal(false)}>
                Hủy
              </Button>
              <Button
                size="sm"
                onClick={handleAddMember}
                disabled={isAddingMember}
                className="bg-[#21409A] text-white"
              >
                {isAddingMember && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Xác nhận thêm
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Modal Phân công Sáng kiến ── */}
      <Dialog open={showAssignModal} onOpenChange={setShowAssignModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#21409A]">Phân công Sáng kiến vào Hội đồng</DialogTitle>
            <DialogDescription className="text-xs">
              Nhập mã ID sáng kiến (mỗi ID trên một dòng hoặc phân tách bởi dấu phẩy).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignSubmit} className="space-y-4 pt-2">
            <Textarea
              rows={4}
              placeholder="Nhập ID sáng kiến..."
              value={innovationIdsInput}
              onChange={(e) => setInnovationIdsInput(e.target.value)}
              className="text-xs"
            />
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button type="button" size="sm" variant="outline" onClick={() => setShowAssignModal(false)}>
                Hủy
              </Button>
              <Button type="submit" size="sm" disabled={isAssigning || !scoringAllowed} className="bg-[#21409A] text-white">
                {isAssigning && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Xác nhận phân công
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Score Dialog ── */}
      {council.reviewCouncilLevel === "TRUONG" ? scoreModalState.open && <SchoolVoteDialog councilId={id}
        innovationId={scoreModalState.innovationId} name={scoreModalState.innovationName}
        onClose={() => setScoreModalState(prev => ({ ...prev, open: false }))} /> : <ScoreDialog
        open={scoreModalState.open}
        onOpenChange={(open) => setScoreModalState((prev) => ({ ...prev, open }))}
        councilId={id}
        roundId={council.roundId}
        reviewCouncilLevel={council.reviewCouncilLevel}
        innovationId={scoreModalState.innovationId}
        innovationName={scoreModalState.innovationName}
        onSuccess={() => {
          refetchInnovations();
          refetchCouncil();
        }}
      />}
      {confirmDialog}
    </div>
  );
}
