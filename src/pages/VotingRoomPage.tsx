import { useState, useEffect } from "react";
import {
  Vote,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Lock,
  Unlock,
  Award,
  Users,
  RefreshCw,
  FileText,
  Building,
  Check,
  Ban,
  Plus,
  Play,
  TrendingUp,
  BarChart2,
  Printer,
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
      toast.error(getErrorMessage(err, "Không thể tải danh sách phiên bỏ phiếu"));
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
      toast.error(getErrorMessage(err, "Không thể tải chi tiết phiên bỏ phiếu"));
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
      toast.success("Bỏ phiếu thành công! Phiếu bầu của bạn đã được ghi nhận ẩn danh.");
      setConfirmDialogOpen(false);
      loadSessionDetail(sessionDetail.id);
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể gửi phiếu bầu"));
    } finally {
      setSubmitting(false);
    }
  };

  // Open voting session
  const handleOpenSession = async (id: string) => {
    try {
      await evaluationApi.openVoteSession(id);
      toast.success("Đã mở hòm phiếu. Thành viên Hội đồng có thể bắt đầu bỏ phiếu.");
      setActiveTab("ballot");
      loadSessionDetail(id);
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể mở hòm phiếu"));
    }
  };

  // Close voting session
  const handleCloseSession = async (id: string) => {
    try {
      await evaluationApi.closeVoteSession(id);
      toast.success("Đã đóng hòm phiếu và hoàn tất kiểm phiếu tự động!");
      setActiveTab("results");
      loadSessionDetail(id);
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể đóng hòm phiếu"));
    }
  };

  // Publish results
  const handlePublishResults = async (id: string) => {
    try {
      await evaluationApi.publishVoteResults(id);
      toast.success("Đã công bố kết quả kiểm phiếu cho toàn thể Hội đồng.");
      setActiveTab("results");
      loadSessionDetail(id);
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể công bố kết quả"));
    }
  };

  // Simulate 15 council votes
  const handleSimulateVotes = async (sessionId: string) => {
    setSimulating(true);
    try {
      const updated = await evaluationApi.simulateVoteSession(sessionId);
      toast.success("Đã mô phỏng 15 phiếu Hội đồng & tự động kiểm phiếu thành công!");
      setActiveTab("results");
      setSessionDetail(updated);
      await loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể thực hiện mô phỏng bỏ phiếu"));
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
        toast.error("Không tìm thấy đợt đánh giá nào.");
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
      toast.success("Đã khởi tạo phiên bỏ phiếu mẫu kèm kết quả kiểm phiếu thành công!");
      await loadSessions();
      setSelectedSessionId(simulated.id);
      setSessionDetail(simulated);
      setActiveTab("results");
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tạo phiên bỏ phiếu mẫu"));
    } finally {
      setLoading(false);
    }
  };

  // Create new session
  const handleCreateSession = async () => {
    if (!newTitle.trim()) {
      toast.error("Vui lòng nhập tiêu đề phiên bỏ phiếu");
      return;
    }
    try {
      const periods = await evaluationApi.getPeriods();
      const activePeriod = periods.find((p) => p.status === "OPEN") || periods[0];
      if (!activePeriod) {
        toast.error("Chưa có đợt đánh giá nào đang hoạt động.");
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
      toast.success("Đã tạo phiên bỏ phiếu kín thành công!");
      setCreateDialogOpen(false);
      await loadSessions();
      setSelectedSessionId(created.id);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tạo phiên bỏ phiếu"));
    }
  };

  // View summary results dialog
  const handleViewSummary = async (sessionId: string) => {
    try {
      const summary = await evaluationApi.getVoteResultsSummary(sessionId);
      setResultsSummary(summary);
      setSummaryDialogOpen(true);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải biên bản kết quả"));
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "OPENED":
        return (
          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1">
            <Unlock className="h-3 w-3" /> Đang mở bỏ phiếu
          </Badge>
        );
      case "CLOSED":
        return (
          <Badge className="bg-amber-600 hover:bg-amber-700 text-white gap-1">
            <Lock className="h-3 w-3" /> Đã đóng hòm phiếu
          </Badge>
        );
      case "PUBLISHED":
        return (
          <Badge className="bg-blue-600 hover:bg-blue-700 text-white gap-1">
            <CheckCircle2 className="h-3 w-3" /> Đã công bố kết quả
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-slate-600 gap-1">
            <Clock className="h-3 w-3" /> Đang chuẩn bị (CREATED)
          </Badge>
        );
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
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-100 text-[#21409A] rounded-lg">
              <Vote className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Phòng bỏ phiếu kín điện tử
              </h1>
            </div>
          </div>
        </div>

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
      </div>

      {/* Security & Physical Anonymity Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-indigo-950 shadow-xs">
        <ShieldCheck className="h-5 w-5 shrink-0 text-[#21409A] mt-0.5" />
        <div className="text-xs sm:text-sm space-y-1">
          <div className="font-semibold text-indigo-900 flex items-center gap-2">
            <span>Bảo mật thông tin phiếu bầu</span>
            <Badge className="bg-indigo-600 text-white text-[10px] px-1.5 py-0">Bí mật</Badge>
          </div>
          <div className="text-indigo-800 leading-relaxed text-xs">
            Hệ thống bảo đảm tính bảo mật và ẩn danh của cử tri. Phiếu bầu không lưu danh tính và được xáo trộn ngẫu nhiên.
          </div>
        </div>
      </div>

      {/* Session Selection / Status Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <Label className="text-sm font-semibold text-slate-700 whitespace-nowrap">
            Chọn phiên bỏ phiếu:
          </Label>
          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="h-9 px-3 py-1 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#21409A]"
          >
            {sessions.length === 0 && <option value="">Chưa có phiên bỏ phiếu nào</option>}
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} ({s.academicYear}) - [{s.status}]
              </option>
            ))}
          </select>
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
                className="gap-1.5 text-emerald-700 border-emerald-300 hover:bg-emerald-50"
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
                className="gap-1.5 text-amber-700 border-amber-300 hover:bg-amber-50 font-medium"
              >
                <Lock className="h-4 w-4" />
                Đóng hòm phiếu & Kiểm phiếu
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
                    className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Công bố kết quả
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleViewSummary(sessionDetail.id)}
                  className="gap-1.5 text-[#21409A] border-blue-200 hover:bg-blue-50 font-medium"
                >
                  <FileText className="h-4 w-4" />
                  Xem biên bản kiểm phiếu
                </Button>

                {isCouncilAdmin && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleSimulateVotes(sessionDetail.id)}
                    disabled={simulating}
                    className="gap-1 text-slate-500 hover:text-slate-800 text-xs"
                    title="Mô phỏng lại dữ liệu bỏ phiếu kiểm thử"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${simulating ? "animate-spin" : ""}`} />
                    Mô phỏng lại
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Voting Timeline & Quota Card */}
      {sessionDetail && (
        <div className="p-4 bg-gradient-to-r from-blue-50/80 via-indigo-50/50 to-slate-50 border border-blue-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#21409A] text-white rounded-lg shadow-2xs">
              <Clock className="w-5 h-5" />
            </div>
            <div className="space-y-0.5 text-xs text-slate-700">
              <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <span>Tiến trình & Thời hạn bỏ phiếu</span>
                {getStatusBadge(sessionDetail.status)}
              </div>
              <p>
                Thời gian bắt đầu:{" "}
                <strong className="text-slate-900">
                  {sessionDetail.openedAt ? new Date(sessionDetail.openedAt).toLocaleString("vi-VN") : "08:00 ngày 15/07/2026"}
                </strong>{" "}
                • Thời gian kết thúc:{" "}
                <strong className="text-slate-900">
                  {sessionDetail.closedAt ? new Date(sessionDetail.closedAt).toLocaleString("vi-VN") : "17:00 ngày 16/07/2026"}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right text-xs">
              <span className="text-slate-500 block">Định mức trần 15% CSTĐCS:</span>
              <strong className="text-purple-700 font-bold text-sm">
                Tối đa {cstdcsQuota15Percent} cá nhân
              </strong>
            </div>
            <Badge variant="outline" className="border-purple-300 text-purple-800 bg-purple-50 text-xs">
              Trần 15% CV 882
            </Badge>
          </div>
        </div>
      )}

      {/* Empty State when no session exists */}
      {sessions.length === 0 && !loading && (
        <Card className="border-dashed border-2 border-slate-300 bg-slate-50/50">
          <CardContent className="p-12 text-center space-y-4">
            <div className="mx-auto w-14 h-14 rounded-full bg-blue-100 text-[#21409A] flex items-center justify-center">
              <Vote className="h-7 w-7" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h3 className="text-lg font-bold text-slate-800">Chưa có phiên bỏ phiếu nào trong hệ thống</h3>
              <p className="text-sm text-slate-500">
                Hội đồng Thi đua - Khen thưởng cấp Trường chưa có phiên bỏ phiếu kín nào được tạo cho đợt thi đua hiện tại.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              {isCouncilAdmin && (
                <Button
                  onClick={handleQuickCreateSampleSession}
                  className="bg-[#21409A] hover:bg-[#1a3478] text-white gap-2 shadow-xs"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Khởi tạo phiên mẫu có kết quả
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {sessionDetail && (
        <>
          {/* View Mode Tabs (Biểu quyết vs Kết quả kiểm phiếu) */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            {hasResults && (
              <Button
                variant={activeTab === "results" ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveTab("results")}
                className={`gap-1.5 font-semibold ${
                  activeTab === "results"
                    ? "bg-[#21409A] hover:bg-[#1a3478] text-white"
                    : "text-slate-600 border-slate-200"
                }`}
              >
                <BarChart2 className="h-4 w-4" />
                Kết quả kiểm phiếu & Thống kê
                <Badge className="ml-1 bg-emerald-500 text-white text-[10px] px-1 py-0">
                  {passedCandidates.length} Đạt
                </Badge>
              </Button>
            )}

            {sessionDetail.status === "OPENED" && (
              <Button
                variant={activeTab === "ballot" ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveTab("ballot")}
                className={`gap-1.5 font-semibold ${
                  activeTab === "ballot"
                    ? "bg-[#21409A] hover:bg-[#1a3478] text-white"
                    : "text-slate-600 border-slate-200"
                }`}
              >
                <Vote className="h-4 w-4" />
                Phiếu biểu quyết bí mật
                {!sessionDetail.hasVoted && (
                  <Badge className="ml-1 bg-amber-500 text-white text-[10px] px-1 py-0">
                    Chưa bầu
                  </Badge>
                )}
              </Button>
            )}
          </div>

          {/* Progress and Quorum Card (4 KPI Metrics) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Tiêu chuẩn trúng cử</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">
                    ≥ {sessionDetail.passingRatio || 84}%
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Theo Điều 13 NĐ 98/2023</p>
                </div>
                <div className="p-2.5 bg-blue-50 text-[#21409A] rounded-xl">
                  <Award className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Quy mô Hội đồng</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">{eligibleVoters} thành viên</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Số phiếu hợp lệ tối đa</p>
                </div>
                <div className="p-2.5 bg-slate-50 text-slate-700 rounded-xl">
                  <Users className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Tiến độ thu phiếu</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">
                    {participatedVoters} / {eligibleVoters}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      ({participationPercent}%)
                    </span>
                  </p>
                  <div className="w-24 bg-slate-100 rounded-full h-1.5 mt-1 overflow-hidden">
                    <div
                      className="bg-emerald-600 h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${participationPercent}%` }}
                    />
                  </div>
                </div>
                <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                  <Vote className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {hasResults ? "Kết quả trúng tuyển" : "Trạng thái cử tri của bạn"}
                  </p>
                  {hasResults ? (
                    <>
                      <p className="text-xl font-bold text-emerald-700 mt-1">
                        {passedCandidates.length} / {sessionDetail.candidates?.length || 0}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {failedCandidates.length} ứng viên dưới 84%
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-bold text-slate-900 mt-1">
                        {sessionDetail.hasVoted ? (
                          <span className="text-emerald-700 flex items-center gap-1">
                            <Check className="h-4 w-4" /> Đã nộp phiếu
                          </span>
                        ) : (
                          <span className="text-amber-600 flex items-center gap-1">
                            <Clock className="h-4 w-4" /> Chưa bỏ phiếu
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Ẩn danh 100%</p>
                    </>
                  )}
                </div>
                <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-xl">
                  <TrendingUp className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Voted notification banner for open session */}
          {sessionDetail.status === "OPENED" && sessionDetail.hasVoted && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 shadow-xs">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">
                    Bạn đã thực hiện bỏ phiếu kín thành công cho phiên này!
                  </p>
                  <p className="text-xs text-emerald-700">
                    Phiếu bầu của bạn đã được ghi nhận ẩn danh. Sau khi Hội đồng đóng hòm phiếu, toàn bộ kết quả kiểm phiếu tự động sẽ được công bố tại đây.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Prompt for open session when tallies are hidden */}
          {sessionDetail.status === "OPENED" && (
            <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-amber-950 shadow-xs">
              <div className="flex items-center gap-2.5">
                <Lock className="h-5 w-5 text-amber-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    Hòm phiếu đang mở — Kết quả kiểm phiếu được bảo mật tạm thời
                  </p>
                  <p className="text-xs text-amber-800">
                    Để đảm bảo nguyên tắc bầu cử bí mật theo Luật TĐ-KT, số phiếu và tỷ lệ tán thành được ẩn hoàn toàn cho đến khi đóng hòm phiếu.
                    {isCouncilAdmin && " Chủ tịch Hội đồng có thể bấm [Đóng hòm phiếu & Kiểm phiếu] hoặc [Mô phỏng 15 phiếu] để kiểm phiếu tức thì."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Visual Candidate Progress Bars (Rendered when Results are Available) */}
          {hasResults && (
            <div className="space-y-3 bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <BarChart2 className="h-4 w-4 text-[#21409A]" />
                    Biểu đồ tỷ lệ tín nhiệm từng ứng viên (Xếp hạng theo % tán thành - Trần 15%: Tối đa {cstdcsQuota15Percent} cá nhân)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Căn cứ tổng số {eligibleVoters} thành viên Hội đồng TĐ-KT cấp Trường
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded bg-emerald-500" />
                    <span className="text-slate-600 font-medium">Đạt trong trần 15% (≥ 84%)</span>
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
                          ? "border-emerald-300 bg-emerald-50/50 shadow-2xs"
                          : isPassRatio
                          ? "border-amber-300 bg-amber-50/40"
                          : "border-slate-200 bg-slate-50/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-start gap-2">
                          <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                            isPass ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-700"
                          }`}>
                            #{rankIdx + 1}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900 text-sm">
                              {candidate.nomineeName}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                              <span>Mã CB: {candidate.nomineeId}</span>
                              <span>•</span>
                              <span>{candidate.departmentName || "Khoa CNTT"}</span>
                            </div>
                          </div>
                        </div>

                        {isPass ? (
                          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] gap-1 whitespace-nowrap font-bold">
                            <Check className="h-3 w-3" /> TRONG TRẦN 15% (ĐẠT CSTĐCS)
                          </Badge>
                        ) : isPassRatio ? (
                          <Badge variant="outline" className="text-amber-800 border-amber-300 bg-amber-100 text-[11px] gap-1 whitespace-nowrap font-semibold">
                            <AlertTriangle className="h-3 w-3 text-amber-600" /> VƯỢT TRẦN 15% (CẦN GIẢI TRÌNH)
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-slate-600 text-[11px] gap-1 whitespace-nowrap">
                            <Ban className="h-3 w-3" /> Chưa đạt (&lt; 84%)
                          </Badge>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600">
                            Số phiếu tán thành:{" "}
                            <strong className="text-slate-800">
                              {candidate.agreeVotes} / {eligibleVoters}
                            </strong>
                          </span>
                          <span
                            className={`font-bold font-mono text-sm ${
                              isPass ? "text-emerald-700" : isPassRatio ? "text-amber-700" : "text-slate-600"
                            }`}
                          >
                            {ratio.toFixed(2)}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                          <div
                            className={`h-2.5 rounded-full transition-all duration-700 ${
                              isPass ? "bg-emerald-600" : isPassRatio ? "bg-amber-500" : "bg-slate-400"
                            }`}
                            style={{ width: `${Math.min(100, ratio)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Official Results / Candidates Table */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {hasResults
                    ? "Bảng tổng hợp kết quả kiểm phiếu điện tử chính thức"
                    : "Danh sách ứng viên xét tặng danh hiệu CSTĐCS"}
                </h2>
                <p className="text-xs text-slate-500">
                  {hasResults
                    ? "Kết quả kiểm phiếu được tự động tổng hợp từ hòm phiếu điện tử ẩn danh"
                    : "Thành viên Hội đồng tích chọn Đạt / Không đạt cho từng ứng viên"}
                </p>
              </div>

              {sessionDetail.status === "OPENED" && !sessionDetail.hasVoted && (
                <Button
                  id="btn-submit-ballot"
                  size="sm"
                  onClick={() => setConfirmDialogOpen(true)}
                  className="bg-[#21409A] hover:bg-[#1a3478] text-white gap-1.5 self-start sm:self-auto font-semibold"
                >
                  <Vote className="h-4 w-4" />
                  Bỏ phiếu bí mật
                </Button>
              )}
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-slate-200">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12 text-center text-xs font-semibold text-slate-700">STT</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Họ và tên ứng viên</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Đơn vị (Khoa/Viện)</TableHead>
                    <TableHead className="text-center text-xs font-semibold text-slate-700">Danh hiệu đề xuất</TableHead>
                    {sessionDetail.status === "OPENED" && !sessionDetail.hasVoted ? (
                      <TableHead className="text-center min-w-[280px] text-xs font-semibold text-slate-700">Ý kiến biểu quyết</TableHead>
                    ) : (
                      <>
                        <TableHead className="text-center text-xs font-semibold text-slate-700">Phiếu tán thành (Đạt)</TableHead>
                        <TableHead className="text-center text-xs font-semibold text-slate-700">Không tán thành</TableHead>
                        <TableHead className="text-center text-xs font-semibold text-slate-700">Tỷ lệ %</TableHead>
                        <TableHead className="text-center text-xs font-semibold text-slate-700">Kết luận</TableHead>
                      </>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {sessionDetail.candidates?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                        Chưa có ứng viên nào trong phiên bỏ phiếu này.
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
                          <div className="text-[11px] text-slate-400 font-mono">Mã CB: {candidate.nomineeId}</div>
                        </TableCell>
                        <TableCell className="text-slate-600 text-xs">
                          <div className="flex items-center gap-1.5">
                            <Building className="h-3.5 w-3.5 text-slate-400" />
                            <span>{candidate.departmentName || "Khoa CNTT"}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline" className="border-blue-200 bg-blue-50/50 text-[#21409A] text-xs">
                            Chiến sĩ thi đua cơ sở
                          </Badge>
                        </TableCell>

                        {sessionDetail.status === "OPENED" && !sessionDetail.hasVoted ? (
                          <TableCell>
                            {candidate.isRecused ? (
                              <div className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                <span>Miễn trừ bỏ phiếu (Đương sự hoặc Trưởng đơn vị)</span>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-4">
                                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-md border border-emerald-200 transition-colors">
                                  <input
                                    type="radio"
                                    name={`vote-${candidate.id}`}
                                    checked={ballotChoices[candidate.id] === "AGREE"}
                                    onChange={() => handleChoiceChange(candidate.id, "AGREE")}
                                    className="text-emerald-600 focus:ring-emerald-500"
                                  />
                                  <span>Đạt (Tán thành)</span>
                                </label>

                                <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-rose-800 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-md border border-rose-200 transition-colors">
                                  <input
                                    type="radio"
                                    name={`vote-${candidate.id}`}
                                    checked={ballotChoices[candidate.id] === "DISAGREE"}
                                    onChange={() => handleChoiceChange(candidate.id, "DISAGREE")}
                                    className="text-rose-600 focus:ring-rose-500"
                                  />
                                  <span>Không đạt</span>
                                </label>
                              </div>
                            )}
                          </TableCell>
                        ) : (
                          <>
                            <TableCell className="text-center font-bold text-emerald-700 font-mono text-xs">
                              {candidate.agreeVotes !== null && candidate.agreeVotes !== undefined
                                ? `${candidate.agreeVotes} / ${eligibleVoters}`
                                : "—"}
                            </TableCell>
                            <TableCell className="text-center font-semibold text-rose-600 font-mono text-xs">
                              {candidate.disagreeVotes !== null && candidate.disagreeVotes !== undefined
                                ? `${candidate.disagreeVotes} phiếu`
                                : "—"}
                            </TableCell>
                            <TableCell className="text-center font-bold font-mono text-xs">
                              {candidate.voteRatio !== null && candidate.voteRatio !== undefined ? (
                                <span
                                  className={
                                    candidate.voteRatio >= 84.0 ? "text-emerald-700 font-bold" : "text-amber-700"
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
                                  <Badge className="bg-emerald-600 text-white text-xs gap-1 shadow-xs">
                                    <Check className="h-3 w-3" /> ĐẠT CSTĐCS
                                  </Badge>
                                ) : (
                                  <Badge variant="secondary" className="text-slate-600 text-xs gap-1">
                                    <Ban className="h-3 w-3" /> Không đạt (dưới 84%)
                                  </Badge>
                                )
                              ) : (
                                <span className="text-xs text-slate-400">Đang tiến hành</span>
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
                  className="bg-[#21409A] hover:bg-[#1a3478] text-white gap-1.5 font-semibold"
                >
                  <Vote className="h-4 w-4" />
                  Bỏ phiếu bí mật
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
              Xác nhận nộp phiếu biểu quyết bí mật
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Sau khi nộp, phiếu bầu sẽ được ẩn danh hoàn toàn và không thể thu hồi hoặc sửa đổi.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs space-y-1">
              <div>
                <span className="text-slate-500">Phiên:</span>{" "}
                <span className="font-semibold text-slate-800">{sessionDetail?.title}</span>
              </div>
              <div>
                <span className="text-slate-500">Số ứng viên biểu quyết:</span>{" "}
                <span className="font-semibold text-slate-800">
                  {Object.keys(ballotChoices).length} ứng viên
                </span>
              </div>
              <div>
                <span className="text-slate-500">Bảo mật:</span>{" "}
                <span className="text-emerald-700 font-semibold">Ẩn danh 100% (ADR-010)</span>
              </div>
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
              Xác nhận nộp phiếu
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
              Tạo phiên bỏ phiếu kín điện tử mới
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Thiết lập phiên bỏ phiếu cho Hội đồng Thi đua - Khen thưởng cấp Trường
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-sm">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Tiêu đề phiên bỏ phiếu:</Label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Nhập tiêu đề phiên bỏ phiếu..."
                className="text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Năm học:</Label>
                <Input
                  value={newAcademicYear}
                  onChange={(e) => setNewAcademicYear(e.target.value)}
                  className="text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Số lượng thành viên HĐ:</Label>
                <Input
                  type="number"
                  value={newEligibleVoters}
                  onChange={(e) => setNewEligibleVoters(Number(e.target.value))}
                  className="text-sm"
                />
              </div>
            </div>

            <div className="bg-blue-50 p-3 rounded-lg border border-blue-200 text-xs text-blue-900 space-y-1">
              <div className="font-semibold">Tự động nạp ứng viên:</div>
              <div>
                Hệ thống sẽ tự động quét toàn bộ ứng viên được đề xuất danh hiệu CSTĐCS từ các đơn vị (Mẫu 07) trong đợt để đưa vào danh sách biểu quyết.
              </div>
            </div>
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
              Biên bản kiểm phiếu điện tử Hội đồng TĐ-KT cấp Trường
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Căn cứ Điều 13 Nghị định 98/2023/NĐ-CP của Chính phủ & Quy chế IUH
            </DialogDescription>
          </DialogHeader>

          {resultsSummary && (
            <div className="space-y-4 text-xs text-slate-700 py-2">
              <div className="text-center pb-2 border-b border-slate-200">
                <p className="font-bold uppercase text-slate-800 text-sm">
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
                <div className="font-semibold text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Danh sách ứng viên trúng danh hiệu CSTĐCS ({resultsSummary.passedCandidatesCount} người):
                </div>
                {resultsSummary.passedCandidates?.length === 0 ? (
                  <p className="text-slate-400 italic">Không có ứng viên nào đạt tỷ lệ ≥ 84%.</p>
                ) : (
                  <div className="rounded-lg border border-emerald-200 overflow-hidden">
                    <Table className="text-xs">
                      <TableHeader className="bg-emerald-50 text-emerald-900 font-semibold border-b border-emerald-200">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="p-2 text-xs font-semibold text-emerald-900">Họ tên</TableHead>
                          <TableHead className="p-2 text-xs font-semibold text-emerald-900">Đơn vị</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-emerald-900">Phiếu tán thành</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-emerald-900">Tỷ lệ %</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-emerald-900">Kết luận</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="divide-y divide-emerald-100">
                        {resultsSummary.passedCandidates?.map((c) => (
                          <TableRow key={c.id} className="hover:bg-emerald-50/50">
                            <TableCell className="p-2 font-medium">{c.nomineeName}</TableCell>
                            <TableCell className="p-2 text-slate-600">{c.departmentName}</TableCell>
                            <TableCell className="p-2 text-center font-bold font-mono text-emerald-700">
                              {c.agreeVotes} / {resultsSummary.totalEligibleVoters}
                            </TableCell>
                            <TableCell className="p-2 text-center font-bold text-emerald-700 font-mono">
                              {c.voteRatio}%
                            </TableCell>
                            <TableCell className="p-2 text-center">
                              <Badge className="bg-emerald-600 text-white text-[10px] px-1.5 py-0">
                                ĐẠT CSTĐCS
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
                    Danh sách ứng viên không đạt tỷ lệ ({resultsSummary.failedCandidatesCount} người):
                  </div>
                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                    <Table className="text-xs">
                      <TableHeader className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="p-2 text-xs font-semibold text-slate-700">Họ tên</TableHead>
                          <TableHead className="p-2 text-xs font-semibold text-slate-700">Đơn vị</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-slate-700">Phiếu tán thành</TableHead>
                          <TableHead className="p-2 text-center text-xs font-semibold text-slate-700">Tỷ lệ %</TableHead>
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
                            <TableCell className="p-2 text-center text-slate-400">
                              Dưới chuẩn 84%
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
              <Printer className="h-3.5 w-3.5" />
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
