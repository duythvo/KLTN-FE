import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Gavel,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileText,
  FileCheck,
  Building2,
  Users,
  Award,
  RefreshCw,
  ExternalLink,
  Eye,
  Vote,
  Save,
  ArrowRight,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type {
  PeriodResponseDto,
  CouncilAppraisalSummaryDto,
  DepartmentAppraisalItemDto,
  PaperBallotResultDto,
} from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";

export default function CouncilAppraisalDashboardPage() {
  const navigate = useNavigate();

  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [summary, setSummary] = useState<CouncilAppraisalSummaryDto | null>(null);
  const [loading, setLoading] = useState(false);

  // Modal inspection & actions
  const [inspectDept, setInspectDept] = useState<DepartmentAppraisalItemDto | null>(null);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [targetDossierId, setTargetDossierId] = useState<string>("");
  const [returnComments, setReturnComments] = useState("");
  const [exceptionReason, setExceptionReason] = useState("");
  const [exceptionDialogOpen, setExceptionDialogOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Paper ballot tab states
  const [paperBallots, setPaperBallots] = useState<PaperBallotResultDto[]>([]);
  const [ballotScanUrl, setBallotScanUrl] = useState("");
  const [ballotSaving, setBallotSaving] = useState(false);

  // Initial load: periods
  useEffect(() => {
    async function loadPeriods() {
      try {
        const periodList = await evaluationApi.getPeriods();
        setPeriods(periodList);
        if (periodList.length > 0) {
          const active = periodList.find((p) => p.status === "OPEN") || periodList[0];
          setSelectedPeriodId(active.id);
        }
      } catch (err: any) {
        toast.error("Không thể tải danh sách đợt đánh giá: " + (err.message || "Lỗi mạng"));
      }
    }
    loadPeriods();
  }, []);

  // Fetch summary and ballots when period changes
  useEffect(() => {
    if (selectedPeriodId) {
      loadData(selectedPeriodId);
    }
  }, [selectedPeriodId]);

  const loadData = async (periodId: string) => {
    setLoading(true);
    try {
      const [sumRes, ballotRes] = await Promise.all([
        evaluationApi.getCouncilAppraisalSummary(periodId),
        evaluationApi.getPaperBallots(periodId).catch(() => [] as PaperBallotResultDto[]),
      ]);
      setSummary(sumRes);

      // Populate paper ballot list
      if (ballotRes && ballotRes.length > 0) {
        setPaperBallots(ballotRes);
        if (ballotRes[0]?.ballotScanUrl) {
          setBallotScanUrl(ballotRes[0].ballotScanUrl);
        }
      } else {
        // Auto initialize paper ballot rows from CSTĐCS nominees across departments
        const initialBallots: PaperBallotResultDto[] = [];
        sumRes.departments.forEach((dept) => {
          dept.nominations
            .filter((n) => n.awardTitle.includes("CSTĐCS") || n.awardTitle.includes("CSTĐ") || n.awardTitle.includes("BK"))
            .forEach((nom) => {
              initialBallots.push({
                periodId,
                nominationId: nom.id,
                userId: nom.userId,
                departmentId: dept.departmentId,
                departmentName: dept.departmentName,
                nomineeName: (nom.userFullName || 'Ứng viên'),
                awardTitle: nom.awardTitle,
                totalVotes: 15, // default council members
                agreeVotes: 15,
                disagreeVotes: 0,
                voteRatio: 100.0,
                isPassed: true,
              });
            });
        });
        setPaperBallots(initialBallots);
      }
    } catch (err: any) {
      toast.error("Không thể tải bảng thẩm định: " + (err.message || "Lỗi"));
    } finally {
      setLoading(false);
    }
  };

  // Review actions
  const handleApprove = async (dossierId: string) => {
    setActionLoading(true);
    try {
      await evaluationApi.reviewCouncilDossier({
        dossierId,
        reviewStatus: "APPROVED",
        comments: "Hội đồng Thẩm định Toàn trường thông qua hồ sơ đề xuất.",
      });
      toast.success("Đã duyệt thông qua hồ sơ đơn vị!");
      await loadData(selectedPeriodId);
      if (inspectDept?.dossierId === dossierId) setInspectDept(null);
    } catch (err: any) {
      toast.error("Lỗi khi duyệt: " + (err.message || "Lỗi"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenExceptionDialog = (dossierId: string) => {
    setTargetDossierId(dossierId);
    setExceptionReason("Hội đồng chấp thuận ngoại lệ theo hồ sơ minh chứng thành tích xuất sắc đột xuất.");
    setExceptionDialogOpen(true);
  };

  const handleConfirmException = async () => {
    if (!exceptionReason.trim()) {
      toast.warning("Vui lòng nhập lý do chấp thuận đặc cách.");
      return;
    }
    setActionLoading(true);
    try {
      await evaluationApi.reviewCouncilDossier({
        dossierId: targetDossierId,
        reviewStatus: "EXCEPTION_ACCEPTED",
        isExceptionAccepted: true,
        exceptionReason: exceptionReason.trim(),
        comments: "Chấp thuận đặc cách vượt trần theo đề xuất của đơn vị.",
      });
      toast.success("Đã chấp thuận đặc cách hồ sơ đơn vị thành công!");
      setExceptionDialogOpen(false);
      await loadData(selectedPeriodId);
      if (inspectDept?.dossierId === targetDossierId) setInspectDept(null);
    } catch (err: any) {
      toast.error("Lỗi khi chấp thuận đặc cách: " + (err.message || "Lỗi"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenReturnDialog = (dossierId: string) => {
    setTargetDossierId(dossierId);
    setReturnComments("");
    setReturnDialogOpen(true);
  };

  const handleConfirmReturn = async () => {
    if (!returnComments.trim()) {
      toast.warning("Vui lòng nhập lý do trả hồ sơ / yêu cầu điều chỉnh.");
      return;
    }
    setActionLoading(true);
    try {
      await evaluationApi.reviewCouncilDossier({
        dossierId: targetDossierId,
        reviewStatus: "RETURNED",
        comments: returnComments.trim(),
      });
      toast.success("Đã yêu cầu đơn vị điều chỉnh hồ sơ!");
      setReturnDialogOpen(false);
      await loadData(selectedPeriodId);
      if (inspectDept?.dossierId === targetDossierId) setInspectDept(null);
    } catch (err: any) {
      toast.error("Lỗi khi trả hồ sơ: " + (err.message || "Lỗi"));
    } finally {
      setActionLoading(false);
    }
  };

  // Paper ballot updates
  const handleVoteChange = (index: number, total: number, agree: number) => {
    const updated = [...paperBallots];
    const item = { ...updated[index] };
    const validTotal = Math.max(1, total);
    const validAgree = Math.min(validTotal, Math.max(0, agree));
    const disagree = validTotal - validAgree;
    const ratio = Math.round((validAgree / validTotal) * 10000) / 100;
    const passed = ratio >= 80.0; // Council threshold 80% or 50%

    item.totalVotes = validTotal;
    item.agreeVotes = validAgree;
    item.disagreeVotes = disagree;
    item.voteRatio = ratio;
    item.isPassed = passed;
    item.ballotScanUrl = ballotScanUrl;

    updated[index] = item;
    setPaperBallots(updated);
  };

  const handleSaveBallots = async () => {
    if (!selectedPeriodId) return;
    setBallotSaving(true);
    try {
      const itemsToSave = paperBallots.map((b) => ({
        ...b,
        periodId: selectedPeriodId,
        ballotScanUrl: ballotScanUrl.trim() || undefined,
      }));
      await evaluationApi.recordPaperBallots(selectedPeriodId, itemsToSave);
      toast.success("Đã lưu kết quả bỏ phiếu giấy của Hội đồng!");
      await loadData(selectedPeriodId);
    } catch (err: any) {
      toast.error("Lỗi lưu kết quả bỏ phiếu: " + (err.message || "Lỗi"));
    } finally {
      setBallotSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner / Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Gavel className="h-7 w-7 text-[#21409A]" />
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Thẩm định Hồ sơ Thi đua Cấp Toàn trường
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Thường trực Hội đồng TĐ-KT Thẩm định cuốn chiếu hồ sơ đơn vị, kiểm soát trần 15% & trần 20% CSTĐCS toàn trường
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
            <SelectTrigger className="w-[260px] bg-white">
              <SelectValue placeholder="Chọn đợt thi đua..." />
            </SelectTrigger>
            <SelectContent>
              {periods.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} ({p.academicYear})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            size="icon"
            onClick={() => selectedPeriodId && loadData(selectedPeriodId)}
            disabled={loading}
            title="Tải lại dữ liệu"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>

          <Button
            onClick={() => navigate("/council/decision-issuance")}
            className="bg-[#21409A] hover:bg-[#1a337d] text-white gap-2 shadow-xs"
          >
            <span>Ban hành Quyết định</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Metric Cards Banner */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="shadow-xs border-slate-200">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium text-slate-500 flex items-center justify-between">
                <span>Số Đơn vị đã nộp hồ sơ</span>
                <Building2 className="h-4 w-4 text-blue-600" />
              </CardDescription>
              <CardTitle className="text-2xl font-bold text-slate-800">
                {summary.totalDossiersSubmitted} / {summary.totalDepartments}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-500">Đơn vị hoàn tất nộp Tờ trình 01 & Biên bản</p>
            </CardContent>
          </Card>

          <Card className="shadow-xs border-slate-200">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium text-slate-500 flex items-center justify-between">
                <span>Tổng LĐTT toàn trường</span>
                <Users className="h-4 w-4 text-emerald-600" />
              </CardDescription>
              <CardTitle className="text-2xl font-bold text-emerald-700">
                {summary.totalEligibleLdttAllSchool}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-500">Cơ sở tính trần 20% CSTĐCS toàn trường</p>
            </CardContent>
          </Card>

          <Card className={`shadow-xs border-slate-200 ${summary.isSchoolCeilingExceeded ? "border-red-400 bg-red-50/50" : ""}`}>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium text-slate-500 flex items-center justify-between">
                <span>Trần CSTĐCS Toàn trường (20%)</span>
                <Award className={`h-4 w-4 ${summary.isSchoolCeilingExceeded ? "text-red-600" : "text-amber-600"}`} />
              </CardDescription>
              <CardTitle className={`text-2xl font-bold ${summary.isSchoolCeilingExceeded ? "text-red-700" : "text-slate-800"}`}>
                Tối đa {summary.schoolCstdcsCeiling} người
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-600 font-medium">
                Công thức: ⌊{summary.totalEligibleLdttAllSchool} × 20%⌋ = {summary.schoolCstdcsCeiling}
              </p>
            </CardContent>
          </Card>

          <Card className={`shadow-xs border-slate-200 ${summary.isSchoolCeilingExceeded ? "border-red-400 bg-red-50" : "bg-blue-50/50"}`}>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium text-slate-500 flex items-center justify-between">
                <span>Tổng CSTĐCS Đề xuất</span>
                <AlertTriangle className={`h-4 w-4 ${summary.isSchoolCeilingExceeded ? "text-red-600 animate-bounce" : "text-blue-600"}`} />
              </CardDescription>
              <CardTitle className={`text-2xl font-bold ${summary.isSchoolCeilingExceeded ? "text-red-700" : "text-blue-800"}`}>
                {summary.totalCstdcsNominatedAllSchool} ứng viên
              </CardTitle>
            </CardHeader>
            <CardContent>
              {summary.isSchoolCeilingExceeded ? (
                <span className="text-xs text-red-700 font-semibold flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> Vượt trần {summary.totalCstdcsNominatedAllSchool - summary.schoolCstdcsCeiling} người!
                </span>
              ) : (
                <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Trong hạn mức trần 20%
                </span>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Alert banner if school ceiling exceeded */}
      {summary?.isSchoolCeilingExceeded && (
        <div className="rounded-xl border border-red-300 bg-red-100/80 p-4 text-red-900 shadow-xs flex items-start gap-3">
          <AlertTriangle className="h-6 w-6 text-red-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-sm font-bold uppercase tracking-wider text-red-800">
              Cảnh báo: Toàn trường vượt trần 20% Chiến sĩ thi đua cơ sở!
            </h4>
            <p className="text-xs text-red-700">
              Tổng số lượng đề xuất CSTĐCS toàn trường hiện tại là <strong>{summary.totalCstdcsNominatedAllSchool}</strong> người,
              vượt quá trần khống chế <strong>{summary.schoolCstdcsCeiling}</strong> người ({summary.totalEligibleLdttAllSchool} LĐTT × 20%).
              Hội đồng Thi đua trường cần rà soát lại các đơn vị vượt trần hoặc thực hiện bỏ phiếu kín để chọn lọc đúng chỉ tiêu trước khi ban hành quyết định.
            </p>
          </div>
        </div>
      )}

      {/* Main Tabs */}
      <Tabs defaultValue="appraisal" className="space-y-4">
        <TabsList className="bg-slate-100 p-1">
          <TabsTrigger value="appraisal" className="gap-2">
            <Building2 className="h-4 w-4" />
            <span>Thẩm định Cuốn chiếu Đơn vị ({summary?.departments?.length || 0})</span>
          </TabsTrigger>
          <TabsTrigger value="ballot" className="gap-2">
            <Vote className="h-4 w-4" />
            <span>Bỏ phiếu Giấy Hội đồng ({paperBallots.length})</span>
          </TabsTrigger>
        </TabsList>

        {/* ─── TAB 1: Rolling Appraisal Table ─────────────────────────── */}
        <TabsContent value="appraisal" className="space-y-4">
          <Card className="shadow-xs border-slate-200">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-semibold text-slate-800">
                    Bảng Tổng hợp Thẩm định Hồ sơ Đơn vị
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Kiểm soát hồ sơ, minh chứng và trần 15% CSTĐCS của từng khoa/viện/phòng ban
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                    Hợp lệ: Trong trần 15%
                  </Badge>
                  <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 text-xs">
                    Vượt trần: Bôi đỏ cảnh báo
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50 text-slate-700 text-xs uppercase">
                  <TableRow>
                    <TableHead className="w-[180px]">Đơn vị</TableHead>
                    <TableHead className="w-[140px]">Tờ trình / Biên bản</TableHead>
                    <TableHead className="text-center w-[100px]">Số LĐTT</TableHead>
                    <TableHead className="text-center w-[140px]">CSTĐCS (ĐX / Chỉ tiêu)</TableHead>
                    <TableHead className="text-center w-[100px]">Tỷ lệ CSTĐCS</TableHead>
                    <TableHead className="text-center w-[160px]">Cảnh báo / Giải trình</TableHead>
                    <TableHead className="text-center w-[140px]">Trạng thái HĐ</TableHead>
                    <TableHead className="text-right w-[200px]">Thao tác Thẩm định</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!summary || summary.departments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-slate-400 text-sm">
                        Chưa có đơn vị nào nộp hồ sơ thi đua trong đợt này.
                      </TableCell>
                    </TableRow>
                  ) : (
                    summary.departments.map((dept) => {
                      const isExceeded = dept.isCeilingExceeded;
                      const hasException = dept.hasExceptionExplanation;
                      const reviewStatus = dept.councilReview?.reviewStatus || (dept.status === "SUBMITTED" ? "PENDING" : dept.status);

                      return (
                        <TableRow
                          key={dept.departmentId}
                          className={`transition-colors ${
                            isExceeded
                              ? "bg-red-50/80 hover:bg-red-100/90 border-l-4 border-l-red-500 font-medium"
                              : "hover:bg-slate-50"
                          }`}
                        >
                          {/* Unit name */}
                          <TableCell className="font-semibold text-slate-900">
                            <div className="flex flex-col">
                              <span>{dept.departmentName}</span>
                              <span className="text-[11px] text-slate-400 font-normal">
                                {dept.nominations.length} ứng viên đề xuất
                              </span>
                            </div>
                          </TableCell>

                          {/* Proposal & Minutes */}
                          <TableCell className="text-xs space-y-1">
                            <div>
                              <span className="text-slate-500">Số TT: </span>
                              <span className="font-medium text-slate-700">{dept.proposalNumber || "---"}</span>
                            </div>
                            <div>
                              <span className="text-slate-500">BB họp: </span>
                              <span className="font-medium text-slate-700">{dept.meetingMinutesNumber || "---"}</span>
                            </div>
                            <div className="flex items-center gap-2 pt-0.5">
                              {dept.scannedProposalUrl && (
                                <a
                                  href={dept.scannedProposalUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11px] text-blue-600 hover:underline inline-flex items-center gap-0.5"
                                >
                                  <FileText className="h-3 w-3" /> Tờ trình scan
                                </a>
                              )}
                              {dept.scannedMinutesUrl && (
                                <a
                                  href={dept.scannedMinutesUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11px] text-blue-600 hover:underline inline-flex items-center gap-0.5"
                                >
                                  <FileCheck className="h-3 w-3" /> BB họp
                                </a>
                              )}
                            </div>
                          </TableCell>

                          {/* Total LĐTT */}
                          <TableCell className="text-center font-bold text-slate-700">
                            {dept.totalEligibleLdtt}
                          </TableCell>

                          {/* CSTĐCS Quota vs Nominated */}
                          <TableCell className="text-center">
                            <div className="flex flex-col items-center">
                              <span
                                className={`text-sm font-bold ${
                                  isExceeded ? "text-red-700 text-base" : "text-slate-800"
                                }`}
                              >
                                {dept.cstdcsNominatedCount} / {dept.cstdcsQuota}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                (Đề xuất / Tối đa)
                              </span>
                            </div>
                          </TableCell>

                          {/* Ratio */}
                          <TableCell className="text-center">
                            {dept.totalEligibleLdtt > 0 ? (
                              <Badge
                                variant="outline"
                                className={`text-xs ${
                                  isExceeded
                                    ? "bg-red-100 text-red-800 border-red-300 font-bold"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {((dept.cstdcsNominatedCount / dept.totalEligibleLdtt) * 100).toFixed(1)}%
                              </Badge>
                            ) : (
                              "0%"
                            )}
                          </TableCell>

                          {/* Warning / Explanation */}
                          <TableCell className="text-center">
                            {isExceeded ? (
                              <div className="flex flex-col items-center gap-1">
                                <Badge className="animate-pulse bg-red-600 hover:bg-red-700 text-white font-bold text-[10px] tracking-wide uppercase px-2 py-0.5 shadow-xs">
                                  CẢNH BÁO VƯỢT TRẦN
                                </Badge>
                                <span className="text-[11px] text-red-700 font-semibold">
                                  Vượt {dept.cstdcsNominatedCount - dept.cstdcsQuota} người
                                </span>
                                {hasException && (
                                  <span className="text-[10px] text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-sm">
                                    Có đơn giải trình
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-emerald-600 font-medium flex items-center justify-center gap-1">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Đúng quy định
                              </span>
                            )}
                          </TableCell>

                          {/* Status */}
                          <TableCell className="text-center">
                            {reviewStatus === "APPROVED" || dept.status === "COUNCIL_APPROVED" ? (
                              <Badge className="bg-emerald-600 text-white text-xs">Đã duyệt thông qua</Badge>
                            ) : reviewStatus === "EXCEPTION_ACCEPTED" ? (
                              <Badge className="bg-blue-600 text-white text-xs">Duyệt đặc cách</Badge>
                            ) : reviewStatus === "RETURNED" || dept.status === "RETURNED" ? (
                              <Badge variant="destructive" className="text-xs">Đã trả về</Badge>
                            ) : reviewStatus === "PENDING_COUNCIL_EXCEPTION" ? (
                              <Badge className="bg-amber-500 text-white text-xs">Chờ duyệt đặc cách</Badge>
                            ) : (
                              <Badge variant="secondary" className="text-xs">Chờ thẩm định</Badge>
                            )}
                          </TableCell>

                          {/* Actions */}
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 px-2 text-xs gap-1"
                                onClick={() => setInspectDept(dept)}
                                title="Xem danh sách ứng viên & chi tiết"
                              >
                                <Eye className="h-3.5 w-3.5 text-slate-600" />
                                <span>Chi tiết</span>
                              </Button>

                              {/* Quick Review Buttons */}
                              {isExceeded ? (
                                <>
                                  <Button
                                    size="sm"
                                    className="h-8 px-2 text-xs bg-amber-600 hover:bg-amber-700 text-white gap-1"
                                    onClick={() => handleOpenExceptionDialog(dept.dossierId)}
                                    disabled={actionLoading}
                                    title="Chấp thuận ngoại lệ vượt trần"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>Đặc cách</span>
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    className="h-8 px-2 text-xs gap-1"
                                    onClick={() => handleOpenReturnDialog(dept.dossierId)}
                                    disabled={actionLoading}
                                    title="Yêu cầu Đơn vị điều chỉnh"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    <span>Y/c Điều chỉnh</span>
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button
                                    size="sm"
                                    className="h-8 px-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                                    onClick={() => handleApprove(dept.dossierId)}
                                    disabled={actionLoading}
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>Duyệt</span>
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 px-2 text-xs text-orange-600 border-orange-200 hover:bg-orange-50 gap-1"
                                    onClick={() => handleOpenReturnDialog(dept.dossierId)}
                                    disabled={actionLoading}
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    <span>Trả lại</span>
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 2: Paper Ballot Fallback ───────────────────────────── */}
        <TabsContent value="ballot" className="space-y-4">
          <Card className="shadow-xs border-slate-200">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
                    <Vote className="h-5 w-5 text-[#21409A]" />
                    <span>Nhập Kết quả Bỏ phiếu Giấy Hội đồng Toàn trường</span>
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500 mt-1">
                    Nhập số phiếu tán thành cho từng ứng viên đề xuất danh hiệu CSTĐCS và upload biên bản kiểm phiếu scan
                  </CardDescription>
                </div>
                <Button
                  onClick={handleSaveBallots}
                  disabled={ballotSaving || paperBallots.length === 0}
                  className="bg-[#21409A] hover:bg-[#1a337d] text-white gap-2 shadow-xs"
                >
                  <Save className="h-4 w-4" />
                  <span>{ballotSaving ? "Đang lưu..." : "Lưu Kết quả Bỏ phiếu"}</span>
                </Button>
              </div>

              {/* Scanned Ballot Document Link */}
              <div className="pt-3 flex flex-col sm:flex-row items-center gap-3">
                <Label htmlFor="ballotUrl" className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                  Link Biên bản kiểm phiếu (.pdf scan):
                </Label>
                <Input
                  id="ballotUrl"
                  placeholder="https://.../bien-ban-kiem-phieu-hoi-dong.pdf"
                  value={ballotScanUrl}
                  onChange={(e) => setBallotScanUrl(e.target.value)}
                  className="h-8 text-xs bg-white"
                />
              </div>
            </CardHeader>

            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50 text-slate-700 text-xs uppercase">
                  <TableRow>
                    <TableHead className="w-[50px] text-center">STT</TableHead>
                    <TableHead className="w-[180px]">Họ và Tên</TableHead>
                    <TableHead className="w-[160px]">Đơn vị</TableHead>
                    <TableHead className="w-[150px]">Danh hiệu đề xuất</TableHead>
                    <TableHead className="text-center w-[120px]">Tổng số phiếu</TableHead>
                    <TableHead className="text-center w-[120px]">Phiếu tán thành</TableHead>
                    <TableHead className="text-center w-[120px]">Phiếu không tán thành</TableHead>
                    <TableHead className="text-center w-[120px]">Tỷ lệ tán thành</TableHead>
                    <TableHead className="text-center w-[120px]">Kết quả</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paperBallots.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-8 text-slate-400 text-sm">
                        Không có ứng viên nào cần bỏ phiếu giấy trong đợt này.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paperBallots.map((ballot, idx) => {
                      const ratio = ballot.voteRatio || 0;
                      const passed = ballot.isPassed ?? ratio >= 80.0;

                      return (
                        <TableRow key={idx} className="hover:bg-slate-50">
                          <TableCell className="text-center font-medium text-slate-500 text-xs">
                            {idx + 1}
                          </TableCell>
                          <TableCell className="font-semibold text-slate-900 text-xs">
                            {ballot.nomineeName}
                          </TableCell>
                          <TableCell className="text-slate-600 text-xs">
                            {ballot.departmentName || "---"}
                          </TableCell>
                          <TableCell className="text-xs font-medium text-slate-700">
                            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[11px]">
                              {ballot.awardTitle}
                            </Badge>
                          </TableCell>

                          {/* Total votes */}
                          <TableCell className="text-center">
                            <Input
                              type="number"
                              min={1}
                              value={ballot.totalVotes}
                              onChange={(e) =>
                                handleVoteChange(idx, Number(e.target.value), ballot.agreeVotes)
                              }
                              className="h-7 w-20 text-center text-xs mx-auto"
                            />
                          </TableCell>

                          {/* Agree votes */}
                          <TableCell className="text-center">
                            <Input
                              type="number"
                              min={0}
                              max={ballot.totalVotes}
                              value={ballot.agreeVotes}
                              onChange={(e) =>
                                handleVoteChange(idx, ballot.totalVotes, Number(e.target.value))
                              }
                              className="h-7 w-20 text-center text-xs mx-auto font-semibold text-emerald-700"
                            />
                          </TableCell>

                          {/* Disagree votes (auto) */}
                          <TableCell className="text-center text-xs font-medium text-slate-500">
                            {ballot.disagreeVotes}
                          </TableCell>

                          {/* Ratio */}
                          <TableCell className="text-center text-xs font-bold text-slate-800">
                            {ratio.toFixed(1)}%
                          </TableCell>

                          {/* Pass/Fail badge */}
                          <TableCell className="text-center">
                            {passed ? (
                              <Badge className="bg-emerald-600 text-white text-[11px]">
                                Đạt ({ratio.toFixed(0)}%)
                              </Badge>
                            ) : (
                              <Badge variant="destructive" className="text-[11px]">
                                Không đạt
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ─── MODAL: Unit Dossier Inspection (Details) ───────────────── */}
      <Dialog open={!!inspectDept} onOpenChange={(open) => !open && setInspectDept(null)}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center justify-between">
              <span>Hồ sơ Đề xuất Thi đua: {inspectDept?.departmentName}</span>
              {inspectDept?.isCeilingExceeded && (
                <Badge className="bg-red-600 text-white text-xs animate-pulse">
                  CẢNH BÁO VƯỢT TRẦN
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Chi tiết Tờ trình 01, Biên bản họp và danh sách cá nhân / tập thể được đề xuất
            </DialogDescription>
          </DialogHeader>

          {inspectDept && (
            <div className="space-y-4 pt-2">
              {/* Quota breakdown box */}
              <div
                className={`p-3 rounded-lg border text-xs ${
                  inspectDept.isCeilingExceeded
                    ? "bg-red-50 border-red-200 text-red-900"
                    : "bg-emerald-50 border-emerald-200 text-emerald-900"
                }`}
              >
                <div className="font-bold flex items-center gap-2">
                  {inspectDept.isCeilingExceeded ? (
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  )}
                  <span>
                    Đơn vị đề xuất {inspectDept.cstdcsNominatedCount} CSTĐCS / Chỉ tiêu tối đa {inspectDept.cstdcsQuota}{" "}
                    {inspectDept.isCeilingExceeded
                      ? `(Vượt ${inspectDept.cstdcsNominatedCount - inspectDept.cstdcsQuota} người)`
                      : "(Hợp lệ theo trần 15%)"}
                  </span>
                </div>
                <div className="mt-1 text-slate-600">
                  Tổng số LĐTT đơn vị: <strong>{inspectDept.totalEligibleLdtt}</strong> người. Trần CSTĐCS = ⌊{inspectDept.totalEligibleLdtt} × 15%⌋ = <strong>{inspectDept.cstdcsQuota}</strong> người.
                </div>
              </div>

              {/* Exception note if exists */}
              {inspectDept.hasExceptionExplanation && (
                <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900 space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-amber-700" />
                    <span>Giải trình đề xuất vượt trần của đơn vị:</span>
                  </div>
                  <p className="text-slate-700 italic">
                    {inspectDept.exceptionExplanationText || "Đơn vị có đính kèm công văn giải trình chi tiết về thành tích đột xuất."}
                  </p>
                  {inspectDept.exceptionAttachmentUrl && (
                    <a
                      href={inspectDept.exceptionAttachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 hover:underline inline-flex items-center gap-1 mt-1 font-medium"
                    >
                      <ExternalLink className="h-3 w-3" /> Xem file giải trình đính kèm
                    </a>
                  )}
                </div>
              )}

              {/* Scanned files row */}
              <div className="flex flex-wrap items-center gap-4 text-xs">
                {inspectDept.scannedProposalUrl && (
                  <a
                    href={inspectDept.scannedProposalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 border rounded-md bg-slate-50 hover:bg-slate-100 flex items-center gap-2 text-blue-600 font-medium"
                  >
                    <FileText className="h-4 w-4" />
                    <span>Tờ trình 01 Scan (Số: {inspectDept.proposalNumber || "---"})</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {inspectDept.scannedMinutesUrl && (
                  <a
                    href={inspectDept.scannedMinutesUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 border rounded-md bg-slate-50 hover:bg-slate-100 flex items-center gap-2 text-blue-600 font-medium"
                  >
                    <FileCheck className="h-4 w-4" />
                    <span>Biên bản họp Scan (Số: {inspectDept.meetingMinutesNumber || "---"})</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {/* Nominees list */}
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-2">
                  Danh sách Cá nhân & Tập thể được đề xuất ({inspectDept.nominations.length}):
                </h4>
                <div className="border rounded-md overflow-hidden">
                  <Table>
                    <TableHeader className="bg-slate-50 text-[11px] uppercase">
                      <TableRow>
                        <TableHead className="w-[50px] text-center">STT</TableHead>
                        <TableHead>Họ và Tên</TableHead>
                        <TableHead>Chức danh / Đơn vị</TableHead>
                        <TableHead>Danh hiệu đề xuất</TableHead>
                        <TableHead className="w-[180px]">Thành tích nổi bật</TableHead>
                        <TableHead className="text-center">Số tháng loại A</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inspectDept.nominations.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-4 text-xs text-slate-400">
                            Không có ứng viên nào.
                          </TableCell>
                        </TableRow>
                      ) : (
                        inspectDept.nominations.map((nom, idx) => (
                          <TableRow key={nom.id || idx} className="text-xs">
                            <TableCell className="text-center text-slate-500">{idx + 1}</TableCell>
                            <TableCell className="font-semibold text-slate-800">{(nom.userFullName || 'Ứng viên')}</TableCell>
                            <TableCell className="text-slate-600">{(nom.personalId || inspectDept.departmentName)}</TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={`text-[11px] ${
                                  nom.awardTitle.includes("CSTĐCS")
                                    ? "bg-amber-50 text-amber-800 border-amber-300 font-bold"
                                    : "bg-blue-50 text-blue-800 border-blue-200"
                                }`}
                              >
                                {nom.awardTitle}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-slate-600 max-w-[200px] truncate" title={nom.note}>
                              {nom.note || "Đạt chuẩn nhiệm vụ năm học"}
                            </TableCell>
                            <TableCell className="text-center font-bold text-emerald-700">
                              {"10/10"}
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

          <DialogFooter className="mt-4 gap-2 flex-wrap">
            <Button variant="outline" onClick={() => setInspectDept(null)}>
              Đóng
            </Button>
            {inspectDept?.isCeilingExceeded ? (
              <>
                <Button
                  className="bg-amber-600 hover:bg-amber-700 text-white gap-1.5"
                  onClick={() => {
                    handleOpenExceptionDialog(inspectDept.dossierId);
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Chấp thuận đặc cách</span>
                </Button>
                <Button
                  variant="destructive"
                  className="gap-1.5"
                  onClick={() => {
                    handleOpenReturnDialog(inspectDept.dossierId);
                  }}
                >
                  <XCircle className="h-4 w-4" />
                  <span>Yêu cầu Đơn vị điều chỉnh</span>
                </Button>
              </>
            ) : (
              <Button
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                onClick={() => {
                  if (inspectDept) handleApprove(inspectDept.dossierId);
                }}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Duyệt thông qua</span>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: Exception Acceptance Dialog ─────────────────────── */}
      <Dialog open={exceptionDialogOpen} onOpenChange={setExceptionDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-amber-800 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-amber-600" />
              <span>Chấp thuận Đặc cách Vượt trần</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Ghi nhận quyết định phê duyệt ngoại lệ chỉ tiêu cho đơn vị theo cơ chế đặc cách của Nhà trường.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <Label htmlFor="exceptionReason" className="font-semibold text-slate-700">
              Lý do chấp thuận đặc cách:
            </Label>
            <Textarea
              id="exceptionReason"
              rows={4}
              placeholder="Nhập căn cứ chấp thuận (VD: Đơn vị đạt giải thưởng nghiên cứu khoa học cấp Bộ, được BGH thống nhất ngoại lệ...)"
              value={exceptionReason}
              onChange={(e) => setExceptionReason(e.target.value)}
              className="text-xs"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setExceptionDialogOpen(false)}>
              Hủy
            </Button>
            <Button
              size="sm"
              className="bg-amber-600 hover:bg-amber-700 text-white"
              onClick={handleConfirmException}
              disabled={actionLoading}
            >
              {actionLoading ? "Đang xử lý..." : "Xác nhận Đặc cách"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL: Return / Request Adjustment Dialog ──────────────── */}
      <Dialog open={returnDialogOpen} onOpenChange={setReturnDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-red-800 flex items-center gap-2">
              <XCircle className="h-5 w-5 text-red-600" />
              <span>Yêu cầu Đơn vị Điều chỉnh Hồ sơ</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Gửi thông báo và chuyển hồ sơ về trạng thái để Trưởng đơn vị cập nhật lại danh sách hoặc bổ sung minh chứng.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <Label htmlFor="returnComments" className="font-semibold text-slate-700">
              Ý kiến thẩm định / Lý do yêu cầu điều chỉnh:
            </Label>
            <Textarea
              id="returnComments"
              rows={4}
              placeholder="VD: Đơn vị vượt chỉ tiêu 1 CSTĐCS (đề xuất 4/3). Đề nghị đơn vị họp bình xét lại danh sách theo đúng tỷ lệ 15% hoặc bổ sung tờ trình giải trình đặc cách."
              value={returnComments}
              onChange={(e) => setReturnComments(e.target.value)}
              className="text-xs"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setReturnDialogOpen(false)}>
              Hủy
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={handleConfirmReturn}
              disabled={actionLoading}
            >
              {actionLoading ? "Đang gửi..." : "Gửi Yêu cầu Điều chỉnh"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
