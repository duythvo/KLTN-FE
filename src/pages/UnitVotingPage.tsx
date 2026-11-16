import { useState, useEffect } from "react";
import {
  Vote,
  CheckCircle2,
  CheckCheck,
  Check,
  X,
  Lock,
  ArrowRight,
  TrendingUp,
  Clock,
  PlayCircle,
  StopCircle,
  Users,
  QrCode,
  ArrowLeft,
  FlaskConical,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/utils";
import { UNIT_REVIEW_MESSAGES } from "@/constants/messages-unit-review";
import { VotingQrDialog } from "@/components/evaluation/VotingQrDialog";
import { evaluationApi } from "@/features/evaluation/api";
import { departmentApi } from "@/features/departments/api";
import { userApi } from "@/features/users/api";
import { useAuth } from "@/context/AuthContext";
import type { PeriodResponseDto } from "@/services/evaluation.types";
import type { DepartmentResponse } from "@/services/department.types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface UnitBallotItem {
  personalId: string;
  fullName: string;
  position: string;
  selfRating: string;
  isCstdCandidate: boolean;
  nominationTitle: string;
  agreeCstd: boolean;
  agreedVotes?: number;
}

interface VoterStatus {
  personalId: string;
  fullName: string;
  position: string;
  hasVoted: boolean;
  votedAt?: string;
}

interface VoteSessionState {
  status: "NOT_STARTED" | "OPEN" | "CLOSED";
  startedAt?: number;
  expiresAt?: number;
  durationMinutes: number;
}

export default function UnitVotingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");

  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"ballot" | "results" | "voters">("ballot");
  const [openVotingQrModal, setOpenVotingQrModal] = useState<boolean>(false);

  // State bỏ phiếu của cử tri
  const [ballotItems, setBallotItems] = useState<UnitBallotItem[]>([]);
  const [voters, setVoters] = useState<VoterStatus[]>([]);
  const [hasVoted, setHasVoted] = useState<boolean>(false);
  const [submittingBallot, setSubmittingBallot] = useState(false);

  // Số lượng đại biểu dự họp
  const [attendeeCount, setAttendeeCount] = useState<number>(10);

  // Quản lý phiên bỏ phiếu (Dành cho Trưởng khoa / Chủ trì)
  const [selectedDuration, setSelectedDuration] = useState<number>(15); // Mặc định 15 phút
  const [session, setSession] = useState<VoteSessionState>({
    status: "NOT_STARTED",
    durationMinutes: 15,
  });
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>(15 * 60);

  // Quyền quản lý bỏ phiếu
  const isUnitManager =
    user?.roles?.some(
      (r) =>
        r.name === "TRUONG_KHOA" ||
        r.name === "TRUONG_DON_VI" ||
        r.name === "QUAN_TRI_VIEN_KHOA" ||
        r.name === "THU_KY" ||
        r.name === "ADMIN" ||
        r.name === "QUAN_TRI_VIEN_HE_THONG"
    ) || false;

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

  // Countdown timer cho phiên bỏ phiếu
  useEffect(() => {
    if (session.status !== "OPEN" || !session.expiresAt) return;

    const interval = setInterval(() => {
      const diff = Math.max(0, Math.floor((session.expiresAt! - Date.now()) / 1000));
      setTimeLeftSeconds(diff);
      if (diff <= 0) {
        setSession((prev) => ({ ...prev, status: "CLOSED" }));
        toast.warning(UNIT_REVIEW_MESSAGES.ballotBoxExpired);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [session.status, session.expiresAt]);

  const loadData = async (periodId: string, deptId: string) => {
    if (!periodId || !deptId) return;
    setLoading(true);
    try {
      const data = await evaluationApi.getDepartmentEvaluations(deptId, periodId);
      const totalStaff = (data || []).length;
      const count = totalStaff > 0 ? totalStaff : 10;
      setAttendeeCount(count);

      // Khởi tạo phiếu bầu: Bỏ phiếu kín chỉ áp dụng cho Chiến sĩ thi đua cơ sở (CSTĐCS)
      const initialBallots: UnitBallotItem[] = (data || []).map((s) => {
        const isCstd =
          s.registeredTitles?.includes("TITLE_CSTDCS") ||
          s.selfRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU";
        return {
          personalId: s.personalId || "",
          fullName: s.fullName || "Cán bộ",
          position: s.isManager ? "Cán bộ quản lý" : "Giảng viên",
          selfRating: s.selfRating || "HOAN_THANH_TOT_NHIEM_VU",
          isCstdCandidate: isCstd,
          nominationTitle: isCstd ? "Chiến sĩ thi đua cơ sở" : "Lao động tiên tiến",
          agreeCstd: true,
          agreedVotes: count,
        };
      });

      setBallotItems(initialBallots);

      // Khởi tạo danh sách cử tri đơn vị
      const initialVoters: VoterStatus[] = (data || []).map((s) => ({
        personalId: s.personalId || "",
        fullName: s.fullName || "Cán bộ",
        position: s.isManager ? "Cán bộ quản lý" : "Giảng viên",
        hasVoted: false,
      }));

      // Kiểm tra trạng thái đã bỏ phiếu lưu trong LocalStorage
      const votersKey = `unit_voters_state_${periodId}_${deptId}`;
      const savedVotersStr = localStorage.getItem(votersKey);
      if (savedVotersStr) {
        try {
          const parsed = JSON.parse(savedVotersStr);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setVoters(parsed);
          } else {
            setVoters(initialVoters);
          }
        } catch {
          setVoters(initialVoters);
        }
      } else {
        setVoters(initialVoters);
      }

      // Khôi phục phiên bỏ phiếu
      const sessionKey = `unit_vote_session_${periodId}_${deptId}`;
      const savedSession = localStorage.getItem(sessionKey);
      if (savedSession) {
        try {
          const parsed = JSON.parse(savedSession);
          setSession(parsed);
          if (parsed.expiresAt) {
            const diff = Math.max(0, Math.floor((parsed.expiresAt - Date.now()) / 1000));
            setTimeLeftSeconds(diff);
            if (diff <= 0) {
              setSession((prev) => ({ ...prev, status: "CLOSED" }));
            }
          }
        } catch {
          // ignore
        }
      }

      // Kiểm tra xem cá nhân user này đã bỏ phiếu chưa
      const votedKey = `unit_vote_submitted_${periodId}_${deptId}_${user?.id || "user"}`;
      const savedVoted = localStorage.getItem(votedKey);
      if (savedVoted) {
        setHasVoted(true);
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.loadUnitStaffFailed));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPeriodId && selectedDeptId) {
      loadData(selectedPeriodId, selectedDeptId);
    }
  }, [selectedPeriodId, selectedDeptId]);

  // Hành động cử tri: thay đổi biểu quyết danh hiệu CSTĐCS (Đồng ý / Không đồng ý)
  const handleToggleAgreeCstd = (idx: number, agree: boolean) => {
    setBallotItems((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], agreeCstd: agree };
      return next;
    });
  };

  // Tán thành toàn bộ ứng viên Chiến sĩ thi đua cơ sở
  const handleAgreeAllCstd = () => {
    setBallotItems((prev) =>
      prev.map((item) => ({
        ...item,
        agreeCstd: true,
      }))
    );
    toast.success(UNIT_REVIEW_MESSAGES.agreeAllSuccess);
  };

  // Nộp phiếu biểu quyết kín
  const handleSubmitBallot = () => {
    if (session.status === "CLOSED") {
      toast.error(UNIT_REVIEW_MESSAGES.ballotBoxLocked);
      return;
    }

    setSubmittingBallot(true);
    setTimeout(() => {
      const votedKey = `unit_vote_submitted_${selectedPeriodId}_${selectedDeptId}_${user?.id || "user"}`;
      localStorage.setItem(votedKey, "true");
      setHasVoted(true);
      setSubmittingBallot(false);

      // Cập nhật trạng thái cử tri trong danh sách
      const myId = user?.personalId || "";
      const updatedVoters = voters.map((v) =>
        v.personalId === myId || v.fullName === user?.fullName
          ? { ...v, hasVoted: true, votedAt: new Date().toLocaleTimeString("vi-VN") }
          : v
      );
      setVoters(updatedVoters);
      localStorage.setItem(`unit_voters_state_${selectedPeriodId}_${selectedDeptId}`, JSON.stringify(updatedVoters));

      toast.success(UNIT_REVIEW_MESSAGES.submitBallotSuccess);
    }, 600);
  };

  // ── MỞ PHIÊN BỎ PHIẾU CỦA TRƯỞNG KHOA ──
  const handleStartSession = () => {
    const expiresAt = Date.now() + selectedDuration * 60 * 1000;
    const newSession: VoteSessionState = {
      status: "OPEN",
      durationMinutes: selectedDuration,
      startedAt: Date.now(),
      expiresAt,
    };
    setSession(newSession);
    setTimeLeftSeconds(selectedDuration * 60);
    localStorage.setItem(`unit_vote_session_${selectedPeriodId}_${selectedDeptId}`, JSON.stringify(newSession));
    setOpenVotingQrModal(true);
    toast.success(UNIT_REVIEW_MESSAGES.openBallotBoxSuccess);
  };

  // KHÓA PHIÊN BỎ PHIẾU
  const handleCloseSession = () => {
    const closedSession: VoteSessionState = {
      ...session,
      status: "CLOSED",
      expiresAt: Date.now(),
    };
    setSession(closedSession);
    setTimeLeftSeconds(0);
    localStorage.setItem(`unit_vote_session_${selectedPeriodId}_${selectedDeptId}`, JSON.stringify(closedSession));
    toast.info(UNIT_REVIEW_MESSAGES.closeBallotBoxSuccess);
  };

  // GIA HẠN THÊM 5 PHÚT
  const handleExtendSession = () => {
    const addedMs = 5 * 60 * 1000;
    const expiresAt = Math.max(Date.now(), session.expiresAt || Date.now()) + addedMs;
    const updated: VoteSessionState = {
      ...session,
      status: "OPEN",
      expiresAt,
    };
    setSession(updated);
    setTimeLeftSeconds(Math.floor((expiresAt - Date.now()) / 1000));
    localStorage.setItem(`unit_vote_session_${selectedPeriodId}_${selectedDeptId}`, JSON.stringify(updated));
    toast.success(UNIT_REVIEW_MESSAGES.extendBallotBoxSuccess);
  };

  // ── MÔ PHỎNG TẤT CẢ CỬ TRI BỎ PHIẾU (DEV TEST) ──
  const handleSimulateAllVote = async () => {
    try {
      // 1. Đánh dấu tất cả cử tri đã bỏ phiếu
      const allVoted = voters.map((v, i) => ({
        ...v,
        hasVoted: true,
        votedAt: new Date(Date.now() - (voters.length - i) * 12000).toLocaleTimeString("vi-VN"),
      }));
      setVoters(allVoted);
      localStorage.setItem(`unit_voters_state_${selectedPeriodId}_${selectedDeptId}`, JSON.stringify(allVoted));

      // 2. Ghi nhận phiếu người dùng hiện tại
      const votedKey = `unit_vote_submitted_${selectedPeriodId}_${selectedDeptId}_${user?.id || "user"}`;
      localStorage.setItem(votedKey, "true");
      setHasVoted(true);

      // 3. Khóa phiên bỏ phiếu
      const closedSession: VoteSessionState = {
        ...session,
        status: "CLOSED",
        expiresAt: Date.now(),
      };
      setSession(closedSession);
      setTimeLeftSeconds(0);
      localStorage.setItem(`unit_vote_session_${selectedPeriodId}_${selectedDeptId}`, JSON.stringify(closedSession));

      // 4. Lưu kết quả kiểm phiếu đồng bộ sang Step 2
      const totalVotedCount = voters.length > 0 ? voters.length : attendeeCount || 10;
      const syncResult = {
        attendeeCount: totalVotedCount,
        syncedAt: new Date().toISOString(),
        nominations: ballotItems
          .filter((b) => b.isCstdCandidate)
          .map((b, idx) => ({
            personalId: b.personalId,
            fullName: b.fullName,
            awardTitle: "TITLE_CSTDCS",
            voteCount: idx === 0 ? totalVotedCount : Math.max(1, totalVotedCount - idx),
            voteTotal: totalVotedCount,
            votePercentage: idx === 0 ? 100 : Math.round(((totalVotedCount - idx) / totalVotedCount) * 100),
          })),
      };
      localStorage.setItem(`unit_voting_sync_result_${selectedPeriodId}_${selectedDeptId}`, JSON.stringify(syncResult));

      // 5. Nếu đơn vị là CNTT thì gọi dev seed backend để NeonDB cũng được đồng bộ ngay
      if (selectedDept?.departmentCode === "CNTT" || selectedDept?.id === "CNTT") {
        try {
          await evaluationApi.seedUnitVoting("CNTT", selectedPeriodId);
        } catch {
          // backend seed may fail if already exists
        }
      }

      toast.success(UNIT_REVIEW_MESSAGES.simulateVotesSuccess);
      setActiveTab("results");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, UNIT_REVIEW_MESSAGES.simulateVotesFailed));
    }
  };

  // Đồng bộ kết quả biểu quyết sang trang Lập Tờ trình (Bước 2: Bỏ phiếu cuộc họp)
  const handleSyncToProposal = () => {
    const totalVotedCount = voters.filter((v) => v.hasVoted).length || attendeeCount || 10;
    const syncResult = {
      attendeeCount: totalVotedCount,
      syncedAt: new Date().toISOString(),
      nominations: ballotItems
        .filter((b) => b.isCstdCandidate)
        .map((b) => ({
          personalId: b.personalId,
          fullName: b.fullName,
          awardTitle: "TITLE_CSTDCS",
          voteCount: totalVotedCount,
          voteTotal: totalVotedCount,
          votePercentage: 100,
        })),
    };
    localStorage.setItem(`unit_voting_sync_result_${selectedPeriodId}_${selectedDeptId}`, JSON.stringify(syncResult));
    toast.success(UNIT_REVIEW_MESSAGES.syncResultsSuccess);
    navigate("/unit/quality-evaluation?tab=voting");
  };

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const selectedDept = departments.find((d) => d.id === selectedDeptId);

  // Thống kê số cử tri
  const votedCount = voters.filter((v) => v.hasVoted).length;
  const totalVotersCount = voters.length;
  const participationRate = totalVotersCount > 0 ? Math.round((votedCount / totalVotersCount) * 100) : 0;

  // Định dạng đồng hồ đếm ngược
  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* Quay lại Hồ sơ đơn vị */}
      <div className="flex items-center justify-between">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => navigate("/unit/quality-evaluation?tab=meeting_individual")}
          className="gap-1.5 pl-0 text-xs font-medium text-slate-600 hover:bg-transparent hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại
        </Button>
      </div>

      <PageHeader
        breadcrumbs={[{ label: "Đánh giá & bình xét đơn vị" }, { label: "Bỏ phiếu kín" }]}
        title="Bỏ phiếu kín đơn vị"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Label className="text-xs font-semibold text-slate-700">Đợt:</Label>
              <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
                <SelectTrigger className="h-8 text-xs w-[170px] bg-white">
                  <SelectValue placeholder="Chọn đợt" />
                </SelectTrigger>
                <SelectContent>
                  {periods.map((p) => (
                    <SelectItem key={p.id} value={p.id} className="text-xs">
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1.5">
              <Label className="text-xs font-semibold text-slate-700">Đơn vị:</Label>
              <Select value={selectedDeptId} onValueChange={setSelectedDeptId}>
                <SelectTrigger className="h-8 text-xs w-[200px] bg-white">
                  <SelectValue placeholder="Chọn đơn vị" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id} className="text-xs">
                      {d.departmentName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              size="sm"
              onClick={() => setOpenVotingQrModal(true)}
              className="h-8 gap-1.5 bg-[#21409A] text-xs text-white shadow-xs hover:bg-[#1a347d]"
              title="Mở mã QR để chiếu cho hội trường quét"
            >
              <QrCode className="h-4 w-4" />
              Chiếu QR
            </Button>
          </div>
        }
      />

      {/* BAN ĐIỀU HÀNH PHIÊN BỎ PHIẾU CỦA TRƯỞNG KHOA */}
      <Card className="border border-slate-200 bg-white shadow-xs">
        <CardContent className="p-4 md:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Trạng thái & Đồng hồ đếm ngược */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Hòm phiếu:</span>
                {session.status === "OPEN" ? (
                  <Badge variant="outline" className="flex items-center gap-1 border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-600"></span>
                    Đang mở
                  </Badge>
                ) : session.status === "CLOSED" ? (
                  <Badge variant="outline" className="flex items-center gap-1 border-red-200 bg-red-50 text-xs font-medium text-red-600">
                    <Lock className="h-4 w-4" />
                    Đã khóa
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-slate-200 text-xs font-medium text-slate-600">
                    Chưa mở
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono shadow-2xs">
                  <Clock className={`h-4 w-4 ${session.status === "OPEN" ? "text-amber-600" : "text-slate-400"}`} />
                  <span className="font-sans text-xs text-slate-500">Còn lại:</span>
                  <span className={`text-base font-bold ${timeLeftSeconds < 120 && session.status === "OPEN" ? "text-red-600" : "text-slate-900"}`}>
                    {session.status === "OPEN" ? formatTimer(timeLeftSeconds) : "00:00"}
                  </span>
                </div>

                <div className="text-xs text-slate-600">
                  Đã bỏ phiếu: <strong>{votedCount}/{totalVotersCount || attendeeCount}</strong> ({participationRate}%)
                </div>
              </div>
            </div>

            {/* Thao tác điều khiển của Trưởng khoa & Dev Test */}
            <div className="flex flex-wrap items-center gap-2">
              {isUnitManager && (
                <>
                  {session.status !== "OPEN" ? (
                    <div className="flex items-center gap-1.5">
                      <Select
                        value={String(selectedDuration)}
                        onValueChange={(v) => setSelectedDuration(Number(v))}
                      >
                        <SelectTrigger className="h-8 text-xs w-[110px] bg-white">
                          <SelectValue placeholder="Thời hạn" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="5" className="text-xs">5 phút</SelectItem>
                          <SelectItem value="10" className="text-xs">10 phút</SelectItem>
                          <SelectItem value="15" className="text-xs">15 phút</SelectItem>
                          <SelectItem value="30" className="text-xs">30 phút</SelectItem>
                          <SelectItem value="60" className="text-xs">60 phút</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        size="sm"
                        onClick={handleStartSession}
                        className="h-8 gap-1.5 bg-[#21409A] text-xs text-white hover:bg-[#1a347d]"
                      >
                        <PlayCircle className="h-4 w-4" />
                        Mở hòm phiếu
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleExtendSession}
                        className="h-8 gap-1.5 text-xs"
                      >
                        <Clock className="h-4 w-4" />
                        +5 phút
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={handleCloseSession}
                        className="h-8 gap-1.5 text-xs"
                      >
                        <StopCircle className="h-4 w-4" />
                        Khóa hòm phiếu
                      </Button>
                    </div>
                  )}
                </>
              )}

              {/* Nút Dev Test mô phỏng tất cả cử tri bỏ phiếu */}
              <Button
                size="sm"
                variant="outline"
                onClick={handleSimulateAllVote}
                className="h-8 gap-1.5 text-xs"
                title="Mô phỏng toàn bộ cử tri nộp phiếu (Dev Test)"
              >
                <FlaskConical className="h-4 w-4" />
                Mô phỏng bỏ phiếu
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Thông tin cử tri đang đăng nhập */}
      <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#21409A]/10 text-sm font-bold text-[#21409A]">
          {user?.fullName?.split(" ").slice(-1)[0]?.charAt(0) || "U"}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold leading-tight text-slate-900">
            {user?.fullName || "—"}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            Mã: {user?.personalId || "—"} • {user?.departmentName || selectedDept?.departmentName || "—"}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "ballot" | "results" | "voters")} className="space-y-4">
        <TabsList className="h-auto max-w-full flex-wrap justify-start">
          <TabsTrigger value="ballot" className="gap-1.5 text-xs">
            <Vote className="h-4 w-4" />
            Phiếu bầu ({ballotItems.filter((b) => b.isCstdCandidate).length})
          </TabsTrigger>
          <TabsTrigger value="voters" className="gap-1.5 text-xs">
            <Users className="h-4 w-4" />
            Cử tri ({votedCount}/{totalVotersCount || attendeeCount})
          </TabsTrigger>
          <TabsTrigger value="results" className="gap-1.5 text-xs">
            <TrendingUp className="h-4 w-4" />
            Kết quả
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: PHIẾU BIỂU QUYẾT CỦA CỬ TRI */}
        <TabsContent value="ballot" className="space-y-4">
          {hasVoted ? (
            <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <h3 className="text-base font-semibold text-slate-900">Bạn đã gửi phiếu bầu</h3>
              <p className="mx-auto max-w-xl text-sm text-slate-700">
                Phiếu cho {ballotItems.filter((b) => b.isCstdCandidate).length} ứng viên CSTĐCS
                {selectedDept?.departmentName ? ` thuộc ${selectedDept.departmentName}` : ""}
                {selectedPeriod?.academicYear ? `, năm học ${selectedPeriod.academicYear}` : ""} đã được ghi nhận ẩn danh.
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveTab("results")}
                  className="bg-white text-xs"
                >
                  Xem kết quả
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const votedKey = `unit_vote_submitted_${selectedPeriodId}_${selectedDeptId}_${user?.id || "user"}`;
                    localStorage.removeItem(votedKey);
                    setHasVoted(false);
                    toast.info(UNIT_REVIEW_MESSAGES.ballotReopened);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Bỏ phiếu lại
                </Button>
              </div>
            </div>
          ) : session.status === "NOT_STARTED" ? (
            <div className="space-y-4 rounded-lg border border-amber-200 bg-amber-50 p-8 text-center">
              <Clock className="mx-auto h-8 w-8 text-amber-600" />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-900">Chưa mở hòm phiếu</h3>
                <p className="mx-auto max-w-md text-sm text-slate-700">
                  Màn hình sẽ cho phép bỏ phiếu khi chủ trì mở hòm phiếu.
                </p>
              </div>
              {isUnitManager && (
                <Button
                  size="sm"
                  onClick={handleStartSession}
                  className="h-9 gap-1.5 bg-[#21409A] px-5 text-xs text-white hover:bg-[#1a347d]"
                >
                  <PlayCircle className="h-4 w-4" />
                  Mở hòm phiếu
                </Button>
              )}
            </div>
          ) : session.status === "CLOSED" ? (
            <div className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-6 text-center">
              <Lock className="mx-auto h-8 w-8 text-red-600" />
              <h3 className="text-base font-semibold text-slate-900">Hòm phiếu đã khóa</h3>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setActiveTab("results")}
                className="bg-white text-xs"
              >
                Xem kết quả
              </Button>
            </div>
          ) : (
            <Card className="border-slate-200 shadow-xs">
              <CardHeader className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-3 md:flex-row md:items-center">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Phiếu bầu CSTĐCS{selectedDept?.departmentName ? ` — ${selectedDept.departmentName}` : ""}
                </CardTitle>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleAgreeAllCstd}
                  className="gap-1.5 text-xs"
                >
                  <CheckCheck className="h-4 w-4" />
                  Đồng ý tất cả
                </Button>
              </CardHeader>
              <CardContent className="pt-4">
                {loading ? (
                  <div className="py-12 text-center text-xs text-slate-500">Đang tải danh sách nhân sự đơn vị...</div>
                ) : ballotItems.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500">Chưa có cán bộ nộp hồ sơ đánh giá.</div>
                ) : (
                  <>
                    {/* BẢNG DESKTOP / MÁY CHIẾU (từ md trở lên) */}
                    <div className="hidden md:block">
                      <Table>
                        <TableHeader className="bg-slate-50">
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="w-12 text-center text-xs font-semibold text-slate-700">STT</TableHead>
                            <TableHead className="text-xs font-semibold text-slate-700">Cán bộ / Viên chức</TableHead>
                            <TableHead className="text-xs font-semibold text-slate-700">Xếp loại</TableHead>
                            <TableHead className="text-xs font-semibold text-slate-700">Danh hiệu đề xuất</TableHead>
                            <TableHead className="text-center text-xs font-semibold text-slate-700">Ý kiến CSTĐCS</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody className="text-xs">
                          {ballotItems.map((item, idx) => (
                            <TableRow key={item.personalId || idx}>
                              <TableCell className="text-center font-medium text-slate-500">{idx + 1}</TableCell>
                              <TableCell>
                                <strong className="block text-[13px] text-slate-900">{item.fullName}</strong>
                                <span className="font-mono text-xs text-slate-500">{item.personalId} • {item.position}</span>
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline" className="bg-slate-50 text-xs font-medium">
                                  {item.selfRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
                                    ? "Xuất sắc nhiệm vụ"
                                    : item.selfRating === "HOAN_THANH_TOT_NHIEM_VU"
                                    ? "Hoàn thành tốt"
                                    : item.selfRating}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className={
                                    item.isCstdCandidate
                                      ? "border-amber-200 bg-amber-50 text-xs font-medium text-amber-700"
                                      : "border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
                                  }
                                >
                                  {item.nominationTitle}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center">
                                {item.isCstdCandidate ? (
                                  <div className="flex items-center justify-center gap-2">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant={item.agreeCstd ? "default" : "outline"}
                                      onClick={() => handleToggleAgreeCstd(idx, true)}
                                      className={`h-8 gap-1.5 text-xs ${item.agreeCstd ? "bg-emerald-600 text-white hover:bg-emerald-700" : ""}`}
                                    >
                                      <Check className="h-4 w-4" /> Đồng ý
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant={!item.agreeCstd ? "default" : "outline"}
                                      onClick={() => handleToggleAgreeCstd(idx, false)}
                                      className={`h-8 gap-1.5 text-xs ${!item.agreeCstd ? "bg-red-600 text-white hover:bg-red-700" : ""}`}
                                    >
                                      <X className="h-4 w-4" /> Không đồng ý
                                    </Button>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-500">Không bỏ phiếu CSTĐCS</span>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>

                    {/* THẺ BỎ PHIẾU CẢM ỨNG DI ĐỘNG (md:hidden) */}
                    <div className="space-y-3.5 pb-16 md:hidden">
                      {ballotItems.map((item, idx) => (
                        <div
                          key={item.personalId || idx}
                          className={`rounded-lg border p-3.5 shadow-2xs transition-all ${
                            item.isCstdCandidate
                              ? item.agreeCstd
                                ? "border-emerald-200 bg-emerald-50"
                                : "border-red-200 bg-red-50"
                              : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold leading-tight text-slate-900">
                                {item.fullName}
                              </div>
                              <div className="mt-0.5 font-mono text-xs text-slate-500">
                                {item.personalId} • {item.position}
                              </div>
                            </div>
                            <Badge
                              variant="outline"
                              className={
                                item.isCstdCandidate
                                  ? "shrink-0 border-amber-200 bg-amber-50 text-xs font-medium text-amber-700"
                                  : "shrink-0 border-slate-200 bg-white text-xs font-medium text-slate-700"
                              }
                            >
                              {item.isCstdCandidate ? "Ứng viên CSTĐCS" : "Lao động tiên tiến"}
                            </Badge>
                          </div>

                          {item.isCstdCandidate ? (
                            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2.5">
                              <Button
                                type="button"
                                variant={item.agreeCstd ? "default" : "outline"}
                                onClick={() => handleToggleAgreeCstd(idx, true)}
                                className={`h-11 gap-1.5 text-sm font-semibold ${item.agreeCstd ? "bg-emerald-600 text-white hover:bg-emerald-700" : "bg-white"}`}
                              >
                                <Check className="h-4 w-4" />
                                Đồng ý
                              </Button>
                              <Button
                                type="button"
                                variant={!item.agreeCstd ? "default" : "outline"}
                                onClick={() => handleToggleAgreeCstd(idx, false)}
                                className={`h-11 gap-1.5 text-sm font-semibold ${!item.agreeCstd ? "bg-red-600 text-white hover:bg-red-700" : "bg-white"}`}
                              >
                                <X className="h-4 w-4" />
                                Không đồng ý
                              </Button>
                            </div>
                          ) : (
                            <div className="mt-2 text-xs text-slate-500">
                              Không thuộc diện bỏ phiếu CSTĐCS
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* THANH NỘP PHIẾU CỐ ĐỊNH DƯỚI ĐÁY MÀN HÌNH DI ĐỘNG (md:hidden) */}
                    {!hasVoted && ballotItems.length > 0 && (
                      <div className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-between gap-3 border-t border-slate-200 bg-white p-3 shadow-xs md:hidden">
                        <div className="text-xs font-semibold text-[#21409A]">
                          {ballotItems.filter((b) => b.isCstdCandidate).length} ứng viên CSTĐCS
                        </div>
                        <Button
                          onClick={handleSubmitBallot}
                          disabled={submittingBallot}
                          className="h-10 shrink-0 gap-1.5 bg-[#21409A] px-5 text-sm font-semibold text-white hover:bg-[#1a347d]"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {submittingBallot ? "Đang gửi..." : "Gửi phiếu"}
                        </Button>
                      </div>
                    )}
                  </>
                )}

                {ballotItems.length > 0 && !hasVoted && (
                  <div className="hidden items-center justify-between gap-3 border-t border-slate-200 pt-5 md:flex">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Lock className="h-4 w-4" />
                      Phiếu được ghi nhận ẩn danh.
                    </div>
                    <Button
                      size="sm"
                      onClick={handleSubmitBallot}
                      disabled={submittingBallot}
                      className="h-9 gap-1.5 bg-[#21409A] px-6 text-xs text-white hover:bg-[#1a347d]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {submittingBallot ? "Đang gửi..." : "Nộp phiếu"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* TAB 2: CỬ TRI & TIẾN ĐỘ BỎ PHIẾU */}
        <TabsContent value="voters" className="space-y-4">
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-3 md:flex-row md:items-center">
              <div>
                <CardTitle className="text-base font-semibold text-slate-900">Cử tri cuộc họp</CardTitle>
                <p className="mt-0.5 text-xs text-slate-500">Chỉ ghi nhận thời gian nộp phiếu, không lưu nội dung bầu.</p>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">
                  Đã bỏ phiếu: {votedCount}/{totalVotersCount || attendeeCount}
                </Badge>
                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-xs font-medium text-amber-700">
                  Chưa bỏ phiếu: {(totalVotersCount || attendeeCount) - votedCount}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {voters.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">Chưa có danh sách cử tri.</div>
              ) : (
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-12 text-center text-xs font-semibold text-slate-700">STT</TableHead>
                      <TableHead className="text-xs font-semibold text-slate-700">Mã CB</TableHead>
                      <TableHead className="text-xs font-semibold text-slate-700">Họ và tên</TableHead>
                      <TableHead className="text-xs font-semibold text-slate-700">Chức vụ</TableHead>
                      <TableHead className="text-center text-xs font-semibold text-slate-700">Trạng thái</TableHead>
                      <TableHead className="text-center text-xs font-semibold text-slate-700">Thời gian nộp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs">
                    {voters.map((v, idx) => (
                      <TableRow key={v.personalId || idx}>
                        <TableCell className="text-center font-medium text-slate-500">{idx + 1}</TableCell>
                        <TableCell className="font-mono font-medium text-slate-700">{v.personalId}</TableCell>
                        <TableCell className="font-semibold text-slate-900">{v.fullName}</TableCell>
                        <TableCell className="text-slate-500">{v.position}</TableCell>
                        <TableCell className="text-center">
                          {v.hasVoted ? (
                            <Badge variant="outline" className="mx-auto flex w-fit items-center justify-center gap-1 border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">
                              <Check className="h-4 w-4" /> Đã bỏ phiếu
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-amber-200 bg-amber-50 text-xs font-medium text-amber-700">
                              Chưa bỏ phiếu
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-center font-mono text-xs text-slate-500">
                          {v.hasVoted ? (v.votedAt || "Vừa xong") : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: KẾT QUẢ KIỂM PHIẾU CUỘC HỌP ĐƠN VỊ */}
        <TabsContent value="results" className="space-y-4">
          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-3 md:flex-row md:items-center">
              <div>
                <CardTitle className="text-base font-semibold text-slate-900">Kết quả bỏ phiếu CSTĐCS</CardTitle>
                <p className="mt-0.5 text-xs text-slate-500">
                  {votedCount || attendeeCount}/{attendeeCount} đại biểu tham gia biểu quyết
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isUnitManager && (
                  <div className="flex items-center gap-1.5">
                    <Label className="text-xs font-medium text-slate-500">Tổng đại biểu:</Label>
                    <Input
                      type="number"
                      min={1}
                      className="h-8 w-16 px-2 text-center text-xs font-semibold"
                      value={attendeeCount}
                      onChange={(e) => setAttendeeCount(Math.max(1, parseInt(e.target.value) || 1))}
                    />
                  </div>
                )}
                <Button
                  size="sm"
                  onClick={handleSyncToProposal}
                  className="gap-1.5 bg-[#21409A] text-xs text-white hover:bg-[#1a347d]"
                >
                  <ArrowRight className="h-4 w-4" />
                  Đồng bộ kết quả
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12 text-center text-xs font-semibold text-slate-700">STT</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Cán bộ / Viên chức</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Xếp loại</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-700">Danh hiệu đề xuất</TableHead>
                    <TableHead className="text-center text-xs font-semibold text-slate-700">Phiếu tán thành</TableHead>
                    <TableHead className="text-center text-xs font-semibold text-slate-700">Tỷ lệ</TableHead>
                    <TableHead className="text-center text-xs font-semibold text-slate-700">Kết luận</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="text-xs">
                  {ballotItems.map((item, idx) => {
                    const agreed = item.agreedVotes ?? attendeeCount;
                    const agreePercent = attendeeCount > 0 ? Math.round((agreed / attendeeCount) * 100) : 0;
                    return (
                      <TableRow key={item.personalId || idx}>
                        <TableCell className="text-center font-medium text-slate-500">{idx + 1}</TableCell>
                        <TableCell>
                          <strong className="block text-[13px] text-slate-900">{item.fullName}</strong>
                          <span className="font-mono text-xs text-slate-500">{item.personalId} • {item.position}</span>
                        </TableCell>
                        <TableCell className="font-medium text-slate-800">
                          {item.selfRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
                            ? "Hoàn thành xuất sắc nhiệm vụ"
                            : item.selfRating === "HOAN_THANH_TOT_NHIEM_VU"
                            ? "Hoàn thành tốt nhiệm vụ"
                            : "Hoàn thành nhiệm vụ"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              item.isCstdCandidate
                                ? "border-amber-200 bg-amber-50 text-xs font-medium text-amber-700"
                                : "border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
                            }
                          >
                            {item.nominationTitle}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center font-semibold text-slate-800">
                          {item.isCstdCandidate ? `${agreed} / ${attendeeCount} phiếu` : "—"}
                        </TableCell>
                        <TableCell className="text-center font-mono font-semibold text-slate-900">
                          {item.isCstdCandidate ? `${agreePercent}%` : "—"}
                        </TableCell>
                        <TableCell className="text-center">
                          {item.isCstdCandidate ? (
                            agreePercent >= 70 ? (
                              <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-700">Đạt (≥ 70%)</Badge>
                            ) : (
                              <Badge variant="outline" className="border-red-200 bg-red-50 text-xs font-medium text-red-600">Chưa đạt</Badge>
                            )
                          ) : (
                            <Badge variant="outline" className="border-slate-200 bg-slate-50 text-xs font-medium text-slate-700">Đạt chuẩn LĐTT</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <VotingQrDialog
        open={openVotingQrModal}
        onOpenChange={setOpenVotingQrModal}
        periodId={selectedPeriodId}
        departmentId={selectedDeptId}
        periodName={selectedPeriod?.name}
        departmentName={selectedDept?.departmentName}
        attendeeCount={attendeeCount}
      />
    </div>
  );
}
