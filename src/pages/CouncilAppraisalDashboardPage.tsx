import { StatKpiCard } from "@/features/dashboard/components/StatKpiCard";
import { ActivePeriodLabel } from "@/components/evaluation/ActivePeriodLabel";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card,CardContent,CardHeader,CardTitle } from "@/components/ui/card";
import {
Dialog,
DialogContent,
DialogDescription,
DialogFooter,
DialogHeader,
DialogTitle,
} from "@/components/ui/dialog";
import {
Table,
TableBody,
TableCell,
TableHead,
TableHeader,
TableRow,
} from "@/components/ui/table";
import { Tabs,TabsContent,TabsList,TabsTrigger } from "@/components/ui/tabs";
import { evaluationApi } from "@/features/evaluation/api";
import { SchoolDossierReview } from "@/components/evaluation/SchoolDossierReview";
import { SchoolVotePanel } from "@/components/evaluation/SchoolVotePanel";
import type {
CouncilAppraisalSummaryDto,
DepartmentAppraisalItemDto,
PeriodResponseDto,
} from "@/services/evaluation.types";
import {
AlertTriangle,
ArrowRight,
Award,
Building2,
CheckCircle2,
Eye,
FileCheck,
FileText,
RefreshCw,
Users,
Vote,
} from "lucide-react";
import { useEffect,useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

export default function CouncilAppraisalDashboardPage() {
  const navigate = useNavigate();

  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [summary, setSummary] = useState<CouncilAppraisalSummaryDto | null>(null);
  const [loading, setLoading] = useState(false);

  // Modal inspection & actions
  const [inspectDept, setInspectDept] = useState<DepartmentAppraisalItemDto | null>(null);

  // Initial load: periods
  useEffect(() => {
    async function loadPeriods() {
      try {
        const periodList = await evaluationApi.getPeriods();
        setPeriods(periodList);
        if (periodList.length > 0) {
          const active = periodList.find((p) => p.status === "OPEN");
          if (active) setSelectedPeriodId(active.id);
        }
      } catch (err: any) {
        toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.evaluationPeriodsLoadFailed));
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
      setSummary(await evaluationApi.getCouncilAppraisalSummary(periodId));
    } catch (err: any) {
      toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.appraisalBoardLoadFailed));
    } finally {
      setLoading(false);
    }
  };

  // Review actions
  // Paper ballot updates

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner / Navigation */}
      <PageHeader title={"Thẩm định hồ sơ thi đua"} breadcrumbs={[{ label: "Thẩm định hồ sơ thi đua" }]} actions={<><div className="flex items-center gap-3">
          <ActivePeriodLabel period={periods.find((p) => p.id === selectedPeriodId)} />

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
        </div></>} />

      {/* Metric Cards Banner */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatKpiCard compact title="Đơn vị đã nộp hồ sơ" value={`${summary.totalDossiersSubmitted} / ${summary.totalDepartments}`}
            icon={Building2} colorTheme="blue"
            share={summary.totalDepartments ? summary.totalDossiersSubmitted / summary.totalDepartments : undefined} shareLabel="đơn vị" />
          <StatKpiCard compact title="Tổng LĐTT toàn trường" value={summary.totalEligibleLdttAllSchool} unit="người" icon={Users} colorTheme="emerald" />
          <StatKpiCard compact title="Trần CSTĐCS (20%)" value={summary.schoolCstdcsCeiling} unit="người tối đa" icon={Award} colorTheme="amber" />
          <StatKpiCard compact title="CSTĐCS đề xuất" value={summary.totalCstdcsNominatedAllSchool} unit="ứng viên" icon={AlertTriangle}
            colorTheme="cyan" alert={summary.isSchoolCeilingExceeded}
            subtitle={summary.isSchoolCeilingExceeded
              ? `Vượt trần ${summary.totalCstdcsNominatedAllSchool - summary.schoolCstdcsCeiling} người`
              : "Trong hạn mức trần 20%"} />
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
            <span>Họp Hội đồng trường</span>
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
                <TableHeader className="bg-slate-50 text-slate-700 text-sm">
                  <TableRow>
                    <TableHead className="w-[180px]">Đơn vị</TableHead>
                    <TableHead className="w-[140px]">Tờ trình / Biên bản</TableHead>
                    <TableHead className="text-center w-[100px]">Số LĐTT</TableHead>
                    <TableHead className="text-center w-[140px]">CSTĐCS (ĐX / Chỉ tiêu)</TableHead>
                    <TableHead className="text-center w-[100px]">Tỷ lệ CSTĐCS</TableHead>
                    <TableHead className="text-center w-[160px]">Cảnh báo / Giải trình</TableHead>
                    <TableHead className="text-left w-[140px]">Trạng thái HĐ</TableHead>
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
                              <span className="text-xs text-slate-400 font-normal">
                                {dept.nominations.length} ứng viên đề xuất
                              </span>
                            </div>
                          </TableCell>

                          {/* Proposal & Minutes */}
                          <TableCell className="text-sm space-y-1">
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
                                  className="text-xs text-blue-600 hover:underline inline-flex items-center gap-0.5"
                                >
                                  <FileText className="h-3 w-3" /> Tờ trình scan
                                </a>
                              )}
                              {dept.scannedMinutesUrl && (
                                <a
                                  href={dept.scannedMinutesUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs text-blue-600 hover:underline inline-flex items-center gap-0.5"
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
                              <span className="text-xs text-slate-500">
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
                                <Badge className="animate-pulse bg-red-600 hover:bg-red-700 text-white font-bold text-xs tracking-wide uppercase px-2 py-0.5 shadow-xs">
                                  CẢNH BÁO VƯỢT TRẦN
                                </Badge>
                                <span className="text-xs text-red-700 font-semibold">
                                  Vượt {dept.cstdcsNominatedCount - dept.cstdcsQuota} người
                                </span>
                                {hasException && (
                                  <span className="text-xs text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-sm">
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
                          <TableCell className="text-left">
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
                                <span>Thẩm định</span>
                              </Button>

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
          <SchoolVotePanel periodId={selectedPeriodId} />
        </TabsContent>
      </Tabs>

      {/* ─── MODAL: Unit Dossier Inspection (Details) ───────────────── */}
      <Dialog open={!!inspectDept} onOpenChange={(open) => !open && setInspectDept(null)}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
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
            <SchoolDossierReview periodId={selectedPeriodId} departmentId={inspectDept.departmentId}
              dossierId={inspectDept.dossierId} departmentName={inspectDept.departmentName}
              onConcluded={() => { setInspectDept(null); void loadData(selectedPeriodId); }} />
          )}

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setInspectDept(null)}>Đóng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
