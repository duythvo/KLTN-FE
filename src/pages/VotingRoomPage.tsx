import { useState, useEffect } from "react";
import {
  Vote,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Lock,
  Unlock,
  RefreshCw,
  FileText,
  Check,
  Ban,
  Plus,
  Play,
  BarChart2,
  Printer,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UNIT_REVIEW_MESSAGES } from "@/constants/messages-unit-review";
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
  VoteSessionResponseDto,
  VoteChoice,
  VotingResultsSummaryDto,
  CreateVoteSessionRequest,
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

export default function VotingRoomPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<VoteSessionResponseDto[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [sessionDetail, setSessionDetail] = useState<VoteSessionResponseDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [activeTab, setActiveTab] = useState<"results" | "ballot">("results");

  // Voting ballot state: candidateId -> VoteChoice
  const [ballotChoices, setBallotChoices] = useState<Record<string, VoteChoice>>({});
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);

  // Admin / Chair Management state
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("Bỏ phiếu tín nhiệm danh hiệu CSTĐCS năm học 2026-2027");
  const [newAcademicYear, setNewAcademicYear] = useState("2026-2027");
  const [newEligibleVoters, setNewEligibleVoters] = useState(15);
  const [resultsSummary, setResultsSummary] = useState<VotingResultsSummaryDto | null>(null);
  const [summaryDialogOpen, setSummaryDialogOpen] = useState(false);

  const isCouncilAdmin =
    isAdmin(user) ||
    user?.roles?.some(
      (r) =>
        r.name === "ADMIN" ||
        r.name === "ADMIN_TCHC" ||
        r.name === "CHU_TICH_HD_TRUONG" ||
        r.name === "QUAN_TRI_VIEN_HE_THONG"
    );

  // Fetch list of voting sessions
  const loadSessions = async () => {
    setLoading(true);
    try {
      const data = await evaluationApi.getVoteSessions();
      setSessions(data);
      if (data.length > 0) {
        // Prioritize published or closed, or active opened
        const publishedOrClosed = data.find((s) => s.status === "PUBLISHED" || s.status === "CLOSED");
        const active = publishedOrClosed || data.find((s) => s.status === "OPENED") || data[0];
        setSelectedSessionId(active.id);
      } else {
        setSelectedSessionId("");
        setSessionDetail(null);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.loadSessionsFailed));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  // Fetch session details when selected
  const loadSessionDetail = async (id: string) => {
    if (!id) return;
    try {
      const detail = await evaluationApi.getVoteSessionDetail(id);
      setSessionDetail(detail);

      if (detail.status === "CLOSED" || detail.status === "PUBLISHED") {
        setActiveTab("results");
      } else if (detail.status === "OPENED" && !detail.hasVoted) {
        setActiveTab("ballot");
      }

      // Initialize ballot choices for candidates
      const initialChoices: Record<string, VoteChoice> = {};
      detail.candidates?.forEach((c) => {
        if (!c.isRecused) {
          initialChoices[c.id] = "AGREE"; // Mặc định Đạt
        }
      });
      setBallotChoices(initialChoices);
    } catch (err) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.loadSessionDetailFailed));
    }
  };

  useEffect(() => {
    if (selectedSessionId) {
      loadSessionDetail(selectedSessionId);
    }
  }, [selectedSessionId]);

  // Handle single candidate choice change
  const handleChoiceChange = (candidateId: string, choice: VoteChoice) => {
    setBallotChoices((prev) => ({
      ...prev,
      [candidateId]: choice,
    }));
  };

  // Submit anonymous ballot
  const handleSubmitBallot = async () => {
    if (!sessionDetail) return;
    setSubmitting(true);
    try {
      const votes = Object.entries(ballotChoices).map(([candidateId, voteChoice]) => ({
        candidateId,
        voteChoice,
      }));

      await evaluationApi.submitBallot(sessionDetail.id, { votes });
      toast.success(UNIT_REVIEW_MESSAGES.submitBallotSuccess);
      setConfirmDialogOpen(false);
      loadSessionDetail(sessionDetail.id);
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.submitBallotFailed));
    } finally {
      setSubmitting(false);
    }
  };

  // Open voting session
  const handleOpenSession = async (id: string) => {
    try {
      await evaluationApi.openVoteSession(id);
      toast.success(UNIT_REVIEW_MESSAGES.openBallotBoxSuccess);
      setActiveTab("ballot");
      loadSessionDetail(id);
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.openBallotBoxFailed));
    }
  };

  // Close voting session
  const handleCloseSession = async (id: string) => {
    try {
      await evaluationApi.closeVoteSession(id);
      toast.success(UNIT_REVIEW_MESSAGES.tallySuccess);
      setActiveTab("results");
      loadSessionDetail(id);
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.closeBallotBoxFailed));
    }
  };

  // Publish results
  const handlePublishResults = async (id: string) => {
    try {
      await evaluationApi.publishVoteResults(id);
      toast.success(UNIT_REVIEW_MESSAGES.publishResultsSuccess);
      setActiveTab("results");
      loadSessionDetail(id);
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.publishResultsFailed));
    }
  };

  // Simulate 15 council votes
  const handleSimulateVotes = async (sessionId: string) => {
    setSimulating(true);
    try {
      const updated = await evaluationApi.simulateVoteSession(sessionId);
      toast.success(UNIT_REVIEW_MESSAGES.simulateVotesSuccess);
      setActiveTab("results");
      setSessionDetail(updated);
      await loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.simulateVotesFailed));
    } finally {
      setSimulating(false);
    }
  };

  // Quick create a complete sample session with simulated results
  const handleQuickCreateSampleSession = async () => {
    setLoading(true);
    try {
      const periods = await evaluationApi.getPeriods();
      const targetPeriod = periods.find((p) => p.status === "OPEN") || periods[0];
      if (!targetPeriod) {
        toast.error(UNIT_REVIEW_MESSAGES.periodNotFound);
        return;
      }
      const req: CreateVoteSessionRequest = {
        periodId: targetPeriod.id,
        title: `Bỏ phiếu tín nhiệm danh hiệu CSTĐCS năm học ${targetPeriod.academicYear || "2026-2027"}`,
        academicYear: targetPeriod.academicYear || "2026-2027",
        totalEligibleVoters: 15,
        passingRatio: 84.0,
        note: "Phiên bỏ phiếu chính thức của Hội đồng Thi đua - Khen thưởng cấp Trường",
      };
      const created = await evaluationApi.createVoteSession(req);
      const simulated = await evaluationApi.simulateVoteSession(created.id);
      toast.success(UNIT_REVIEW_MESSAGES.createSampleSessionSuccess);
      await loadSessions();
      setSelectedSessionId(simulated.id);
      setSessionDetail(simulated);
      setActiveTab("results");
    } catch (err) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.createSampleSessionFailed));
    } finally {
      setLoading(false);
    }
  };

  // Create new session
  const handleCreateSession = async () => {
    if (!newTitle.trim()) {
      toast.error(UNIT_REVIEW_MESSAGES.sessionTitleRequired);
      return;
    }
    try {
      const periods = await evaluationApi.getPeriods();
      const activePeriod = periods.find((p) => p.status === "OPEN") || periods[0];
      if (!activePeriod) {
        toast.error(UNIT_REVIEW_MESSAGES.noActivePeriod);
        return;
      }

      const req: CreateVoteSessionRequest = {
        periodId: activePeriod.id,
        title: newTitle,
        academicYear: newAcademicYear,
        totalEligibleVoters: Number(newEligibleVoters) || 15,
        passingRatio: 84.0,
      };

      const created = await evaluationApi.createVoteSession(req);
      toast.success(UNIT_REVIEW_MESSAGES.createSessionSuccess);
      setCreateDialogOpen(false);
      await loadSessions();
      setSelectedSessionId(created.id);
    } catch (err) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.createSessionFailed));
    }
  };

  // View summary results dialog
  const handleViewSummary = async (sessionId: string) => {
    try {
      const summary = await evaluationApi.getVoteResultsSummary(sessionId);
      setResultsSummary(summary);
      setSummaryDialogOpen(true);
    } catch (err) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.loadSummaryFailed));
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "OPENED":
        return (
          <Badge variant="outline" className="gap-1 border-amber-200 bg-amber-50 text-xs font-medium text-amber-700">
            <Unlock className="h-4 w-4" /> Đang mở bỏ phiếu
          </Badge>
        );
      case "CLOSED":
        return (
          <Badge variant="outline" className="gap-1 border-slate-200 bg-slate-100 text-xs font-medium text-slate-700">
            <Lock className="h-4 w-4" /> Đã đóng hòm phiếu
          </Badge>
        );
      case "PUBLISHED":
        return (
          <Badge variant="outline" className="gap-1 border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> Đã công bố kết quả
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="gap-1 text-xs font-medium text-slate-600">
            <Clock className="h-4 w-4" /> Đang chuẩn bị
          </Badge>
        );
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "OPENED":
        return "Đang mở";
      case "CLOSED":
        return "Đã đóng";
      case "PUBLISHED":
        return "Đã công bố";
      default:
        return "Đang chuẩn bị";
    }
  };

  const eligibleVoters = sessionDetail?.totalEligibleVoters || 15;
  const participatedVoters = sessionDetail?.totalParticipatedVoters || 0;
  const participationPercent = Math.min(
    100,
    Math.round((participatedVoters * 100) / (eligibleVoters || 1))
  );

  const cstdcsQuota15Percent = Math.max(1, Math.floor((sessionDetail?.candidates?.length || 10) * 0.15));

  const sortedCandidates = [...(sessionDetail?.candidates || [])].sort((a, b) => {
    return (b.voteRatio ?? 0) - (a.voteRatio ?? 0);
  });

  const passedCandidates = sortedCandidates.filter((c, idx) => {
    const ratio = c.voteRatio ?? 0;
    return ratio >= (sessionDetail?.passingRatio || 84.0) && idx < cstdcsQuota15Percent;
  });

  const failedCandidates = sortedCandidates.filter((c, idx) => {
    const ratio = c.voteRatio ?? 0;
    return ratio < (sessionDetail?.passingRatio || 84.0) || idx >= cstdcsQuota15Percent;
  });

  const hasResults = sessionDetail?.status === "CLOSED" || sessionDetail?.status === "PUBLISHED";

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Hội đồng Thẩm định" }, { label: "Phòng bỏ phiếu" }]}
        title="Phòng bỏ phiếu kín điện tử"
        actions={
          <div className="flex items-center gap-2">
            {isCouncilAdmin && (
              <Button
                size="sm"
                onClick={() => setCreateDialogOpen(true)}
                className="bg-[#21409A] hover:bg-[#1a3478] gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Tạo phiên bỏ phiếu
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                loadSessions();
                if (selectedSessionId) loadSessionDetail(selectedSessionId);
              }}
              disabled={loading}
              className="gap-1.5"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Làm mới
            </Button>
          </div>
        }
      />

      {/* Session Selection / Status Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <Label className="text-sm font-semibold text-slate-700 whitespace-nowrap">
            Phiên bỏ phiếu:
          </Label>
          <Select
            value={selectedSessionId || undefined}
            onValueChange={(v) => setSelectedSessionId(v)}
          >
            <SelectTrigger className="h-9 w-full min-w-[260px] max-w-md bg-white text-sm md:w-auto">
              <SelectValue placeholder="Chưa có phiên bỏ phiếu nào" />
            </SelectTrigger>
            <SelectContent>
              {sessions.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.title} ({s.academicYear}) - {getStatusLabel(s.status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {sessionDetail && getStatusBadge(sessionDetail.status)}
        </div>

        {/* Action Controls */}
        {sessionDetail && (
          <div className="flex flex-wrap items-center gap-2">
            {isCouncilAdmin && sessionDetail.status === "CREATED" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleOpenSession(sessionDetail.id)}
                className="gap-1.5"
              >
                <Unlock className="h-4 w-4" />
                Mở hòm phiếu
              </Button>
            )}

            {isCouncilAdmin && sessionDetail.status === "OPENED" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleCloseSession(sessionDetail.id)}
                className="gap-1.5"
              >
                <Lock className="h-4 w-4" />
                Đóng và kiểm phiếu
              </Button>
            )}

            {isCouncilAdmin && (sessionDetail.status === "OPENED" || sessionDetail.status === "CREATED") && (
              <Button
                size="sm"
                onClick={() => handleSimulateVotes(sessionDetail.id)}
                disabled={simulating}
                className="gap-1.5 bg-[#21409A] hover:bg-[#1a3478] text-white shadow-xs"
              >
                <Play className={`h-4 w-4 ${simulating ? "animate-spin" : ""}`} />
                {simulating ? "Đang kiểm phiếu..." : "Mô phỏng 15 phiếu"}
              </Button>
            )}

            {hasResults && (
              <>
                {isCouncilAdmin && sessionDetail.status === "CLOSED" && (
                  <Button
                    size="sm"
                    onClick={() => handlePublishResults(sessionDetail.id)}
                    className="gap-1.5 bg-[#21409A] hover:bg-[#1a3478] text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Công bố kết quả
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleViewSummary(sessionDetail.id)}
                  className="gap-1.5"
                >
                  <FileText className="h-4 w-4" />
                  Xem biên bản
                </Button>

                {isCouncilAdmin && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleSimulateVotes(sessionDetail.id)}
                    disabled={simulating}
                    className="gap-1.5 text-slate-500 hover:text-slate-800 text-xs"
                    title="Mô phỏng lại dữ liệu bỏ phiếu kiểm thử"
                  >
                    <RefreshCw className={`h-4 w-4 ${simulating ? "animate-spin" : ""}`} />
                    Mô phỏng lại
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Voting Timeline & Quota */}
      {sessionDetail && (
        <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs md:flex-row md:items-center">
          <div className="space-y-0.5 text-xs text-slate-700">
            <div className="text-sm font-semibold text-slate-900">Thời hạn bỏ phiếu</div>
            <p>
              Bắt đầu:{" "}
              <strong className="text-slate-900">
                {sessionDetail.openedAt ? new Date(sessionDetail.openedAt).toLocaleString("vi-VN") : "—"}
              </strong>{" "}
              • Kết thúc:{" "}
              <strong className="text-slate-900">
                {sessionDetail.closedAt ? new Date(sessionDetail.closedAt).toLocaleString("vi-VN") : "—"}
              </strong>
            </p>
          </div>

          <div className="shrink-0 text-xs md:text-right">
            <span className="block text-slate-500">Trần 15% CSTĐCS (CV 882):</span>
            <strong className="text-sm font-semibold text-slate-900">
              Tối đa {cstdcsQuota15Percent} cá nhân
            </strong>
          </div>
        </div>
      )}

      {/* Empty State when no session exists */}
      {sessions.length === 0 && !loading && (
        <Card className="border-dashed border-2 border-slate-300 bg-slate-50/50">
          <CardContent className="p-12 text-center space-y-4">
            <Vote className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="text-base font-semibold text-slate-900">Chưa có phiên bỏ phiếu nào</h3>
            {isCouncilAdmin && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button
                  onClick={handleQuickCreateSampleSession}
                  className="bg-[#21409A] hover:bg-[#1a3478] text-white gap-2 shadow-xs"
                >
                  <Plus className="h-4 w-4" />
                  Tạo phiên mẫu
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {sessionDetail && (
        <>
          {/* View Mode Tabs (Biểu quyết vs Kết quả kiểm phiếu) */}
          {(hasResults || sessionDetail.status === "OPENED") && (
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "results" | "ballot")}>
              <TabsList>
                {hasResults && (
                  <TabsTrigger value="results" className="gap-1.5">
                    <BarChart2 className="h-4 w-4" />
                    Kết quả kiểm phiếu
                    <Badge variant="outline" className="ml-1 border-emerald-200 bg-emerald-50 px-1.5 py-0 text-xs font-medium text-emerald-700">
                      {passedCandidates.length} Đạt
                    </Badge>
                  </TabsTrigger>
                )}

                {sessionDetail.status === "OPENED" && (
                  <TabsTrigger value="ballot" className="gap-1.5">
                    <Vote className="h-4 w-4" />
                    Phiếu biểu quyết
                    {!sessionDetail.hasVoted && (
                      <Badge variant="outline" className="ml-1 border-amber-200 bg-amber-50 px-1.5 py-0 text-xs font-medium text-amber-700">
                        Chưa bầu
                      </Badge>
                    )}
                  </TabsTrigger>
                )}
              </TabsList>
            </Tabs>
          )}

          {/* KPI Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500">Tiêu chuẩn trúng cử</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  ≥ {sessionDetail.passingRatio || 84}%
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Theo Điều 13 NĐ 98/2023</p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500">Quy mô Hội đồng</p>
                <p className="text-xl font-bold text-slate-900 mt-1">{eligibleVoters} thành viên</p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500">Tiến độ thu phiếu</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {participatedVoters} / {eligibleVoters}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    ({participationPercent}%)
                  </span>
                </p>
                <Progress
                  value={participationPercent}
                  className="mt-1.5 h-1.5 w-full [&>div]:bg-emerald-600"
                />
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500">
                  {hasResults ? "Kết quả trúng cử" : "Trạng thái của bạn"}
                </p>
                {hasResults ? (
                  <>
                    <p className="text-xl font-bold text-emerald-700 mt-1">
                      {passedCandidates.length} / {sessionDetail.candidates?.length || 0}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {failedCandidates.length} ứng viên không đạt
                    </p>
                  </>
                ) : (
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {sessionDetail.hasVoted ? (
                      <span className="text-emerald-700 flex items-center gap-1">
                        <Check className="h-4 w-4" /> Đã nộp phiếu
                      </span>
                    ) : (
                      <span className="text-amber-700 flex items-center gap-1">
                        <Clock className="h-4 w-4" /> Chưa bỏ phiếu
                      </span>
                    )}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Voted notification banner for open session */}
          {sessionDetail.status === "OPENED" && sessionDetail.hasVoted && (
            <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-700 shadow-2xs">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <p className="text-sm font-medium">
                Bạn đã bỏ phiếu. Kết quả sẽ hiển thị sau khi đóng hòm phiếu.
              </p>
            </div>
          )}

          {/* Prompt for open session when tallies are hidden */}
          {sessionDetail.status === "OPENED" && (
            <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-700 shadow-2xs">
              <Lock className="h-5 w-5 shrink-0" />
              <p className="text-sm font-medium">
                Số phiếu được ẩn cho đến khi đóng hòm phiếu.
              </p>
            </div>
          )}

          {/* Candidate ratio bars (when results are available) */}
          {hasResults && (
            <div className="space-y-3 bg-white p-5 rounded-lg border border-slate-200 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Tỷ lệ tín nhiệm ứng viên</h3>
                  <p className="text-xs text-slate-500">
                    Trần 15%: tối đa {cstdcsQuota15Percent} cá nhân • {eligibleVoters} thành viên Hội đồng
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded bg-emerald-600" />
                    <span className="text-slate-600 font-medium">Đạt trong trần 15%</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded bg-amber-500" />
                    <span className="text-slate-600 font-medium">Vượt trần 15%</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                {sortedCandidates.map((candidate, rankIdx) => {
                  const ratio = candidate.voteRatio ?? 0;
                  const isWithinQuota = rankIdx < cstdcsQuota15Percent;
                  const isPassRatio = ratio >= (sessionDetail.passingRatio || 84.0);
                  const isPass = isWithinQuota && isPassRatio;

                  return (
                    <div
                      key={candidate.id}
                      className={`p-3.5 rounded-lg border transition-all ${
                        isPass
                          ? "border-emerald-200 bg-emerald-50"
                          : isPassRatio
                          ? "border-amber-200 bg-amber-50"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-start gap-2">
                          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1 font-mono text-xs font-semibold text-slate-700 border border-slate-200">
                            #{rankIdx + 1}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900 text-sm">
                              {candidate.nomineeName}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                              <span>Mã CB: {candidate.nomineeId}</span>
                              <span>•</span>
                              <span>{candidate.departmentName || "—"}</span>
                            </div>
                          </div>
                        </div>

                        {isPass ? (
                          <Badge variant="outline" className="gap-1 whitespace-nowrap border-emerald-200 bg-white text-xs font-medium text-emerald-700">
                            <Check className="h-4 w-4" /> Đạt CSTĐCS
                          </Badge>
                        ) : isPassRatio ? (
                          <Badge variant="outline" className="gap-1 whitespace-nowrap border-amber-200 bg-white text-xs font-medium text-amber-700">
                            <AlertTriangle className="h-4 w-4" /> Vượt trần 15%
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="gap-1 whitespace-nowrap border-red-200 bg-white text-xs font-medium text-red-600">
                            <Ban className="h-4 w-4" /> Chưa đạt
                          </Badge>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600">
                            Tán thành:{" "}
                            <strong className="text-slate-900">
                              {candidate.agreeVotes} / {eligibleVoters}
                            </strong>
                          </span>
                          <span
                            className={`font-semibold font-mono text-sm ${
                              isPass ? "text-emerald-700" : isPassRatio ? "text-amber-700" : "text-slate-600"
                            }`}
                          >
                            {ratio.toFixed(2)}%
                          </span>
                        </div>
                        <Progress
                          value={Math.min(100, ratio)}
                          className={`h-2.5 bg-white ${
                            isPass
                              ? "[&>div]:bg-emerald-600"
                              : isPassRatio
                              ? "[&>div]:bg-amber-500"
                              : "[&>div]:bg-slate-400"
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Official Results / Candidates Table */}
          <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                {hasResults ? "Kết quả kiểm phiếu" : "Ứng viên CSTĐCS"}
              </h2>

              {sessionDetail.status === "OPENED" && !sessionDetail.hasVoted && (
                <Button
                  id="btn-submit-ballot"
                  size="sm"
                  onClick={() => setConfirmDialogOpen(true)}
                  className="bg-[#21409A] hover:bg-[#1a3478] text-white gap-1.5 self-start sm:self-auto"
                >
                  <Vote className="h-4 w-4" />
                  Bỏ phiếu
                </Button>
              )}
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50 border-b border-slate-200">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12 text-center text-xs font-semibold text-slate-700">STT</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Họ và tên ứng viên</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Đơn vị</TableHead>
                    <TableHead className="text-center text-xs font-semibold text-slate-700">Danh hiệu đề xuất</TableHead>
                    {sessionDetail.status === "OPENED" && !sessionDetail.hasVoted ? (
                      <TableHead className="text-center min-w-[280px] text-xs font-semibold text-slate-700">Ý kiến biểu quyết</TableHead>
                    ) : (
                      <>
                        <TableHead className="text-center text-xs font-semibold text-slate-700">Tán thành</TableHead>
                        <TableHead className="text-center text-xs font-semibold text-slate-700">Không tán thành</TableHead>
                        <TableHead className="text-center text-xs font-semibold text-slate-700">Tỷ lệ</TableHead>
                        <TableHead className="text-center text-xs font-semibold text-slate-700">Kết luận</TableHead>
                      </>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {sessionDetail.candidates?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-slate-500 text-xs">
                        Chưa có ứng viên trong phiên này.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sessionDetail.candidates?.map((candidate, idx) => (
                      <TableRow key={candidate.id} className="hover:bg-slate-50/70 transition-colors">
                        <TableCell className="text-center font-medium text-slate-500 text-xs">
                          {idx + 1}
                        </TableCell>
                        <TableCell className="font-semibold text-slate-900 text-xs">
                          <div>{candidate.nomineeName}</div>
                          <div className="text-xs font-normal text-slate-500 font-mono">Mã CB: {candidate.nomineeId}</div>
                        </TableCell>
                        <TableCell className="text-slate-600 text-xs">
                          {candidate.departmentName || "—"}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-700 text-xs font-medium">
                            Chiến sĩ thi đua cơ sở
                          </Badge>
                        </TableCell>

                        {sessionDetail.status === "OPENED" && !sessionDetail.hasVoted ? (
                          <TableCell>
                            {candidate.isRecused ? (
                              <div className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-xs font-medium">
                                <AlertTriangle className="h-4 w-4 shrink-0" />
                                <span>Miễn bỏ phiếu (đương sự hoặc Trưởng đơn vị)</span>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-4">
                                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-md border border-emerald-200 transition-colors">
                                  <input
                                    type="radio"
                                    name={`vote-${candidate.id}`}
                                    checked={ballotChoices[candidate.id] === "AGREE"}
                                    onChange={() => handleChoiceChange(candidate.id, "AGREE")}
                                    className="text-emerald-600 focus:ring-emerald-500"
                                  />
                                  <span>Đạt</span>
                                </label>

                                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-md border border-red-200 transition-colors">
                                  <input
                                    type="radio"
                                    name={`vote-${candidate.id}`}
                                    checked={ballotChoices[candidate.id] === "DISAGREE"}
                                    onChange={() => handleChoiceChange(candidate.id, "DISAGREE")}
                                    className="text-red-600 focus:ring-red-500"
                                  />
                                  <span>Không đạt</span>
                                </label>
                              </div>
                            )}
                          </TableCell>
                        ) : (
                          <>
                            <TableCell className="text-center font-semibold text-emerald-700 font-mono text-xs">
                              {candidate.agreeVotes !== null && candidate.agreeVotes !== undefined
                                ? `${candidate.agreeVotes} / ${eligibleVoters}`
                                : "—"}
                            </TableCell>
                            <TableCell className="text-center font-semibold text-red-600 font-mono text-xs">
                              {candidate.disagreeVotes !== null && candidate.disagreeVotes !== undefined
                                ? `${candidate.disagreeVotes} phiếu`
                                : "—"}
                            </TableCell>
                            <TableCell className="text-center font-semibold font-mono text-xs">
                              {candidate.voteRatio !== null && candidate.voteRatio !== undefined ? (
                                <span
                                  className={
                                    candidate.voteRatio >= 84.0 ? "text-emerald-700" : "text-amber-700"
                                  }
                                >
                                  {candidate.voteRatio}%
                                </span>
                              ) : (
                                "—"
                              )}
                            </TableCell>
                            <TableCell className="text-center">
                              {candidate.isPassed !== null && candidate.isPassed !== undefined ? (
                                candidate.isPassed ? (
                                  <Badge variant="outline" className="gap-1 border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">
                                    <Check className="h-4 w-4" /> Đạt CSTĐCS
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="gap-1 border-red-200 bg-red-50 text-xs font-medium text-red-600">
                                    <Ban className="h-4 w-4" /> Không đạt
                                  </Badge>
                                )
                              ) : (
                                <span className="text-xs text-slate-500">Đang tiến hành</span>
                              )}
                            </TableCell>
                          </>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {sessionDetail.status === "OPENED" && !sessionDetail.hasVoted && (
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
                <Button
                  size="sm"
                  onClick={() => setConfirmDialogOpen(true)}
                  className="bg-[#21409A] hover:bg-[#1a3478] text-white gap-1.5"
                >
                  <Vote className="h-4 w-4" />
                  Bỏ phiếu
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Confirmation Dialog before submitting ballot */}
      <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              <Lock className="h-5 w-5 text-[#21409A]" />
              Xác nhận nộp phiếu?
            </DialogTitle>
            <DialogDescription>
              Phiếu được ẩn danh và không thể sửa sau khi nộp.
            </DialogDescription>
          </DialogHeader>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs space-y-1">
            <div>
              <span className="text-slate-500">Phiên:</span>{" "}
              <span className="font-semibold text-slate-900">{sessionDetail?.title}</span>
            </div>
            <div>
              <span className="text-slate-500">Số ứng viên biểu quyết:</span>{" "}
              <span className="font-semibold text-slate-900">
                {Object.keys(ballotChoices).length} ứng viên
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setConfirmDialogOpen(false)}>
              Hủy
            </Button>
            <Button
              size="sm"
              onClick={handleSubmitBallot}
              disabled={submitting}
              className="bg-[#21409A] hover:bg-[#1a3478] text-white gap-1.5"
            >
              {submitting ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Nộp phiếu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Voting Session Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              <Plus className="h-5 w-5 text-[#21409A]" />
              Tạo phiên bỏ phiếu
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2 text-sm">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Tiêu đề</Label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Nhập tiêu đề phiên bỏ phiếu..."
                className="text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Năm học</Label>
                <Input
                  value={newAcademicYear}
                  onChange={(e) => setNewAcademicYear(e.target.value)}
                  className="text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Số thành viên HĐ</Label>
                <Input
                  type="number"
                  value={newEligibleVoters}
                  onChange={(e) => setNewEligibleVoters(Number(e.target.value))}
                  className="text-sm"
                />
              </div>
            </div>

            <p className="text-xs text-slate-500">
              Ứng viên CSTĐCS từ đề xuất Mẫu 07 của các đơn vị được nạp tự động.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCreateDialogOpen(false)}>
              Hủy
            </Button>
            <Button
              size="sm"
              onClick={handleCreateSession}
              className="bg-[#21409A] hover:bg-[#1a3478] text-white"
            >
              Tạo phiên
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Official Voting Minutes / Summary Dialog */}
      <Dialog open={summaryDialogOpen} onOpenChange={setSummaryDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900 text-base">
              <FileText className="h-5 w-5 text-[#21409A]" />
              Biên bản kiểm phiếu
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Căn cứ Điều 13 Nghị định 98/2023/NĐ-CP của Chính phủ & Quy chế IUH
            </DialogDescription>
          </DialogHeader>

          {resultsSummary && (
            <div className="space-y-4 text-xs text-slate-700 py-2">
              <div className="text-center pb-2 border-b border-slate-200">
                <p className="font-bold uppercase text-slate-900 text-sm">
                  CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                </p>
                <p className="font-medium text-slate-600 text-xs">Độc lập - Tự do - Hạnh phúc</p>
                <p className="mt-2 font-bold text-slate-900 text-sm uppercase">
                  BIÊN BẢN KIỂM PHIẾU BỎ PHIẾU KÍN ĐIỆN TỬ
                </p>
                <p className="text-slate-500">{resultsSummary.sessionTitle}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500">Năm học:</span>{" "}
                  <span className="font-semibold text-slate-900">{resultsSummary.academicYear}</span>
                </div>
                <div>
                  <span className="text-slate-500">Tiêu chuẩn trúng cử:</span>{" "}
                  <span className="font-semibold text-slate-900">≥ {resultsSummary.passingRatioThreshold}%</span>
                </div>
                <div>
                  <span className="text-slate-500">Tổng số thành viên HĐ:</span>{" "}
                  <span className="font-semibold text-slate-900">{resultsSummary.totalEligibleVoters} người</span>
                </div>
                <div>
                  <span className="text-slate-500">Số thành viên đã bỏ phiếu:</span>{" "}
                  <span className="font-semibold text-emerald-700">
                    {resultsSummary.totalParticipatedVoters} ({resultsSummary.voterParticipationRate}%)
                  </span>
                </div>
              </div>

              {/* Passed candidates */}
              <div className="space-y-2">
                <div className="font-semibold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  Ứng viên đạt CSTĐCS ({resultsSummary.passedCandidatesCount} người)
                </div>
                {resultsSummary.passedCandidates?.length === 0 ? (
                  <p className="text-slate-500">Không có ứng viên nào đạt tỷ lệ ≥ {resultsSummary.passingRatioThreshold}%.</p>
                ) : (
                  <div className="rounded-lg border border-emerald-200 overflow-hidden">
                    <Table className="text-xs">
                      <TableHeader className="bg-emerald-50 border-b border-emerald-200">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="p-2 text-xs font-semibold text-emerald-700">Họ tên</TableHead>
                          <TableHead className="p-2 text-xs font-semibold text-emerald-700">Đơn vị</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-emerald-700">Phiếu tán thành</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-emerald-700">Tỷ lệ</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-emerald-700">Kết luận</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="divide-y divide-emerald-100">
                        {resultsSummary.passedCandidates?.map((c) => (
                          <TableRow key={c.id} className="hover:bg-emerald-50/50">
                            <TableCell className="p-2 font-medium">{c.nomineeName}</TableCell>
                            <TableCell className="p-2 text-slate-600">{c.departmentName}</TableCell>
                            <TableCell className="p-2 text-center font-semibold font-mono text-emerald-700">
                              {c.agreeVotes} / {resultsSummary.totalEligibleVoters}
                            </TableCell>
                            <TableCell className="p-2 text-center font-semibold text-emerald-700 font-mono">
                              {c.voteRatio}%
                            </TableCell>
                            <TableCell className="p-2 text-center">
                              <Badge variant="outline" className="border-emerald-200 bg-emerald-50 px-1.5 py-0 text-xs font-medium text-emerald-700">
                                Đạt CSTĐCS
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

              {/* Failed candidates */}
              {resultsSummary.failedCandidates?.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="font-semibold text-slate-600 flex items-center gap-1.5">
                    <XCircle className="h-4 w-4 text-slate-400" />
                    Ứng viên không đạt ({resultsSummary.failedCandidatesCount} người)
                  </div>
                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                    <Table className="text-xs">
                      <TableHeader className="bg-slate-50 border-b border-slate-200">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="p-2 text-xs font-semibold text-slate-700">Họ tên</TableHead>
                          <TableHead className="p-2 text-xs font-semibold text-slate-700">Đơn vị</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-slate-700">Phiếu tán thành</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-slate-700">Tỷ lệ</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-slate-700">Ghi chú</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="divide-y divide-slate-100">
                        {resultsSummary.failedCandidates?.map((c) => (
                          <TableRow key={c.id} className="hover:bg-slate-50/70">
                            <TableCell className="p-2">{c.nomineeName}</TableCell>
                            <TableCell className="p-2 text-slate-500">{c.departmentName}</TableCell>
                            <TableCell className="p-2 text-center font-mono">
                              {c.agreeVotes} / {resultsSummary.totalEligibleVoters}
                            </TableCell>
                            <TableCell className="p-2 text-center font-mono text-slate-600">
                              {c.voteRatio}%
                            </TableCell>
                            <TableCell className="p-2 text-center text-slate-500">
                              Dưới chuẩn {resultsSummary.passingRatioThreshold}%
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="gap-1.5 mr-auto"
            >
              <Printer className="h-4 w-4" />
              In biên bản
            </Button>
            <Button variant="outline" size="sm" onClick={() => setSummaryDialogOpen(false)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
