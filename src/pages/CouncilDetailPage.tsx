import { PageLoading } from "@/components/common/PageLoading";
import { TableDeleteButton } from "@/components/common/TableActions";
import { COUNCIL_RESULT, councilStatusOf } from "@/constants/labels";
import { HelpHint } from "@/components/common/HelpHint";
import { pageCrumbs } from "@/constants/navigation";
import { useInnovationRoundDetail } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { memberRoleLabel, memberScoreSheets } from "@/features/councils/scoring";
import { SchoolVoteDialog } from "@/features/councils/components/SchoolVoteDialog";
import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import { PageHeader } from "@/components/common/PageHeader";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { Pagination } from "@/components/common/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { MultiSelectList } from "@/components/ui/multi-select";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { COUNCIL_MESSAGES } from "@/constants/messages";
import { useAuth } from "@/context/AuthContext";
import { councilApi } from "@/features/councils/api";
import { ScoreDialog } from "@/features/councils/components/ScoreDialog";
import { DeviationPanel } from "@/features/councils/components/DeviationPanel";
import { AssignInnovationsDialog } from "@/features/councils/components/AssignInnovationsDialog";
import {
  useAddCouncilMember,
  useCompleteCouncil,
  useCouncil,
  useCouncilInnovations,
  useRemoveCouncilMember,
} from "@/features/councils/hooks/useCouncils";
import { useInnovationOperationWindow } from "@/features/innovationRounds/hooks/useInnovationOperationWindow";
import { useUsers } from "@/features/users/hooks/useUsers";
import { canManageCouncil } from "@/lib/roleUtils";
import type {
  CouncilInnovationResponse,
  CouncilMemberResponse,
  CouncilScoreResponse,
  SchoolVoteSummary,
} from "@/services/council.types";
import type { InnovationStatus } from "@/services/innovation.types";
import { INNOVATION_STATUS_CONFIG } from "@/features/innovations/status";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { councilKeys } from "@/features/councils/hooks/useCouncils";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  AlertTriangle,
  Award,
  Shuffle,
  ArrowRightLeft,
  RotateCcw,
  Building2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  Loader2,
  Lock,
  UserPlus,
  Users,
} from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

const ALL_STATUSES = "ALL";
const FACULTY_STATUSES: InnovationStatus[] = [
  "PENDING_KHOA_REVIEW",
  "KHOA_APPROVED",
  "KHOA_REJECTED",
  "PENDING_TRUONG_REVIEW",
  "TRUONG_APPROVED",
  "TRUONG_REJECTED",
  "FINAL_APPROVED",
];
const SCHOOL_STATUSES: InnovationStatus[] = [
  "PENDING_TRUONG_REVIEW",
  "TRUONG_APPROVED",
  "TRUONG_REJECTED",
  "FINAL_APPROVED",
];

/** Phiếu biểu quyết hội đồng Trường dạng "đồng ý / không đồng ý / chưa bỏ phiếu". */
function VoteTally({ vote }: { vote?: SchoolVoteSummary | null }) {
  if (!vote) return <span className="text-slate-400">—</span>;
  return (
    <span
      className="whitespace-nowrap text-base font-bold tabular-nums"
      aria-label={`${vote.yes} đồng ý, ${vote.no} không đồng ý, ${vote.pending} chưa bỏ phiếu`}
    >
      <span className="text-emerald-600" title="Đồng ý">
        {vote.yes}
      </span>
      <span className="px-1 text-slate-300">/</span>
      <span className="text-red-600" title="Không đồng ý">
        {vote.no}
      </span>
      <span className="px-1 text-slate-300">/</span>
      <span className="text-slate-500" title="Chưa bỏ phiếu">
        {vote.pending}
      </span>
    </span>
  );
}

/** Trang chi tiết hội đồng: thành viên, sáng kiến, tiến độ, phiếu lệch, kết quả. */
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

  // Truy vấn của hội đồng
  const { data: council, isLoading, isError, refetch: refetchCouncil } = useCouncil(id);
  const canManage = canManageCouncil(user, council);
  // số phiếu lệch chờ xử lý (cùng query với DeviationPanel)
  const deviations = useQuery({
    queryKey: [...councilKeys.all, "deviations", id],
    queryFn: async () => (await councilApi.getDeviations(id)).data.result,
    enabled: !!council && canManage,
  });
  // hội đồng khác cùng cấp / đợt (/ khoa) còn hoạt động — đích để chuyển tay từng bài
  const siblings = useQuery({
    queryKey: [...councilKeys.all, "siblings", id],
    queryFn: async () =>
      (
        await councilApi.getAll({
          level: council!.reviewCouncilLevel,
          roundId: council!.roundId,
          departmentId: council!.reviewCouncilLevel === "KHOA" ? council!.departmentId : undefined,
          page: 0,
          size: 100,
        })
      ).data.result.content.filter((c) => c.id !== id && (c.status === "NEW" || c.status === "IN_PROGRESS")),
    enabled: !!council && canManage && !!council.roundId,
  });
  const [showAssign, setShowAssign] = useState(false);
  // bài đã nộp chưa có hội đồng cùng cấp (vd. nộp trễ sau khi lập hội đồng) — đưa vào bằng "Thêm sáng kiến"
  const waiting = useQuery({
    queryKey: ["councils", "assignable", id],
    queryFn: async () => (await councilApi.assignable(id)).data.result ?? [],
    enabled: !!council && canManage && council.status !== "COMPLETED" && council.status !== "CANCELLED",
  });
  const waitingCount = waiting.data?.length ?? 0;
  const moveInnovation = useMutation({
    mutationFn: ({ innovationId, targetId }: { innovationId: string; targetId: string; authorInTarget?: boolean }) =>
      councilApi.moveInnovation(id, innovationId, targetId),
    onSuccess: (_res, v) => {
      if (v.authorInTarget) toast.warning("Đã chuyển — hội đồng nhận có tác giả của bài (tác giả vẫn được chấm)");
      else toast.success("Đã chuyển sáng kiến");
      cache.invalidateQueries();
    },
    onError: (error) => toast.error(getErrorMessage(error, "Không thể chuyển sáng kiến")),
  });
  const pendingDeviationCount =
    deviations.data?.sheets.filter((s) => s.status === "FLAGGED" || s.status === "RESCORE_REQUESTED").length ?? 0;
  const { data: roundDetail } = useInnovationRoundDetail(council?.roundId);
  const passingScore = roundDetail?.innovationDecisionResponse?.passingScore ?? 80;
  const members: CouncilMemberResponse[] = useMemo(() => council?.members ?? [], [council?.members]);
  const { data: operationWindow } = useInnovationOperationWindow(council?.roundId);
  const scoringAllowed =
    !!operationWindow &&
    (council?.reviewCouncilLevel === "KHOA"
      ? operationWindow.khoaScoringAllowed
      : operationWindow.truongScoringAllowed);
  const [innovationPage, setInnovationPage] = useState(0);
  const [innovationKeyword, setInnovationKeyword] = useState("");
  const [innovationStatus, setInnovationStatus] = useState(ALL_STATUSES);
  const innovationPageSize = 10;
  const {
    data: innovationsData,
    isLoading: isInnovationsLoading,
    refetch: refetchInnovations,
  } = useCouncilInnovations(id, {
    page: innovationPage,
    size: innovationPageSize,
    keyword: innovationKeyword || undefined,
    status: innovationStatus === ALL_STATUSES ? undefined : innovationStatus,
  });

  // Thay đổi dữ liệu
  const { mutate: completeCouncil, isPending: isCompleting } = useCompleteCouncil(id);
  const { mutateAsync: addMemberAsync, isPending: isAddingMember } = useAddCouncilMember(id);
  const { mutate: removeMember, isPending: isRemovingMember } = useRemoveCouncilMember(id);

  // Trạng thái các hộp thoại

  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [selectedRole, setSelectedRole] = useState("UY_VIEN");

  const [scoreModalState, setScoreModalState] = useState<{
    open: boolean;
    innovationId: string;
    innovationName: string;
    rescoreReason?: string | null;
  }>({ open: false, innovationId: "", innovationName: "" });

  // Member scores listed under the result row ("Xem chi tiết"); full sheets live on their own page
  const [expandedResult, setExpandedResult] = useState<{
    innovationId: string;
    loading: boolean;
    scores: CouncilScoreResponse[];
  } | null>(null);

  // Users for adding members - Chỉ lấy user đang hoạt động, không phải admin hệ thống và chưa thuộc hội đồng
  const { users = [], isLoading: isLoadingUsers } = useUsers({ page: 0, size: 500 });

  const userOptions = useMemo(() => {
    return (
      (users || [])
        .filter((u) => u.isActive !== false)
        // mọi giảng viên, kể cả kiêm chức vụ quản trị và người lập hội đồng (2026-12-14; backend kiểm tra lại)
        .filter((u) => u.roles?.some((r) => r.name === "GIANG_VIEN"))
        .filter((u) => !members.some((m) => m.userId === u.id))
        // HĐ cấp Khoa chỉ nhận thành viên cùng khoa (backend kiểm tra COUNCIL_MEMBER_DEPARTMENT_MISMATCH)
        .filter(
          (u) =>
            council?.reviewCouncilLevel !== "KHOA" ||
            !council?.departmentName ||
            !u.departmentName ||
            u.departmentName === council?.departmentName,
        )
        .map((u) => ({
          value: u.id,
          label: u.fullName || u.email || u.personalId || "Chưa đặt tên",
          sublabel: [u.personalId, u.email, u.departmentName].filter(Boolean).join(" • "),
          badge: u.departmentName || undefined,
        }))
    );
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
  // Từ 2026-12-08 Hội đồng Trường chấm điểm như Khoa; chỉ hội đồng Trường đã có phiếu bầu cũ còn biểu quyết
  const voting = council.reviewCouncilLevel === "TRUONG" && innovations.some((item) => !!item.schoolVote);
  const pendingStatus = council.reviewCouncilLevel === "TRUONG" ? "PENDING_TRUONG_REVIEW" : "PENDING_KHOA_REVIEW";

  // Thành viên là chủ tịch
  const chairMember = members.find((m) => m.role === "CHU_TICH");

  // Calculate scoring progress (Mục 1.4: Tiến độ chấm điểm)
  const totalInnovations = council.assignedInnovationsCount ?? innovationsData?.totalElements ?? 0;
  const progress = council.progress;
  const totalToScore = progress ? progress.passed + progress.rejected + progress.pending : 0;
  const scoredInnovations = progress ? progress.passed + progress.rejected : 0;
  const completionPercentage = totalToScore > 0 ? Math.round((scoredInnovations / totalToScore) * 100) : 0;
  const progressSummary = (
    <Card className="border border-slate-200 bg-white shadow-xs">
      <CardHeader className="p-4 border-b border-slate-100">
        <CardTitle className="text-lg font-semibold">Tiến độ đánh giá{!isCompleted ? " (tạm tính)" : ""}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        {progress ? (
          <>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-slate-600">{COUNCIL_RESULT.PASSED}</p>
                <p className="text-2xl font-semibold text-emerald-700">{progress.passed}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">{COUNCIL_RESULT.FAILED}</p>
                <p className="text-2xl font-semibold text-red-700">{progress.rejected}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">{COUNCIL_RESULT.PENDING}</p>
                <p className="text-2xl font-semibold text-slate-900">{progress.pending}</p>
              </div>
            </div>
            <p className="text-sm text-slate-600">
              {voting ? "Đã chốt biểu quyết" : "Đã chấm đủ"} {scoredInnovations}/{totalToScore} sáng kiến ·{" "}
              {progress.trackingOnly} sáng kiến chỉ theo dõi
            </p>
            <Progress value={completionPercentage} className="h-2 bg-slate-100" />
          </>
        ) : (
          <p role="status">Chưa có dữ liệu tiến độ.</p>
        )}
      </CardContent>
    </Card>
  );
  const innovationToolbar = (
    <DataTableToolbar
      searchPlaceholder="Tìm theo tên sáng kiến..."
      searchValue={innovationKeyword}
      onSearch={(value) => {
        setInnovationKeyword(value);
        setInnovationPage(0);
      }}
      hasActiveFilters={!!innovationKeyword || innovationStatus !== ALL_STATUSES}
      onReset={() => {
        setInnovationKeyword("");
        setInnovationStatus(ALL_STATUSES);
        setInnovationPage(0);
      }}
      filters={
        <Select
          value={innovationStatus}
          onValueChange={(value) => {
            setInnovationStatus(value);
            setInnovationPage(0);
          }}
        >
          <SelectTrigger className="h-9 w-full bg-white text-xs sm:w-56" aria-label="Trạng thái sáng kiến">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STATUSES} className="text-xs">
              Tất cả trạng thái
            </SelectItem>
            {(council.reviewCouncilLevel === "TRUONG" ? SCHOOL_STATUSES : FACULTY_STATUSES).map((status) => (
              <SelectItem key={status} value={status} className="text-xs">
                {INNOVATION_STATUS_CONFIG[status].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    />
  );
  const innovationPagination = (
    <Pagination
      page={innovationPage}
      pageSize={innovationPageSize}
      totalElements={innovationsData?.totalElements ?? 0}
      totalPages={innovationsData?.totalPages ?? 0}
      onPageChange={setInnovationPage}
      disabled={isInnovationsLoading}
    />
  );

  // Xử lý sự kiện
  // thêm nhiều người một lần; chọn 1 người thì dùng vai trò đã chọn, nhiều người thì đều là Ủy viên (đổi vai trò sau)
  const handleAddMember = async () => {
    const ids = [...selectedUserIds];
    if (!ids.length) {
      toast.error("Vui lòng chọn nhân sự để thêm vào hội đồng");
      return;
    }
    const failed: string[] = [];
    for (const userId of ids) {
      try {
        await addMemberAsync({ userId, role: ids.length === 1 ? selectedRole : "UY_VIEN" });
      } catch (err) {
        failed.push(
          `${userOptions.find((o) => o.value === userId)?.label ?? userId}: ${getErrorMessage(err, COMMON_UI_MESSAGES.councilMemberAddFailed)}`,
        );
      }
    }
    if (failed.length < ids.length)
      toast.success(`${COMMON_UI_MESSAGES.councilMemberAdded} (${ids.length - failed.length})`);
    if (failed.length) toast.error(failed.join("; "), { duration: 10000 });
    setSelectedUserIds(new Set());
    if (!failed.length) setShowAddMemberModal(false);
    refetchCouncil();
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
        onError: (err: unknown) => toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.councilMemberRemoveFailed)),
      });
    }
  };

  const distribute = async () => {
    if (!council.roundId) return;
    const ok = await confirmAction({
      title: "Chia lại sáng kiến?",
      description: `Bài chưa ai chấm sẽ được chia lại đều giữa các hội đồng cấp ${council.reviewCouncilLevel === "TRUONG" ? "Trường" : "Khoa"}, tránh hội đồng có tác giả.`,
      confirmText: "Chia lại",
      destructive: false,
    });
    if (!ok) return;
    try {
      const res = await councilApi.distribute({
        level: council.reviewCouncilLevel,
        roundId: council.roundId,
        departmentId: council.departmentId,
        rebalance: true,
      });
      const r = res.data.result;
      toast.success(`Đã gán ${r.assigned} sáng kiến, chuyển ${r.moved} sáng kiến giữa các hội đồng.`);
      r.warnings.slice(0, 3).forEach((w) => toast.warning(w));
      cache.invalidateQueries();
    } catch (error) {
      toast.error(getErrorMessage(error, "Không phân bổ được sáng kiến."));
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
        onError: (err: unknown) => toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.councilCloseFailed)),
      });
    }
  };

  const toggleResultDetail = async (innovationId: string) => {
    if (expandedResult?.innovationId === innovationId) return setExpandedResult(null);
    setExpandedResult({ innovationId, loading: true, scores: [] });
    try {
      const res = await councilApi.getInnovationScores(council.id, innovationId);
      setExpandedResult((prev) =>
        prev?.innovationId === innovationId ? { innovationId, loading: false, scores: res.data?.result ?? [] } : prev,
      );
    } catch {
      toast.error(COMMON_UI_MESSAGES.councilResultDetailLoadFailed);
      setExpandedResult(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* ── Top Bar & Actions ── */}
      <PageHeader
        breadcrumbs={pageCrumbs(council.reviewCouncilLevel === "TRUONG" ? "universityCouncils" : "facultyCouncils", {
          label: council.name,
        })}
        title={council.name}
        badge={
          <div className="flex items-center gap-2">
            <Badge className={`border-transparent ${councilStatusOf(council.status).className}`}>
              {councilStatusOf(council.status).label}
            </Badge>
          </div>
        }
        actions={
          canManage && !isCompleted
            ? (() => {
                // nút chính duy nhất ở header; bị khoá thì tooltip nói lý do
                const lockReason =
                  council.status === "CANCELLED"
                    ? "Hội đồng đã huỷ"
                    : totalInnovations === 0
                      ? "Chưa có sáng kiến"
                      : !progress || progress.pending > 0
                        ? `Còn ${progress?.pending ?? "?"} sáng kiến chưa chấm xong`
                        : null;
                const button = (
                  <Button
                    onClick={handleCompleteCouncil}
                    disabled={isCompleting || !!lockReason}
                    size="sm"
                    className="h-9 bg-[#21409A] text-white hover:bg-[#21409A]/90"
                  >
                    {isCompleting ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <Lock className="mr-1.5 h-4 w-4" />
                    )}
                    Đóng hội đồng
                  </Button>
                );
                return lockReason ? (
                  <TooltipProvider delayDuration={150}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span tabIndex={0}>{button}</span>
                      </TooltipTrigger>
                      <TooltipContent>{lockReason}</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ) : (
                  button
                );
              })()
            : undefined
        }
      />

      {/* ── 4 Key Functional Tabs ── */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-slate-100 p-1 border border-slate-200 w-full sm:w-auto grid grid-cols-2 sm:grid-cols-5">
          <TabsTrigger value="overview" className="gap-1.5 text-xs font-medium">
            <Building2 className="h-3.5 w-3.5" />
            Tổng quan
          </TabsTrigger>
          <TabsTrigger value="members" className="gap-1.5 text-xs font-medium">
            <Users className="h-3.5 w-3.5" />
            Thành viên ({members.length})
          </TabsTrigger>
          <TabsTrigger value="innovations" className="gap-1.5 text-xs font-medium">
            <FileText className="h-3.5 w-3.5" />
            Sáng kiến
          </TabsTrigger>
          <TabsTrigger value="results" className="gap-1.5 text-xs font-medium">
            <Award className="h-3.5 w-3.5" />
            Kết quả
          </TabsTrigger>
          {canManage && !voting && (
            <TabsTrigger value="deviations" className="gap-1.5 text-xs font-medium">
              <AlertTriangle className="h-3.5 w-3.5" />
              Phiếu lệch
              {pendingDeviationCount > 0 && (
                <Badge className="ml-1 h-5 border-amber-300 bg-amber-100 px-1.5 text-[11px] text-amber-800">
                  {pendingDeviationCount}
                </Badge>
              )}
            </TabsTrigger>
          )}
        </TabsList>

        {canManage && !voting && (
          <TabsContent value="deviations" className="mt-0">
            <DeviationPanel councilId={id} canAct={!isCompleted && council.status !== "CANCELLED"} />
          </TabsContent>
        )}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* TỔNG QUAN & TIẾN ĐỘ CHẤM ĐIỂM                                       */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="overview" className="space-y-6 mt-0">
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardContent className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Đợt", council.roundName || "—"],
                [
                  "Khoa / Đơn vị",
                  council.departmentName || (council.reviewCouncilLevel === "TRUONG" ? "Cấp Trường" : "—"),
                ],
                ["Chủ tịch", chairMember?.fullName || "Chưa có"],
                [
                  "Hạn chấm",
                  council.endDate
                    ? format(new Date(council.endDate), "dd/MM/yyyy", { locale: vi })
                    : "Theo giai đoạn chấm",
                ],
              ].map(([label, value]) => (
                <div key={label} className="space-y-1 rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                  <span className="text-xs font-medium text-slate-500">{label}</span>
                  <p className="line-clamp-1 text-sm font-semibold text-slate-900" title={value}>
                    {value}
                  </p>
                </div>
              ))}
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
                <CardTitle className="text-sm font-semibold flex items-center gap-2">Danh sách thành viên</CardTitle>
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
                      <TableHead className="text-right text-sm font-semibold text-slate-700 pr-4">Chỉnh sửa</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((m, idx) => (
                    <TableRow key={m.userId || idx} className="hover:bg-slate-50/60">
                      <TableCell className="text-center text-sm font-medium text-slate-500">{idx + 1}</TableCell>
                      <TableCell className="font-semibold text-slate-900 text-sm">{m.fullName}</TableCell>
                      <TableCell className="text-sm text-slate-500">{m.email || "—"}</TableCell>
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
                          {m.role === "CHU_TICH" ? "Chủ tịch" : m.role === "THU_KY" ? "Thư ký" : "Ủy viên"}
                        </Badge>
                      </TableCell>
                      {canManage && !isCompleted && (
                        <TableCell className="text-right pr-4">
                          <TableDeleteButton
                            title="Xóa thành viên"
                            onClick={() => handleRemoveMember(m.userId, m.fullName)}
                            disabled={isRemovingMember}
                          />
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
                <CardTitle className="text-sm font-semibold flex items-center gap-2">Sáng kiến cần thẩm định</CardTitle>
              </div>
              {canManage && !isCompleted && !voting && council.status !== "CANCELLED" && (
                <div className="flex gap-2">
                  <Button
                    variant="soft"
                    size="sm"
                    onClick={() => setShowAssign(true)}
                    className={`h-9 gap-1.5 ${waitingCount > 0 ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100" : ""}`}
                    title={
                      waitingCount > 0
                        ? `${waitingCount} sáng kiến đã nộp chưa có hội đồng (vd. nộp trễ)`
                        : "Chọn sáng kiến chưa có hội đồng"
                    }
                  >
                    <FileText className="h-4 w-4" />
                    Thêm sáng kiến
                    {waitingCount > 0 && (
                      <span className="rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white tabular-nums">
                        {waitingCount}
                      </span>
                    )}
                  </Button>
                  <Button
                    variant="soft"
                    size="sm"
                    onClick={distribute}
                    className="h-9 gap-1.5"
                    title="Chia lại bài chưa ai chấm giữa các hội đồng cùng cấp"
                  >
                    <Shuffle className="h-4 w-4" />
                    Chia lại sáng kiến
                  </Button>
                </div>
              )}
            </CardHeader>

            <CardContent className="space-y-3 p-4">
              {innovationToolbar}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                      <TableHead className="w-12 text-center text-sm font-semibold text-slate-700">STT</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-700">Tên sáng kiến</TableHead>
                      <TableHead className="hidden text-sm font-semibold text-slate-700 md:table-cell">
                        Tác giả chính
                      </TableHead>
                      <TableHead className="text-sm font-semibold text-slate-700">Trạng thái của sáng kiến</TableHead>
                      <TableHead className="text-center text-sm font-semibold text-slate-700">
                        {voting ? "Tiến độ biểu quyết" : "Tiến độ chấm"}
                      </TableHead>
                      <TableHead className="text-center text-sm font-semibold text-slate-700">
                        {voting ? "Đồng ý / Không / Chưa" : "Điểm trung bình"}
                      </TableHead>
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
                                <InnovationIndicators
                                  isScore={item.isScore}
                                  coAuthorCount={item.coAuthorCount ?? item.coInnovations?.length ?? 0}
                                />
                              </div>
                            </TableCell>
                            <TableCell className="hidden text-sm text-slate-600 md:table-cell">
                              {item.authorName || "Giảng viên hướng dẫn"}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1">
                                {item.isScore ? (
                                  <InnovationStatusBadge status={item.status} />
                                ) : (
                                  <span className="text-sm text-slate-600">Chỉ theo dõi</span>
                                )}
                                <ShortOfSheets item={item} />
                                <PendingDeviations count={item.pendingDeviations} />
                                {(item.authorMembers ?? 0) > 0 && (
                                  <Badge
                                    variant="outline"
                                    className="gap-1 border-amber-200 bg-amber-50 text-amber-700"
                                    title={
                                      item.viewerIsAuthor
                                        ? "Bạn là tác giả / đồng tác giả — vẫn chấm được"
                                        : "Có tác giả / đồng tác giả trong hội đồng — vẫn chấm được"
                                    }
                                  >
                                    <AlertTriangle className="h-3 w-3" />
                                    {item.viewerIsAuthor ? "Bài của bạn" : "Tác giả trong HĐ"}
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-center text-sm">
                              {voting ? (
                                item.schoolVote ? (
                                  <Button
                                    variant="link"
                                    className="h-auto p-0 text-sm text-[#21409A]"
                                    aria-label={`Xem phiếu biểu quyết của ${item.innovationName}`}
                                    onClick={() =>
                                      setScoreModalState({
                                        open: true,
                                        innovationId: targetInnId,
                                        innovationName: item.innovationName,
                                      })
                                    }
                                  >
                                    {item.schoolVote.yes + item.schoolVote.no} / {item.schoolVote.eligibleCount} phiếu →
                                  </Button>
                                ) : (
                                  "—"
                                )
                              ) : item.isScore ? (
                                <>
                                  <span className="font-bold text-[#21409A]">{item.scoreCount ?? 0}</span>/
                                  {item.eligibleMemberCount ?? 0} phiếu
                                </>
                              ) : (
                                "—"
                              )}
                            </TableCell>
                            <TableCell className="text-center text-sm">
                              {voting ? (
                                <VoteTally vote={item.schoolVote} />
                              ) : item.isScore && (item.scoreCount ?? 0) > 0 ? (
                                <span
                                  className={`font-bold ${avg >= passingScore ? "text-emerald-600" : "text-amber-600"}`}
                                >
                                  {avg.toFixed(1)} đ
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right pr-4">
                              <div className="flex items-center justify-end gap-1.5">
                                {canManage &&
                                  !isCompleted &&
                                  !voting &&
                                  (item.scoreCount ?? 0) === 0 &&
                                  (siblings.data?.length ?? 0) > 0 && (
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="h-7 gap-1 px-2 text-xs text-slate-600"
                                          disabled={moveInnovation.isPending}
                                          aria-label={`Chuyển ${item.innovationName} sang hội đồng khác`}
                                        >
                                          <ArrowRightLeft className="h-3.5 w-3.5" />
                                          Chuyển
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end" className="w-72">
                                        <DropdownMenuLabel className="text-xs text-slate-500">
                                          Chuyển sang hội đồng
                                        </DropdownMenuLabel>
                                        {siblings.data!.map((c) => {
                                          const authorInTarget = (c.members ?? []).some((m) =>
                                            item.authorUserIds?.includes(m.userId),
                                          );
                                          return (
                                            <DropdownMenuItem
                                              key={c.id}
                                              onSelect={() =>
                                                moveInnovation.mutate({
                                                  innovationId: targetInnId,
                                                  targetId: c.id,
                                                  authorInTarget,
                                                })
                                              }
                                            >
                                              <span className="min-w-0 flex-1 truncate">{c.name}</span>
                                              {authorInTarget && (
                                                <span
                                                  className="shrink-0 rounded border border-amber-200 bg-amber-50 px-1 text-[11px] text-amber-700"
                                                  title="Tác giả của bài là thành viên hội đồng này — vẫn chuyển được"
                                                >
                                                  Có tác giả
                                                </span>
                                              )}
                                              <span className="shrink-0 text-xs tabular-nums text-slate-500">
                                                {c.assignedInnovationsCount ?? 0} bài
                                              </span>
                                            </DropdownMenuItem>
                                          );
                                        })}
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => navigate(`/innovations/${targetInnId}`)}
                                  className="h-7 text-xs text-[#21409A] hover:bg-blue-50"
                                >
                                  <Eye className="mr-1 h-3.5 w-3.5" />
                                  Xem
                                </Button>
                                {item.isScore &&
                                  !isCompleted &&
                                  council.status !== "CANCELLED" &&
                                  isMemberOfCouncil && (
                                    <Button
                                      size="sm"
                                      disabled={!voting && (!scoringAllowed || !item.canScore)}
                                      title={
                                        voting
                                          ? "Xem phiếu và quyền biểu quyết"
                                          : !item.canScore
                                            ? "Không chấm được sáng kiến này"
                                            : scoringAllowed
                                              ? "Chấm điểm sáng kiến"
                                              : "Ngoài thời gian chấm điểm"
                                      }
                                      onClick={() =>
                                        setScoreModalState({
                                          open: true,
                                          innovationId: targetInnId,
                                          innovationName: item.innovationName,
                                          rescoreReason:
                                            item.ownDeviationStatus === "RESCORE_REQUESTED"
                                              ? item.ownRescoreReason
                                              : null,
                                        })
                                      }
                                      className={
                                        item.ownDeviationStatus === "RESCORE_REQUESTED" && !voting
                                          ? "h-7 text-xs border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                          : "h-7 text-xs bg-[#21409A] text-white hover:bg-[#21409A]/90"
                                      }
                                    >
                                      {item.ownDeviationStatus === "RESCORE_REQUESTED" && !voting ? (
                                        <>
                                          <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                          Chấm lại
                                        </>
                                      ) : (
                                        <>
                                          <Award className="mr-1 h-3.5 w-3.5" />
                                          {voting
                                            ? item.schoolVote?.canVote
                                              ? "Biểu quyết"
                                              : "Xem phiếu"
                                            : item.ownScoreId
                                              ? "Sửa phiếu"
                                              : "Chấm"}
                                        </>
                                      )}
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
              </div>
              {innovationPagination}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* MỤC 3: KẾT QUẢ HỘI ĐỒNG (BẢNG CHI TIẾT TỪNG THÀNH VIÊN)              */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="results" className="space-y-6 mt-0">
          <Card className="border border-slate-200 bg-white shadow-xs">
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  Bảng tổng hợp Kết quả Thẩm định Sáng kiến
                </CardTitle>
              </div>
            </CardHeader>

            <CardContent className="space-y-3 p-4">
              {innovationToolbar}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                      <TableHead className="w-12 text-center text-sm font-semibold text-slate-700">STT</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-700">Tên sáng kiến</TableHead>
                      <TableHead className="text-sm font-semibold text-slate-700">Tác giả</TableHead>
                      <TableHead className="text-center text-sm font-semibold text-slate-700">
                        {voting ? "Đã bỏ phiếu" : "Lượt chấm"}
                      </TableHead>
                      <TableHead className="text-center text-sm font-semibold text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          {voting ? "Đồng ý / Không / Chưa" : "Điểm TB"}
                          <HelpHint>
                            {voting
                              ? "Đạt khi số phiếu đồng ý từ 50% trở lên."
                              : `Đạt khi điểm trung bình từ ${passingScore} trở lên. Kết luận in nghiêng là tạm tính.`}
                          </HelpHint>
                        </span>
                      </TableHead>
                      <TableHead className="text-center text-sm font-semibold text-slate-700">Kết luận</TableHead>
                      <TableHead className="text-right text-sm font-semibold text-slate-700 pr-4">Hành động</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {innovations.map((item, idx) => {
                      const avg = item.averageScore ?? item.avgScore ?? 0;
                      const targetInnId = item.innovationId || item.id;
                      const isPassed = avg >= passingScore;

                      const expanded = expandedResult?.innovationId === targetInnId ? expandedResult : null;
                      return (
                        <Fragment key={item.id}>
                          <TableRow className="hover:bg-slate-50/60">
                            <TableCell className="text-center text-sm font-medium text-slate-500">
                              {innovationPage * innovationPageSize + idx + 1}
                            </TableCell>
                            <TableCell className="font-semibold text-slate-900 text-sm max-w-sm">
                              <div className="flex flex-col items-start gap-1">
                                <span>{item.innovationName}</span>
                                <InnovationIndicators
                                  isScore={item.isScore}
                                  coAuthorCount={item.coAuthorCount ?? item.coInnovations?.length ?? 0}
                                />
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-slate-600">{item.authorName || "Giảng viên"}</TableCell>
                            <TableCell className="text-center text-sm">
                              {voting
                                ? item.schoolVote
                                  ? `${item.schoolVote.yes + item.schoolVote.no} / ${item.schoolVote.eligibleCount} phiếu`
                                  : "—"
                                : item.isScore
                                  ? `${item.scoreCount ?? 0} / ${item.eligibleMemberCount ?? 0} phiếu`
                                  : "Chỉ theo dõi"}
                            </TableCell>
                            <TableCell className="text-center text-sm">
                              {voting ? (
                                item.schoolVote ? (
                                  <VoteTally vote={item.schoolVote} />
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )
                              ) : item.isScore && (item.scoreCount ?? 0) > 0 ? (
                                <span
                                  className={`font-extrabold text-sm ${isPassed ? "text-emerald-600" : "text-amber-600"}`}
                                >
                                  {avg.toFixed(1)} đ
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </TableCell>
                            <TableCell className="text-center">
                              {!item.isScore ? (
                                <span className="text-sm text-slate-600">Chỉ theo dõi</span>
                              ) : isCompleted || voting || item.status !== pendingStatus ? (
                                <>
                                  <InnovationStatusBadge status={item.status} />
                                  <ShortOfSheets item={item} />
                                </>
                              ) : (item.pendingDeviations ?? 0) > 0 ? (
                                <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
                                  Chờ xử lý lệch
                                </Badge>
                              ) : (
                                <span className="text-sm">
                                  {(item.eligibleMemberCount ?? 0) > 0 &&
                                  (item.scoreCount ?? 0) >= (item.eligibleMemberCount ?? 0) ? (
                                    <span className="italic">
                                      {isPassed ? COUNCIL_RESULT.PASSED : COUNCIL_RESULT.FAILED}
                                    </span>
                                  ) : (
                                    COUNCIL_RESULT.PENDING
                                  )}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-right pr-4">
                              <div className="flex flex-wrap justify-end gap-2">
                                {canManage &&
                                  council.reviewCouncilLevel === "KHOA" &&
                                  isCompleted &&
                                  ["PENDING_KHOA_REVIEW", "PENDING_TRUONG_REVIEW"].includes(item.status) && (
                                    <Button
                                      size="sm"
                                      disabled={resultAction.isPending || !(item.scoreCount ?? 0)}
                                      onClick={() =>
                                        resultAction.mutate({ innovationId: targetInnId, approved: isPassed })
                                      }
                                    >
                                      Xác nhận kết quả
                                    </Button>
                                  )}

                                {voting ? (
                                  <TooltipProvider delayDuration={200}>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Button
                                          size="icon"
                                          variant="ghost"
                                          className="h-8 w-8 text-[#21409A] hover:bg-blue-50"
                                          aria-label={`Xem chi tiết sáng kiến ${item.innovationName}`}
                                          onClick={() => navigate(`/innovations/${targetInnId}`)}
                                        >
                                          <Eye className="h-4 w-4" />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent>Xem chi tiết sáng kiến</TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                ) : (
                                  item.isScore && (
                                    <Button
                                      size="sm"
                                      variant="soft"
                                      aria-expanded={!!expanded}
                                      onClick={() => toggleResultDetail(targetInnId)}
                                      className="h-7 text-xs border-[#21409A] text-[#21409A] hover:bg-blue-50"
                                    >
                                      {expanded ? (
                                        <ChevronUp className="h-4 w-4" />
                                      ) : (
                                        <ChevronDown className="h-4 w-4" />
                                      )}
                                      Phiếu chấm
                                    </Button>
                                  )
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                          {expanded && (
                            <TableRow className="bg-slate-50/60 hover:bg-slate-50/60">
                              <TableCell colSpan={7} className="p-3">
                                {expanded.loading ? (
                                  <PageLoading />
                                ) : (
                                  <div className="space-y-2">
                                    <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                                      {memberScoreSheets(members, expanded.scores).map(({ member, score, content }) => (
                                        <li
                                          key={member.id}
                                          className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 text-sm"
                                        >
                                          <span className="min-w-48 flex-1 font-medium text-slate-900">
                                            {member.fullName}{" "}
                                            <span className="font-normal text-slate-500">
                                              · {memberRoleLabel(member.role)}
                                            </span>
                                          </span>
                                          {score ? (
                                            <>
                                              <span className="w-14 text-right font-bold text-[#21409A]">
                                                {score.actualScore}đ
                                              </span>
                                              {score.actualScore >= passingScore ? (
                                                <Badge className="border-emerald-200 bg-emerald-50 text-xs text-emerald-700">
                                                  Thông qua
                                                </Badge>
                                              ) : (
                                                <Badge className="border-red-200 bg-red-50 text-xs text-red-700">
                                                  Không thông qua
                                                </Badge>
                                              )}
                                              {content.hasViolation && (
                                                <Badge className="border-red-200 bg-red-50 text-xs text-red-700">
                                                  Có vi phạm
                                                </Badge>
                                              )}
                                              <span className="text-slate-500">
                                                {score.createdAt
                                                  ? format(new Date(score.createdAt), "dd/MM/yyyy HH:mm")
                                                  : "—"}
                                              </span>
                                            </>
                                          ) : (
                                            <Badge variant="outline" className="text-xs text-slate-500">
                                              Chưa chấm
                                            </Badge>
                                          )}
                                        </li>
                                      ))}
                                    </ul>
                                    <Button asChild size="sm" variant="link" className="h-auto px-0 text-[#21409A]">
                                      <Link to={`/councils/${id}/innovations/${targetInnId}/scores`}>
                                        Xem phiếu chấm chi tiết →
                                      </Link>
                                    </Button>
                                  </div>
                                )}
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              {innovationPagination}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Modal Thêm Thành viên ── */}
      <Dialog open={showAddMemberModal} onOpenChange={setShowAddMemberModal}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-[#21409A]">Thêm Thành viên vào Hội đồng</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Chọn giảng viên / nhân sự</Label>
              {isLoadingUsers ? (
                <p className="py-6 text-center text-sm text-slate-500">Đang tải…</p>
              ) : (
                <MultiSelectList
                  label="Chọn giảng viên"
                  searchPlaceholder="Tìm theo họ tên, email, mã số..."
                  className="h-80"
                  value={selectedUserIds}
                  onChange={setSelectedUserIds}
                  options={userOptions}
                />
              )}
            </div>

            {selectedUserIds.size <= 1 ? (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Vai trò trong hội đồng</Label>
                <Select value={selectedRole} onValueChange={setSelectedRole}>
                  <SelectTrigger className="text-xs">
                    <SelectValue placeholder="Chọn vai trò" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UY_VIEN" className="text-xs">
                      Ủy viên hội đồng
                    </SelectItem>
                    <SelectItem value="THU_KY" className="text-xs">
                      Thư ký hội đồng
                    </SelectItem>
                    <SelectItem value="CHU_TICH" className="text-xs">
                      Chủ tịch hội đồng
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                Thêm {selectedUserIds.size} người với vai trò Ủy viên; đổi Chủ tịch / Thư ký sau trong bảng thành viên.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button size="sm" variant="outline" onClick={() => setShowAddMemberModal(false)}>
                Hủy
              </Button>
              <Button size="sm" onClick={handleAddMember} disabled={isAddingMember} className="bg-[#21409A] text-white">
                {isAddingMember && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                {selectedUserIds.size > 1 ? `Thêm ${selectedUserIds.size} người` : "Xác nhận thêm"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Score Dialog ── */}
      {voting ? (
        scoreModalState.open && (
          <SchoolVoteDialog
            councilId={id}
            innovationId={scoreModalState.innovationId}
            name={scoreModalState.innovationName}
            onClose={() => setScoreModalState((prev) => ({ ...prev, open: false }))}
          />
        )
      ) : (
        <ScoreDialog
          open={scoreModalState.open}
          onOpenChange={(open) => setScoreModalState((prev) => ({ ...prev, open }))}
          councilId={id}
          roundId={council.roundId}
          reviewCouncilLevel={council.reviewCouncilLevel}
          innovationId={scoreModalState.innovationId}
          innovationName={scoreModalState.innovationName}
          rescoreReason={scoreModalState.rescoreReason}
          onSuccess={() => {
            refetchInnovations();
            refetchCouncil();
          }}
        />
      )}
      {confirmDialog}
      <AssignInnovationsDialog councilId={id} open={showAssign} onOpenChange={setShowAssign} />
    </div>
  );
}

/** Bài bị kết luận không đạt vì tới hạn mà chưa đủ phiếu (chấm đủ mới thông qua). */
function ShortOfSheets({
  item,
}: {
  item: { isScore?: boolean; status: string; scoreCount?: number; eligibleMemberCount?: number };
}) {
  const scored = item.scoreCount ?? 0,
    needed = item.eligibleMemberCount ?? 0;
  if (!item.isScore || !["KHOA_REJECTED", "TRUONG_REJECTED"].includes(item.status) || scored >= needed) return null;
  return (
    <Badge variant="outline" className="ml-1 border-amber-200 bg-amber-50 text-amber-700">
      Không đủ phiếu ({scored}/{needed})
    </Badge>
  );
}

/** Bài còn phiếu lệch chờ người quản lý hội đồng xử lý (chưa được duyệt sớm). */
function PendingDeviations({ count }: { count?: number | null }) {
  if (!count) return null;
  return (
    <Badge variant="outline" className="ml-1 border-amber-300 bg-amber-50 text-amber-800">
      {count} phiếu lệch
    </Badge>
  );
}
