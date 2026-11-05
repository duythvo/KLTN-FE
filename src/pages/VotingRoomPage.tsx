import { useState, useEffect } from "react";
import {
  Vote,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  UserCheck,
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
} from "lucide-react";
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
        // Default to first open or most recent session
        const active = data.find((s) => s.status === "OPENED") || data[0];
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
      loadSessionDetail(id);
      loadSessions();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể công bố kết quả"));
    }
  };

  // Create new session
  const handleCreateSession = async () => {
    if (!newTitle.trim()) {
      toast.error("Vui lòng nhập tiêu đề phiên bỏ phiếu");
      return;
    }
    try {
      // Find active period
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
                Phòng bỏ phiếu kín điện tử cấp Trường (Phase 6)
              </h1>
              <p className="text-sm text-slate-500">
                Bỏ phiếu kín tín nhiệm danh hiệu Chiến sĩ thi đua cơ sở theo Luật TĐ-KT & Điều 13 NĐ 98/2023/NĐ-CP
              </p>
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

      {/* Security & Physical Anonymity Notice (ADR-010) */}
      <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-indigo-950 shadow-xs">
        <ShieldCheck className="h-5 w-5 shrink-0 text-[#21409A] mt-0.5" />
        <div className="text-xs sm:text-sm space-y-1">
          <div className="font-semibold text-indigo-900">
            Cam kết ẩn danh tuyệt đối (Kiến trúc phân tách bảng ADR-010):
          </div>
          <div className="text-indigo-800 leading-relaxed">
            Hệ thống tách biệt hoàn toàn danh tính cử tri (bảng{" "}
            <code className="bg-indigo-100 px-1 py-0.5 rounded text-indigo-900 font-mono">
              ees_vote_participations
            </code>
            ) và kết quả phiếu bầu (bảng{" "}
            <code className="bg-indigo-100 px-1 py-0.5 rounded text-indigo-900 font-mono">
              ees_ballots
            </code>
            ). Phiếu bầu tuyệt đối không gắn mã cử tri, không lưu timestamp chi tiết và được xáo trộn ngẫu nhiên thứ tự khi ghi vào cơ sở dữ liệu.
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

        {/* Admin Controls */}
        {isCouncilAdmin && sessionDetail && (
          <div className="flex flex-wrap items-center gap-2">
            {sessionDetail.status === "CREATED" && (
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

            {sessionDetail.status === "OPENED" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleCloseSession(sessionDetail.id)}
                className="gap-1.5 text-amber-700 border-amber-300 hover:bg-amber-50"
              >
                <Lock className="h-4 w-4" />
                Đóng hòm phiếu & Kiểm phiếu
              </Button>
            )}

            {(sessionDetail.status === "CLOSED" || sessionDetail.status === "PUBLISHED") && (
              <>
                {sessionDetail.status === "CLOSED" && (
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
                  className="gap-1.5 text-[#21409A] border-blue-200 hover:bg-blue-50"
                >
                  <FileText className="h-4 w-4" />
                  Xem biên bản kiểm phiếu
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {sessionDetail && (
        <>
          {/* Progress and Quorum Card */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
                  <p className="text-xs font-medium text-slate-500">Tiến độ đã bỏ phiếu</p>
                  <p className="text-xl font-bold text-emerald-700 mt-1">
                    {participatedVoters} / {eligibleVoters}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Tỷ lệ: {participationPercent}%</p>
                </div>
                <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                  <UserCheck className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-xs">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Trạng thái cử tri</p>
                  <div className="mt-1">
                    {sessionDetail.hasVoted ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        <Check className="h-3 w-3" /> Đã hoàn thành bỏ phiếu
                      </span>
                    ) : sessionDetail.status === "OPENED" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                        <Clock className="h-3 w-3" /> Chưa bỏ phiếu
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Hòm phiếu đang đóng</span>
                    )}
                  </div>
                  {sessionDetail.hasVoted && sessionDetail.votedAt && (
                    <p className="text-[10px] text-slate-400 mt-1 font-mono">
                      {new Date(sessionDetail.votedAt).toLocaleTimeString("vi-VN")}
                    </p>
                  )}
                </div>
                <div className="p-2.5 bg-slate-50 text-slate-600 rounded-xl">
                  <ShieldCheck className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Voted banner */}
          {sessionDetail.hasVoted && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 shadow-xs">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">
                    Bạn đã thực hiện bỏ phiếu kín thành công cho phiên này!
                  </p>
                  <p className="text-xs text-emerald-700">
                    Phiếu bầu của bạn đã được mã hóa ẩn danh và ghi vào hệ thống. Kết quả sẽ hiển thị sau khi Chủ tịch Hội đồng đóng phiên.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Candidates Voting Table */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Danh sách ứng viên xét tặng danh hiệu CSTĐCS
                </h2>
                <p className="text-xs text-slate-500">
                  Thành viên Hội đồng tích chọn Đạt / Không đạt cho từng ứng viên (Mã TC: TC-UI-P06-VOTE-01)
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
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-700">
                  <tr>
                    <th className="py-3 px-4 w-12 text-center">STT</th>
                    <th className="py-3 px-4">Họ và tên ứng viên</th>
                    <th className="py-3 px-4">Đơn vị (Khoa/Viện)</th>
                    <th className="py-3 px-4 text-center">Danh hiệu đề xuất</th>
                    {sessionDetail.status === "OPENED" && !sessionDetail.hasVoted ? (
                      <th className="py-3 px-4 text-center min-w-[280px]">Ý kiến biểu quyết</th>
                    ) : (
                      <>
                        <th className="py-3 px-4 text-center">Tán thành (Đạt)</th>
                        <th className="py-3 px-4 text-center">Không tán thành</th>
                        <th className="py-3 px-4 text-center">Tỷ lệ %</th>
                        <th className="py-3 px-4 text-center">Kết luận</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessionDetail.candidates?.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Chưa có ứng viên nào trong phiên bỏ phiếu này.
                      </td>
                    </tr>
                  ) : (
                    sessionDetail.candidates?.map((candidate, idx) => (
                      <tr key={candidate.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 text-center font-medium text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          <div>{candidate.nomineeName}</div>
                          <div className="text-xs text-slate-400 font-mono">Mã CB: {candidate.nomineeId}</div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          <div className="flex items-center gap-1.5">
                            <Building className="h-3.5 w-3.5 text-slate-400" />
                            <span>{candidate.departmentName || "Khoa CNTT"}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <Badge variant="outline" className="border-blue-200 bg-blue-50/50 text-[#21409A] text-xs">
                            Chiến sĩ thi đua cơ sở
                          </Badge>
                        </td>

                        {sessionDetail.status === "OPENED" && !sessionDetail.hasVoted ? (
                          <td className="py-3.5 px-4">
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
                          </td>
                        ) : (
                          <>
                            <td className="py-3.5 px-4 text-center font-semibold text-emerald-700 font-mono">
                              {candidate.agreeVotes !== null && candidate.agreeVotes !== undefined
                                ? `${candidate.agreeVotes} phiếu`
                                : "—"}
                            </td>
                            <td className="py-3.5 px-4 text-center font-semibold text-rose-600 font-mono">
                              {candidate.disagreeVotes !== null && candidate.disagreeVotes !== undefined
                                ? `${candidate.disagreeVotes} phiếu`
                                : "—"}
                            </td>
                            <td className="py-3.5 px-4 text-center font-bold font-mono">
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
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {candidate.isPassed !== null && candidate.isPassed !== undefined ? (
                                candidate.isPassed ? (
                                  <Badge className="bg-emerald-600 text-white text-xs gap-1">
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
                            </td>
                          </>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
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
              <Vote className="h-5 w-5 text-[#21409A]" />
              Xác nhận nộp phiếu bầu kín
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Phiếu bầu của bạn sẽ được ghi nhận ẩn danh vào hòm phiếu điện tử.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-sm text-slate-700">
            <p>
              Bạn có chắc chắn muốn nộp phiếu bầu này không? Sau khi xác nhận, hệ thống{" "}
              <strong>không cho phép sửa đổi hoặc hoàn nguyên</strong> kết quả bầu cử.
            </p>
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
              Căn cứ Điều 13 Nghị định 98/2023/NĐ-CP của Chính phủ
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
                    <table className="w-full text-left text-xs">
                      <thead className="bg-emerald-50 text-emerald-900 font-semibold border-b border-emerald-200">
                        <tr>
                          <th className="p-2">Họ tên</th>
                          <th className="p-2">Đơn vị</th>
                          <th className="p-2 text-center">Phiếu tán thành</th>
                          <th className="p-2 text-center">Tỷ lệ %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-100">
                        {resultsSummary.passedCandidates?.map((c) => (
                          <tr key={c.id}>
                            <td className="p-2 font-medium">{c.nomineeName}</td>
                            <td className="p-2 text-slate-600">{c.departmentName}</td>
                            <td className="p-2 text-center font-bold font-mono text-emerald-700">
                              {c.agreeVotes} / {resultsSummary.totalEligibleVoters}
                            </td>
                            <td className="p-2 text-center font-bold text-emerald-700 font-mono">
                              {c.voteRatio}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="p-2">Họ tên</th>
                          <th className="p-2">Đơn vị</th>
                          <th className="p-2 text-center">Phiếu tán thành</th>
                          <th className="p-2 text-center">Tỷ lệ %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {resultsSummary.failedCandidates?.map((c) => (
                          <tr key={c.id}>
                            <td className="p-2">{c.nomineeName}</td>
                            <td className="p-2 text-slate-500">{c.departmentName}</td>
                            <td className="p-2 text-center font-mono">
                              {c.agreeVotes} / {resultsSummary.totalEligibleVoters}
                            </td>
                            <td className="p-2 text-center font-mono text-slate-600">
                              {c.voteRatio}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSummaryDialogOpen(false)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
