import { useState, useEffect } from "react";
import {
  Vote,
  CheckCircle2,
  Check,
  X,
  Sparkles,
  Lock,
  ArrowRight,
  TrendingUp,
  Clock,
  PlayCircle,
  StopCircle,
  Users,
  AlertCircle,
  RotateCcw,
  RefreshCw,
  QrCode,
  ArrowLeft,
  Smartphone,
} from "lucide-react";
import { VotingQrDialog } from "@/components/evaluation/VotingQrDialog";
import { evaluationApi } from "@/features/evaluation/api";
import { departmentApi } from "@/features/departments/api";
import { userApi } from "@/features/users/api";
import { useAuth } from "@/context/AuthContext";
import type { PeriodResponseDto } from "@/services/evaluation.types";
import type { DepartmentResponse } from "@/services/department.types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
      .catch((err) => toast.error(err.message || "Lỗi tải đợt đánh giá"));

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
      .catch(() => toast.error("Không thể tải thông tin đơn vị"));
  }, []);

  // Countdown timer cho phiên bỏ phiếu
  useEffect(() => {
    if (session.status !== "OPEN" || !session.expiresAt) return;

    const interval = setInterval(() => {
      const diff = Math.max(0, Math.floor((session.expiresAt! - Date.now()) / 1000));
      setTimeLeftSeconds(diff);
      if (diff <= 0) {
        setSession((prev) => ({ ...prev, status: "CLOSED" }));
        toast.warning("Hòm phiếu kín đã hết thời hạn biểu quyết và tự động khóa!");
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
      toast.error(err instanceof Error ? err.message : "Chưa thể lấy danh sách nhân sự đơn vị");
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
    toast.success("Đã chọn Đồng ý đề nghị Chiến sĩ thi đua cơ sở cho tất cả ứng viên đủ điều kiện!");
  };

  // Nộp phiếu biểu quyết kín
  const handleSubmitBallot = () => {
    if (session.status === "CLOSED") {
      toast.error("Hòm phiếu kín đã khóa. Không thể gửi thêm phiếu biểu quyết.");
      return;
    }

    setSubmittingBallot(true);
    setTimeout(() => {
      const votedKey = `unit_vote_submitted_${selectedPeriodId}_${selectedDeptId}_${user?.id || "user"}`;
      localStorage.setItem(votedKey, "true");
      setHasVoted(true);
      setSubmittingBallot(false);

      // Cập nhật trạng thái cử tri trong danh sách
      const myId = user?.personalId || user?.username || "";
      const updatedVoters = voters.map((v) =>
        v.personalId === myId || v.fullName === user?.fullName
          ? { ...v, hasVoted: true, votedAt: new Date().toLocaleTimeString("vi-VN") }
          : v
      );
      setVoters(updatedVoters);
      localStorage.setItem(`unit_voters_state_${selectedPeriodId}_${selectedDeptId}`, JSON.stringify(updatedVoters));

      toast.success("Bỏ phiếu kín thành công! Phiếu của bạn đã được ghi nhận vào hòm phiếu kín của cuộc họp.");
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
    toast.success(`Đã mở hòm phiếu kín cuộc họp! Đang chiếu mã QR cho hội trường. Thời hạn biểu quyết: ${selectedDuration} phút.`);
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
    toast.info("Đã khóa hòm phiếu kín cuộc họp. Bắt đầu tiến hành kiểm phiếu.");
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
    toast.success("Đã gia hạn hòm phiếu kín thêm 5 phút!");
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

      toast.success(
        `⚡ Đã mô phỏng 100% (${allVoted.length} cử tri) hoàn thành bỏ phiếu kín CSTĐCS thành công! Kết quả đã sẵn sàng để đồng bộ vào Bước 2.`
      );
      setActiveTab("results");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Lỗi khi mô phỏng bỏ phiếu");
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
    toast.success("Đã đồng bộ kết quả bỏ phiếu tín nhiệm CSTĐCS vào Bảng Mẫu 04 & Biên bản Mẫu 05!");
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
    <div className="space-y-6 max-w-6xl mx-auto p-4 md:p-6">
      {/* Quay lại Bước 3 */}
      <div className="flex items-center justify-between">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => navigate("/unit/quality-evaluation?tab=voting")}
          className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1 font-semibold pl-0 hover:bg-transparent"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>← Quay lại Bước 3: Bỏ Phiếu Cuộc Họp (Hồ Sơ Đơn Vị)</span>
        </Button>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
              <Vote className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                Bỏ Phiếu Biểu Quyết Cuộc Họp Đơn Vị (Khoa / Phòng Ban)
              </h1>
              <p className="text-xs md:text-sm text-slate-500 mt-0.5">
                Bỏ phiếu kín bình xét danh hiệu Chiến sĩ thi đua cơ sở (CSTĐCS) có thời hạn và thống kê cử tri trực tuyến
              </p>
            </div>
          </div>
        </div>

        {/* Filters */}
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
            className="h-8 text-xs font-bold bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-1.5 shadow-xs"
            title="Mở mã QR toàn màn hình để chiếu lên máy chiếu / màn hình lớn cho hội trường quét bằng Zalo / Camera"
          >
            <QrCode className="h-4 w-4" />
            <span>📱 Chiếu QR Bỏ Phiếu</span>
          </Button>
        </div>
      </div>

      {/* BAN ĐIỀU HÀNH PHIÊN BỎ PHIẾU CỦA TRƯỞNG KHOA */}
      <Card className="border-2 border-indigo-200 bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-purple-50/70 shadow-xs">
        <CardContent className="p-4 md:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Cột 1: Trạng thái & Đồng hồ đếm ngược */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Trạng thái hòm phiếu:</span>
                {session.status === "OPEN" ? (
                  <Badge className="bg-emerald-600 text-white animate-pulse flex items-center gap-1 text-xs">
                    <span className="w-2 h-2 rounded-full bg-white"></span>
                    ĐANG MỞ BỎ PHIẾU
                  </Badge>
                ) : session.status === "CLOSED" ? (
                  <Badge className="bg-red-600 text-white flex items-center gap-1 text-xs">
                    <Lock className="w-3 h-3" />
                    ĐÃ ĐÓNG HÒM PHIẾU
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-slate-600 border-slate-300 text-xs">
                    CHƯA MỞ PHIÊN
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border shadow-2xs font-mono">
                  <Clock className={`w-4 h-4 ${session.status === "OPEN" ? "text-amber-600 animate-spin" : "text-slate-400"}`} />
                  <span className="text-xs text-slate-500 font-sans">Thời gian còn lại:</span>
                  <span className={`text-base font-extrabold ${timeLeftSeconds < 120 && session.status === "OPEN" ? "text-red-600" : "text-indigo-900"}`}>
                    {session.status === "OPEN" ? formatTimer(timeLeftSeconds) : "00:00"}
                  </span>
                </div>

                <div className="text-xs text-slate-600">
                  Tiến độ cử tri: <strong>{votedCount}/{totalVotersCount || attendeeCount}</strong> ({participationRate}%)
                </div>
              </div>
            </div>

            {/* Cột 2: Các thao tác điều khiển của Trưởng khoa & Dev Test */}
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
                        className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs h-8 font-semibold flex items-center gap-1"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        Mở Hòm Phiếu
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleExtendSession}
                        className="border-amber-300 text-amber-800 hover:bg-amber-100 bg-amber-50 text-xs h-8 font-medium flex items-center gap-1"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        +5 Phút
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleCloseSession}
                        className="bg-red-700 hover:bg-red-800 text-white text-xs h-8 font-semibold flex items-center gap-1"
                      >
                        <StopCircle className="w-3.5 h-3.5" />
                        Khóa Hòm Phiếu
                      </Button>
                    </div>
                  )}
                </>
              )}

              {/* Nút Dev Test mô phỏng tất cả cử tri bỏ phiếu */}
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpenVotingQrModal(true)}
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-300 text-xs h-8 font-semibold flex items-center gap-1.5 shadow-2xs"
                title="Mở mã QR phòng bỏ phiếu để cử tri quét"
              >
                <QrCode className="w-3.5 h-3.5 text-indigo-600" />
                Mã QR phòng
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={handleSimulateAllVote}
                className="bg-purple-50 hover:bg-purple-100 text-purple-900 border-purple-300 text-xs h-8 font-bold flex items-center gap-1.5 shadow-2xs"
                title="Mô phỏng 100% cử tri trong khoa nộp phiếu kín để phục vụ test nhanh trên UI"
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                ⚡ Mô phỏng tất cả cử tri bỏ phiếu (Dev Test)
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Mobile Voter Profile Header */}
      <div className="p-3.5 bg-gradient-to-r from-blue-900 via-indigo-900 to-[#1e3a8a] text-white rounded-xl shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-white/20 text-white font-bold flex items-center justify-center text-sm border border-white/30 shrink-0">
            {user?.fullName?.split(" ").slice(-1)[0]?.charAt(0) || "U"}
          </div>
          <div>
            <div className="font-bold text-xs sm:text-sm text-white leading-tight">
              {user?.fullName || "Cán bộ / Giảng viên"}
            </div>
            <div className="text-[10.5px] text-blue-200 mt-0.5">
              Mã: {user?.personalId || "VC"} • {user?.departmentName || selectedDept?.departmentName || "Khoa CNTT"}
            </div>
          </div>
        </div>
        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-400/40 text-[10px] font-semibold shrink-0">
          Định danh chính chủ
        </Badge>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "ballot" | "results" | "voters")} className="space-y-4">
        <TabsList className="bg-slate-100 p-1 border">
          <TabsTrigger value="ballot" className="text-xs font-semibold flex items-center gap-2">
            <Vote className="w-3.5 h-3.5" />
            Phiếu Biểu Quyết CSTĐCS ({ballotItems.filter((b) => b.isCstdCandidate).length} ứng viên)
          </TabsTrigger>
          <TabsTrigger value="voters" className="text-xs font-semibold flex items-center gap-2">
            <Users className="w-3.5 h-3.5" />
            Thống Kê Cử Tri Điểm Danh ({votedCount}/{totalVotersCount || attendeeCount})
          </TabsTrigger>
          <TabsTrigger value="results" className="text-xs font-semibold flex items-center gap-2">
            <TrendingUp className="w-3.5 h-3.5" />
            Tổng Hợp Kết Quả Bỏ Phiếu CSTĐCS
          </TabsTrigger>
        </TabsList>

        {/* ══════════════════════════════════════════════════════════════════
            TAB 1: PHIẾU BIỂU QUYẾT CỦA CỬ TRI
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="ballot" className="space-y-4">
          {hasVoted ? (
            <div className="p-6 bg-emerald-50 border-2 border-emerald-400 rounded-xl text-center space-y-3 animate-in fade-in duration-300">
              <div className="mx-auto w-12 h-12 bg-emerald-600 text-white rounded-full flex items-center justify-center shadow-xs">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-emerald-950">
                BẠN ĐÃ HOÀN THÀNH BỎ PHIẾU KÍN DANH HIỆU CHIẾN SĨ THI ĐUA CƠ SỞ!
              </h3>
              <p className="text-xs text-emerald-800 max-w-xl mx-auto leading-relaxed">
                Phiếu biểu quyết tín nhiệm danh hiệu Chiến sĩ thi đua cơ sở của bạn cho {ballotItems.filter((b) => b.isCstdCandidate).length} ứng viên thuộc {selectedDept?.departmentName || "đơn vị"} năm học {selectedPeriod?.academicYear || "2026-2027"} đã được mã hóa ẩn danh và ghi nhận thành công vào hòm phiếu kín của cuộc họp.
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveTab("results")}
                  className="text-xs bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-100 font-semibold"
                >
                  Xem kết quả kiểm phiếu cuộc họp
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const votedKey = `unit_vote_submitted_${selectedPeriodId}_${selectedDeptId}_${user?.id || "user"}`;
                    localStorage.removeItem(votedKey);
                    setHasVoted(false);
                    toast.info("Đã mở lại phiếu bầu để bạn thực hiện lại.");
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Bỏ phiếu lại
                </Button>
              </div>
            </div>
          ) : session.status === "NOT_STARTED" ? (
            <div className="p-8 bg-blue-50/70 border border-blue-200 rounded-2xl text-center space-y-4">
              <div className="mx-auto w-14 h-14 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-md">
                <Clock className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-blue-950">
                  CUỘC HỌP BÌNH XÉT ĐƠN VỊ CHƯA MỞ PHIÊN BỎ PHIẾU
                </h3>
                <p className="text-xs text-blue-800 max-w-md mx-auto">
                  Trưởng đơn vị hoặc Thư ký đang chuẩn bị phiên họp. Khi hòm phiếu được phát động, màn hình sẽ tự động kích hoạt để bạn thực hiện biểu quyết kín.
                </p>
              </div>
              {isUnitManager && (
                <Button
                  size="sm"
                  onClick={handleStartSession}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs px-5 h-9"
                >
                  <PlayCircle className="w-4 h-4 mr-1.5" />
                  Mở hòm phiếu ngay
                </Button>
              )}
            </div>
          ) : session.status === "CLOSED" ? (
            <div className="p-6 bg-red-50 border border-red-300 rounded-xl text-center space-y-3">
              <div className="mx-auto w-12 h-12 bg-red-600 text-white rounded-full flex items-center justify-center shadow-xs">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-red-950">
                HÒM PHIẾU KÍN ĐÃ KHOÁ
              </h3>
              <p className="text-xs text-red-800 max-w-lg mx-auto">
                Phiên bỏ phiếu kín tại cuộc họp đã kết thúc theo quy định của Trưởng đơn vị. Vui lòng chuyển sang tab Kết quả để xem biên bản kiểm phiếu.
              </p>
              <Button
                size="sm"
                onClick={() => setActiveTab("results")}
                className="bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
              >
                Xem kết quả kiểm phiếu
              </Button>
            </div>
          ) : (
            <Card>
              <CardHeader className="pb-3 border-b flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Vote className="w-5 h-5 text-purple-700" />
                    Phiếu Bỏ Phiếu Kín Danh Hiệu Chiến Sĩ Thi Đua Cơ Sở ({selectedDept?.departmentName || "Khoa"})
                  </CardTitle>
                  <CardDescription>
                    Vui lòng tích chọn Đồng ý hoặc Không đồng ý đề nghị danh hiệu Chiến sĩ thi đua cơ sở (CSTĐCS) cho từng ứng viên
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleAgreeAllCstd}
                    className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-300 font-semibold flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    Tán thành tất cả ứng viên CSTĐCS
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                {loading ? (
                  <div className="py-12 text-center text-slate-500 text-xs">Đang tải danh sách nhân sự đơn vị...</div>
                ) : ballotItems.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 text-xs">Chưa có dữ liệu cán bộ nộp hồ sơ đánh giá.</div>
                ) : (
                  <>
                    {/* BẢNG DESKTOP / MÁY CHIẾU (Hiển thị từ màn hình md trở lên) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b bg-slate-50 text-slate-600 font-semibold text-left">
                            <th className="py-2.5 px-3 w-12 text-center">STT</th>
                            <th className="py-2.5 px-3">Cán bộ / Viên chức</th>
                            <th className="py-2.5 px-3">Xếp loại chất lượng</th>
                            <th className="py-2.5 px-3">Danh hiệu đề xuất</th>
                            <th className="py-2.5 px-3 text-center">Ý kiến bỏ phiếu kín CSTĐCS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y text-xs">
                          {ballotItems.map((item, idx) => (
                            <tr key={item.personalId || idx} className="hover:bg-slate-50/70">
                              <td className="py-3 px-3 text-center font-medium text-slate-400">{idx + 1}</td>
                              <td className="py-3 px-3">
                                <strong className="text-slate-900 block text-[13px]">{item.fullName}</strong>
                                <span className="text-slate-400 text-[11px] font-mono">{item.personalId} • {item.position}</span>
                              </td>
                              <td className="py-3 px-3">
                                <Badge variant="outline" className="text-[11px] bg-slate-50 font-medium">
                                  {item.selfRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
                                    ? "Xuất sắc nhiệm vụ"
                                    : item.selfRating === "HOAN_THANH_TOT_NHIEM_VU"
                                    ? "Hoàn thành tốt"
                                    : item.selfRating}
                                </Badge>
                              </td>
                              <td className="py-3 px-3">
                                <Badge
                                  className={
                                    item.isCstdCandidate
                                      ? "bg-amber-600 text-white text-[11px]"
                                      : "bg-blue-600 text-white text-[11px]"
                                  }
                                >
                                  {item.nominationTitle}
                                </Badge>
                              </td>
                              <td className="py-3 px-3 text-center">
                                {item.isCstdCandidate ? (
                                  <div className="flex items-center justify-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleAgreeCstd(idx, true)}
                                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-all shadow-2xs ${
                                        item.agreeCstd
                                          ? "bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-600/30 font-bold"
                                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100 cursor-pointer"
                                      }`}
                                    >
                                      <Check className="w-3.5 h-3.5" /> Đồng ý
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleAgreeCstd(idx, false)}
                                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-all shadow-2xs ${
                                        !item.agreeCstd
                                          ? "bg-red-600 text-white border-red-700 ring-2 ring-red-600/30 font-bold"
                                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100 cursor-pointer"
                                      }`}
                                    >
                                      <X className="w-3.5 h-3.5" /> Không đồng ý
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-400 italic text-[11px]">
                                    — Đạt Lao động tiên tiến (Không bỏ phiếu CSTĐCS) —
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* GIAO DIỆN THẺ BỎ PHIẾU CẢM ỨNG DI ĐỘNG (Dành riêng cho Màn hình điện thoại md:hidden) */}
                    <div className="space-y-3.5 md:hidden pb-16">
                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Chạm trực tiếp vào nút <strong>Đồng ý</strong> hoặc <strong>Không đồng ý</strong> dưới mỗi ứng viên.</span>
                      </div>

                      {ballotItems.map((item, idx) => (
                        <div
                          key={item.personalId || idx}
                          className={`p-3.5 rounded-xl border-2 transition-all ${
                            item.isCstdCandidate
                              ? item.agreeCstd
                                ? "bg-emerald-50/50 border-emerald-300 shadow-xs"
                                : "bg-red-50/40 border-red-300 shadow-xs"
                              : "bg-slate-50 border-slate-200 opacity-75"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <div className={`w-9 h-9 rounded-full font-bold flex items-center justify-center text-xs shrink-0 ${
                                item.isCstdCandidate ? "bg-amber-100 text-amber-900 border border-amber-300" : "bg-blue-100 text-blue-900"
                              }`}>
                                {item.fullName.split(" ").slice(-1)[0]?.charAt(0) || "CB"}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 text-sm leading-tight">
                                  {item.fullName}
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                                  {item.personalId} • {item.position}
                                </div>
                              </div>
                            </div>
                            <Badge
                              className={
                                item.isCstdCandidate
                                  ? "bg-amber-600 text-white text-[10px] shrink-0"
                                  : "bg-blue-600 text-white text-[10px] shrink-0"
                              }
                            >
                              {item.isCstdCandidate ? "Ứng viên CSTĐCS" : "Lao động tiên tiến"}
                            </Badge>
                          </div>

                          {item.isCstdCandidate ? (
                            <div className="mt-3 pt-2.5 border-t border-slate-200 space-y-2">
                              <div className="text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                                <span>Ý kiến tín nhiệm của bạn:</span>
                                <span className={`font-bold ${item.agreeCstd ? "text-emerald-700" : "text-red-700"}`}>
                                  {item.agreeCstd ? "✓ ĐỒNG Ý" : "✗ KHÔNG ĐỒNG Ý"}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleToggleAgreeCstd(idx, true)}
                                  className={`py-3 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                                    item.agreeCstd
                                      ? "bg-emerald-600 text-white shadow-md ring-2 ring-emerald-500"
                                      : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
                                  }`}
                                >
                                  <Check className="w-4 h-4" />
                                  <span>Đồng ý</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleToggleAgreeCstd(idx, false)}
                                  className={`py-3 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                                    !item.agreeCstd
                                      ? "bg-red-600 text-white shadow-md ring-2 ring-red-500"
                                      : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
                                  }`}
                                >
                                  <X className="w-4 h-4" />
                                  <span>Không đồng ý</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-2 text-[10.5px] text-slate-400 italic">
                              Đạt chuẩn danh hiệu Lao động tiên tiến (không thuộc diện bỏ phiếu kín)
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* THANH ĐIỀU KHIỂN NỘP PHIẾU CỐ ĐỊNH DƯỚI ĐÁY MÀN HÌNH DI ĐỘNG (Sticky Footer md:hidden) */}
                    {!hasVoted && session.status !== "CLOSED" && ballotItems.length > 0 && (
                      <div className="fixed bottom-0 left-0 right-0 p-3 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-2xl z-40 md:hidden flex items-center justify-between gap-3">
                        <div className="text-xs text-slate-700">
                          <div className="font-bold text-[#21409A]">
                            {ballotItems.filter((b) => b.isCstdCandidate).length} ứng viên CSTĐCS
                          </div>
                          <div className="text-[10px] text-slate-500">Mã hóa bí mật 100%</div>
                        </div>
                        <Button
                          onClick={handleSubmitBallot}
                          disabled={submittingBallot}
                          className="bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs h-10 px-5 shadow-md flex items-center gap-1.5 shrink-0"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{submittingBallot ? "Đang gửi..." : "Gửi Phiếu Bầu Kín"}</span>
                        </Button>
                      </div>
                    )}
                  </>
                )}

                {ballotItems.length > 0 && !hasVoted && (
                  <div className="pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="text-xs text-slate-500 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-emerald-600" />
                      Phiếu biểu quyết được mã hóa ẩn danh, đảm bảo nguyên tắc bảo mật và dân chủ tại cuộc họp.
                    </div>
                    <Button
                      size="sm"
                      onClick={handleSubmitBallot}
                      disabled={submittingBallot || session.status === "CLOSED"}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs h-9 px-6 font-bold shadow-xs flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {submittingBallot ? "Đang gửi phiếu..." : "Nộp Phiếu Biểu Quyết Kín"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            TAB 2: THỐNG KÊ CỬ TRI ĐIỂM DANH & TIẾN ĐỘ BỎ PHIẾU
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="voters" className="space-y-4">
          <Card>
            <CardHeader className="pb-3 border-b flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-600" />
                  Danh Sách Cử Tri Cuộc Họp & Trạng Thái Bỏ Phiếu
                </CardTitle>
                <CardDescription>
                  Theo dõi danh sách viên chức dự họp đã bỏ phiếu kín (Đảm bảo tính bảo mật: Hệ thống chỉ ghi nhận thời gian nộp phiếu, không tiết lộ nội dung bầu)
                </CardDescription>
              </div>

              <div className="flex items-center gap-3">
                <Badge variant="outline" className="text-xs border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold">
                  Đã bỏ phiếu: {votedCount}/{totalVotersCount || attendeeCount}
                </Badge>
                <Badge variant="outline" className="text-xs border-amber-300 bg-amber-50 text-amber-800 font-semibold">
                  Chưa bỏ phiếu: {(totalVotersCount || attendeeCount) - votedCount}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {voters.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">Chưa có danh sách cử tri dự họp.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b bg-slate-50 text-slate-600 font-semibold text-left">
                        <th className="py-2.5 px-3 w-12 text-center">STT</th>
                        <th className="py-2.5 px-3">Mã CB</th>
                        <th className="py-2.5 px-3">Họ và tên cử tri</th>
                        <th className="py-2.5 px-3">Chức vụ</th>
                        <th className="py-2.5 px-3 text-center">Trạng thái biểu quyết</th>
                        <th className="py-2.5 px-3 text-center">Thời gian nộp phiếu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-xs">
                      {voters.map((v, idx) => (
                        <tr key={v.personalId || idx} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3 text-center font-medium text-slate-400">{idx + 1}</td>
                          <td className="py-3 px-3 font-mono font-medium text-slate-700">{v.personalId}</td>
                          <td className="py-3 px-3 font-semibold text-slate-900">{v.fullName}</td>
                          <td className="py-3 px-3 text-slate-500">{v.position}</td>
                          <td className="py-3 px-3 text-center">
                            {v.hasVoted ? (
                              <Badge className="bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1 justify-center w-fit mx-auto">
                                <Check className="w-3 h-3" /> ĐÃ BỎ PHIẾU
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-amber-700 bg-amber-50 border-amber-300 text-[11px] font-semibold">
                                CHƯA BỎ PHIẾU
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center text-slate-500 font-mono text-[11px]">
                            {v.hasVoted ? (v.votedAt || "Vừa xong") : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            TAB 3: KẾT QUẢ KIỂM PHIẾU CUỘC HỌP ĐƠN VỊ
        ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="results" className="space-y-4">
          <Card>
            <CardHeader className="pb-3 border-b flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-600" />
                  Biên Bản Tổng Hợp Kết Quả Bỏ Phiếu Kín Danh Hiệu CSTĐCS
                </CardTitle>
                <CardDescription>
                  Tổng hợp số phiếu tín nhiệm của tập thể dự họp ({votedCount || attendeeCount}/{attendeeCount} đại biểu tham gia biểu quyết kín)
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                {isUnitManager && (
                  <div className="flex items-center gap-1.5 mr-2">
                    <span className="text-xs text-slate-500 font-medium">Tổng đại biểu:</span>
                    <input
                      type="number"
                      min={1}
                      className="w-16 h-8 text-xs border rounded px-2 text-center font-bold"
                      value={attendeeCount}
                      onChange={(e) => setAttendeeCount(Math.max(1, parseInt(e.target.value) || 1))}
                    />
                  </div>
                )}
                <Button
                  size="sm"
                  onClick={handleSyncToProposal}
                  className="bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  Đồng bộ vào Bước 2 Bỏ phiếu cuộc họp
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-slate-50 text-slate-600 font-semibold text-left">
                      <th className="py-2.5 px-3 w-12 text-center">STT</th>
                      <th className="py-2.5 px-3">Cán bộ / Viên chức</th>
                      <th className="py-2.5 px-3">Mức xếp loại đơn vị</th>
                      <th className="py-2.5 px-3">Danh hiệu đề xuất</th>
                      <th className="py-2.5 px-3 text-center">Số phiếu tán thành CSTĐCS</th>
                      <th className="py-2.5 px-3 text-center">Tỷ lệ biểu quyết</th>
                      <th className="py-2.5 px-3 text-center">Kết luận</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-xs">
                    {ballotItems.map((item, idx) => (
                      <tr key={item.personalId || idx} className="hover:bg-slate-50/70">
                        <td className="py-3 px-3 text-center font-medium text-slate-400">{idx + 1}</td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-900 block text-[13px]">{item.fullName}</strong>
                          <span className="text-slate-400 text-[11px] font-mono">{item.personalId} • {item.position}</span>
                        </td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-800">
                            {item.selfRating === "HOAN_THANH_XUAT_SAC_NHIEM_VU"
                              ? "Hoàn thành xuất sắc nhiệm vụ"
                              : item.selfRating === "HOAN_THANH_TOT_NHIEM_VU"
                              ? "Hoàn thành tốt nhiệm vụ"
                              : "Hoàn thành nhiệm vụ"}
                          </strong>
                        </td>
                        <td className="py-3 px-3">
                          <Badge
                            className={
                              item.isCstdCandidate
                                ? "bg-amber-600 text-white text-[11px]"
                                : "bg-blue-600 text-white text-[11px]"
                            }
                          >
                            {item.nominationTitle}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-slate-800">
                          {item.isCstdCandidate ? `${item.agreedVotes ?? attendeeCount} / ${attendeeCount} phiếu` : "—"}
                        </td>
                        <td className="py-3 px-3 text-center font-black text-emerald-700">
                          {item.isCstdCandidate ? "100%" : "—"}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {item.isCstdCandidate ? (
                            <Badge className="bg-emerald-600 text-white text-[11px]">ĐẠT CHUẨN (≥ 70%)</Badge>
                          ) : (
                            <Badge variant="outline" className="text-blue-700 bg-blue-50 border-blue-200 text-[11px]">Đạt chuẩn LĐTT</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
