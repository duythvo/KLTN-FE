import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card,CardContent,CardDescription,CardHeader,CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from "@/components/ui/select";
import { Tabs,TabsContent,TabsList,TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { departmentApi } from "@/features/departments/api";
import { evaluationApi } from "@/features/evaluation/api";
import { userApi } from "@/features/users/api";
import type { DepartmentResponse } from "@/services/department.types";
import type {
AnnualEvaluationRating,
PeriodResponseDto,
UnitEvaluationRequestDto,
UnitEvaluationResponseDto,
UnitPrecheckSummaryDto,
} from "@/services/evaluation.types";
import {
Save,
Send,
ShieldAlert
} from "lucide-react";
import { useEffect,useState } from "react";
import { toast } from "sonner";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

export default function UnitQualityEvaluationPage() {
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");

  const [evaluation, setEvaluation] = useState<UnitEvaluationResponseDto | null>(null);
  const [precheck, setPrecheck] = useState<UnitPrecheckSummaryDto | null>(null);
  const [saving, setSaving] = useState(false);

  // Form states
  // Mẫu 06
  const [workReportSummary, setWorkReportSummary] = useState("");
  // Mẫu 07
  const [scorePart1, setScorePart1] = useState<number>(20); // Tiêu chí I (max 20)
  const [scorePart2, setScorePart2] = useState<number>(55); // Tiêu chí II (max 60)
  const [scorePart3, setScorePart3] = useState<number>(18); // Tiêu chí III (max 20)
  const [proposedRating, setProposedRating] =
    useState<AnnualEvaluationRating>("HOAN_THANH_TOT_NHIEM_VU");
  // Mẫu 08
  const [meetingDate, setMeetingDate] = useState("");
  const [totalStaffCount, setTotalStaffCount] = useState<number>(0);
  const [attendeeCount, setAttendeeCount] = useState<number>(0);
  const [voteRatio, setVoteRatio] = useState<number>(100);
  const [meetingMinutesSummary, setMeetingMinutesSummary] = useState("");

  const totalSelfScore = Math.min(100, Math.max(0, scorePart1 + scorePart2 + scorePart3));

  useEffect(() => {
    // 1. Load đợt đánh giá
    evaluationApi
      .getPeriods()
      .then((data) => {
        setPeriods(data);
        const active = data.find((p) => p.status === "OPEN") || data[0];
        if (active) setSelectedPeriodId(active.id);
      })
      .catch((err) => toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.evaluationPeriodsLoadFailed)));

    // 2. Load danh sách đơn vị & thông tin user hiện tại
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
      .catch(() => toast.error(COMMON_UI_MESSAGES.unitInfoLoadFailed));
  }, []);

  const loadData = async (periodId: string, deptId: string) => {
    if (!periodId || !deptId) return;
    try {
      const [evalData, precheckData] = await Promise.all([
        evaluationApi.getUnitEvaluation(periodId, deptId),
        evaluationApi.getUnitPrecheckSummary(periodId, deptId),
      ]);
      setEvaluation(evalData);
      setPrecheck(precheckData);

      setWorkReportSummary(evalData.workReportSummary || "");
      setProposedRating(evalData.proposedRating || "HOAN_THANH_TOT_NHIEM_VU");
      setMeetingMinutesSummary(evalData.meetingMinutesSummary || "");
      setMeetingDate(evalData.meetingDate ? evalData.meetingDate.split("T")[0] : "");
      setAttendeeCount(evalData.attendeeCount || precheckData.totalStaff);
      setTotalStaffCount(evalData.totalStaffCount || precheckData.totalStaff);
      setVoteRatio(evalData.voteRatio || 100.0);

      // Điểm chấm
      if (evalData.criteriaScoresJson) {
        try {
          const parsed = JSON.parse(evalData.criteriaScoresJson);
          setScorePart1(parsed.scorePart1 ?? 20);
          setScorePart2(parsed.scorePart2 ?? 55);
          setScorePart3(parsed.scorePart3 ?? 18);
        } catch {
          // ignore
        }
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.unitEvaluationLoadFailed));
    }
  };

  useEffect(() => {
    if (selectedPeriodId && selectedDeptId) {
      loadData(selectedPeriodId, selectedDeptId);
    }
  }, [selectedPeriodId, selectedDeptId]);

  const buildRequestDto = (): UnitEvaluationRequestDto => {
    const criteriaScoresJson = JSON.stringify({
      scorePart1,
      scorePart2,
      scorePart3,
      total: totalSelfScore,
    });

    return {
      periodId: selectedPeriodId,
      departmentId: selectedDeptId,
      workReportSummary,
      criteriaScoresJson,
      totalSelfScore,
      proposedRating,
      meetingMinutesSummary,
      meetingDate: meetingDate || undefined,
      attendeeCount,
      totalStaffCount,
      voteRatio,
    };
  };

  const handleSaveDraft = async () => {
    if (!selectedPeriodId || !selectedDeptId) return;
    setSaving(true);
    try {
      const saved = await evaluationApi.saveUnitEvaluationDraft(buildRequestDto());
      setEvaluation(saved);
      toast.success(COMMON_UI_MESSAGES.unitEvaluationDraftSaved);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.unitEvaluationDraftSaveFailed));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPeriodId || !selectedDeptId) return;
    if (!workReportSummary.trim()) {
      toast.warning("Vui lòng nhập tóm tắt báo cáo công tác (Mẫu 06)");
      return;
    }
    if (!meetingMinutesSummary.trim()) {
      toast.warning("Vui lòng nhập tóm tắt biên bản họp đơn vị (Mẫu 08)");
      return;
    }

    setSaving(true);
    try {
      const submitted = await evaluationApi.submitUnitEvaluation(buildRequestDto());
      setEvaluation(submitted);
      toast.success(COMMON_UI_MESSAGES.unitEvaluationSubmitted);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.unitEvaluationSubmitFailed));
    } finally {
      setSaving(false);
    }
  };

  const isReadOnly = evaluation?.status === "SUBMITTED" || evaluation?.status === "APPROVED";

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* Header */}
      <PageHeader title={"Đánh giá chất lượng đơn vị"} breadcrumbs={[{ label: "Đánh giá chất lượng đơn vị" }]} actions={<><div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Đơn vị:</Label>
            <Select value={selectedDeptId} onValueChange={setSelectedDeptId}>
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder="Chọn đơn vị..." />
              </SelectTrigger>
              <SelectContent>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.departmentName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium">Đợt:</Label>
            <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Chọn đợt..." />
              </SelectTrigger>
              <SelectContent>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.academicYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div></>} />

      {/* Disciplinary & Rating Cap Alert Banner ("Worst-case wins") */}
      {precheck?.isRatingCapped && (
        <Card className="border-red-300 bg-red-50/70">
          <CardContent className="p-4 flex items-start gap-3">
            <ShieldAlert className="h-6 w-6 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm text-red-950">
              <div className="font-bold flex items-center gap-2">
                Cảnh Báo Khống Chế Trần Xếp Loại Do Kỷ Luật (Ma trận "Worst-case Wins"):
                <Badge variant="destructive">{precheck.maxDisciplineSeverity}</Badge>
              </div>
              <p className="leading-relaxed">{precheck.capReason}</p>
              <div className="text-xs text-red-800 font-medium">
                Mức tự xếp loại tối đa cho phép: <u>{precheck.ratingCap}</u>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Tổng nhân sự đơn vị</div>
          <div className="text-2xl font-bold mt-1 text-blue-600">
            {precheck?.totalStaff ?? 0}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Đã nộp hồ sơ cá nhân</div>
          <div className="text-2xl font-bold mt-1 text-indigo-600">
            {precheck?.submittedStaffCount ?? 0} / {precheck?.totalStaff ?? 0}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Đủ điều kiện LĐTT</div>
          <div className="text-2xl font-bold mt-1 text-emerald-600">
            {precheck?.eligibleLdttCount ?? 0}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Chỉ tiêu trần CSTĐCS (15%)</div>
          <div className="text-2xl font-bold mt-1 text-amber-600">
            {precheck?.cstdcsQuota ?? 0}
          </div>
        </Card>
      </div>

      {/* Appraisal Result if already appraised by School */}
      {evaluation?.status === "APPRAISED" && (
        <Card className="border-emerald-300 bg-emerald-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-emerald-900 flex items-center gap-2">
              
              Kết Quả Thẩm Định Của Ban TCHC / Ban Giám Hiệu
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1 text-emerald-950">
            <div>
              Điểm thẩm định: <strong>{evaluation.appraisalScore} / 100</strong>
            </div>
            <div>
              Xếp loại thẩm định: <strong>{evaluation.appraisalRating}</strong>
            </div>
            {evaluation.appraisalComment && (
              <div>
                Ý kiến thẩm định: <em>{evaluation.appraisalComment}</em>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Main Tabs for 3 Forms */}
      <Tabs defaultValue="mau07" className="space-y-4">
        <TabsList className="grid grid-cols-3 w-full">
          <TabsTrigger value="mau06">Mẫu 06: Báo cáo công tác</TabsTrigger>
          <TabsTrigger value="mau07">Mẫu 07: Tự chấm điểm</TabsTrigger>
          <TabsTrigger value="mau08">Mẫu 08: Biên bản họp</TabsTrigger>
        </TabsList>

        {/* Tab 1: Mẫu 06 */}
        <TabsContent value="mau06">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                
                Mẫu 06: Báo Cáo Tổng Kết Công Tác Năm Học Của Đơn Vị
              </CardTitle>
              
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm font-semibold">
                  Tóm tắt nội dung báo cáo công tác <span className="text-red-500">*</span>:
                </Label>
                <Textarea
                  rows={10}
                  placeholder="Ghi tóm tắt kết quả đạt được của đơn vị trong năm học: công tác đào tạo, quản lý sinh viên, nghiên cứu khoa học, chuyển giao công nghệ, hợp tác quốc tế, công tác tư tưởng chính trị và đoàn thể..."
                  value={workReportSummary}
                  onChange={(e) => setWorkReportSummary(e.target.value)}
                  disabled={isReadOnly}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Mẫu 07 */}
        <TabsContent value="mau07">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    
                    Mẫu 07: Phiếu Tự Chấm Điểm Đánh Giá Chất Lượng Đơn Vị
                  </CardTitle>
                  <CardDescription>
                    Tự chấm điểm theo 3 nhóm tiêu chí chuẩn quy định tại Công văn 882 (Thang điểm 100)
                  </CardDescription>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">Tổng điểm tự chấm</div>
                  <div className="text-3xl font-extrabold text-primary">
                    {totalSelfScore} <span className="text-sm font-normal text-muted-foreground">/ 100</span>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Tiêu chí I */}
              <div className="p-4 rounded-lg border bg-muted/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm">
                    Tiêu chí I: Chấp hành chủ trương đường lối của Đảng, chính sách pháp luật của Nhà nước và quy chế cơ quan (Tối đa 20 điểm)
                  </div>
                  <div className="w-24">
                    <Input
                      type="number"
                      min={0}
                      max={20}
                      value={scorePart1}
                      onChange={(e) => setScorePart1(Math.min(20, Math.max(0, Number(e.target.value))))}
                      disabled={isReadOnly}
                      className="font-bold text-center"
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Gồm các tiêu chí: Ý thức chấp hành kỷ luật lao động, tinh thần đoàn kết nội bộ, thực hiện quy chế dân chủ ở cơ sở, không có cán bộ vi phạm đạo đức nhà giáo.
                </p>
              </div>

              {/* Tiêu chí II */}
              <div className="p-4 rounded-lg border bg-muted/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm">
                    Tiêu chí II: Kết quả thực hiện nhiệm vụ theo kế hoạch công tác năm học (Tối đa 60 điểm)
                  </div>
                  <div className="w-24">
                    <Input
                      type="number"
                      min={0}
                      max={60}
                      value={scorePart2}
                      onChange={(e) => setScorePart2(Math.min(60, Math.max(0, Number(e.target.value))))}
                      disabled={isReadOnly}
                      className="font-bold text-center"
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Gồm: Tiến độ và chất lượng giảng dạy, tỷ lệ sinh viên tốt nghiệp đúng hạn, đề tài NCKH các cấp, bài báo khoa học quốc tế, phục vụ cộng đồng và kiểm định chất lượng CTĐT.
                </p>
              </div>

              {/* Tiêu chí III */}
              <div className="p-4 rounded-lg border bg-muted/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm">
                    Tiêu chí III: Đổi mới sáng tạo, chuyển đổi số và cải cách hành chính (Tối đa 20 điểm)
                  </div>
                  <div className="w-24">
                    <Input
                      type="number"
                      min={0}
                      max={20}
                      value={scorePart3}
                      onChange={(e) => setScorePart3(Math.min(20, Math.max(0, Number(e.target.value))))}
                      disabled={isReadOnly}
                      className="font-bold text-center"
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Gồm: Đổi mới phương pháp giảng dạy kết hợp LMS, số hóa quy trình quản lý, giải pháp sáng kiến cải tiến được cấp Trường công nhận.
                </p>
              </div>

              {/* Proposed Rating */}
              <div className="space-y-2 pt-2 border-t">
                <Label className="text-sm font-semibold">Mức Tự Xếp Loại Đề Xuất Của Đơn Vị:</Label>
                <Select
                  value={proposedRating}
                  onValueChange={(v) => setProposedRating(v as AnnualEvaluationRating)}
                  disabled={isReadOnly}
                >
                  <SelectTrigger className="w-full md:w-[350px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="HOAN_THANH_XUAT_SAC_NHIEM_VU">
                      Hoàn thành xuất sắc nhiệm vụ (Từ 90 điểm trở lên)
                    </SelectItem>
                    <SelectItem value="HOAN_THANH_TOT_NHIEM_VU">
                      Hoàn thành tốt nhiệm vụ (Từ 70 đến dưới 90 điểm)
                    </SelectItem>
                    <SelectItem value="HOAN_THANH_NHIEM_VU">
                      Hoàn thành nhiệm vụ (Từ 50 đến dưới 70 điểm)
                    </SelectItem>
                    <SelectItem value="KHONG_HOAN_THANH_NHIEM_VU">
                      Không hoàn thành nhiệm vụ (Dưới 50 điểm)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Mẫu 08 */}
        <TabsContent value="mau08">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                
                Mẫu 08: Biên Bản Họp Đánh Giá, Phân Loại Tập Thể Đơn Vị
              </CardTitle>
              
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Ngày họp:</Label>
                  <Input
                    type="date"
                    value={meetingDate}
                    onChange={(e) => setMeetingDate(e.target.value)}
                    disabled={isReadOnly}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Tổng số CB-GV:</Label>
                  <Input
                    type="number"
                    value={totalStaffCount}
                    onChange={(e) => setTotalStaffCount(Number(e.target.value))}
                    disabled={isReadOnly}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Số người có mặt:</Label>
                  <Input
                    type="number"
                    value={attendeeCount}
                    onChange={(e) => setAttendeeCount(Number(e.target.value))}
                    disabled={isReadOnly}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Tỷ lệ biểu quyết tán thành (%):</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={voteRatio}
                    onChange={(e) => setVoteRatio(Number(e.target.value))}
                    disabled={isReadOnly}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold">
                  Tóm tắt ý kiến đóng góp tại cuộc họp <span className="text-red-500">*</span>:
                </Label>
                <Textarea
                  rows={6}
                  placeholder="Ghi nhận các ý kiến góp ý của viên chức, người lao động tại cuộc họp đơn vị..."
                  value={meetingMinutesSummary}
                  onChange={(e) => setMeetingMinutesSummary(e.target.value)}
                  disabled={isReadOnly}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-4 border-t">
        <Badge
          variant={
            evaluation?.status === "APPRAISED"
              ? "default"
              : evaluation?.status === "SUBMITTED"
              ? "secondary"
              : evaluation?.status === "RETURNED"
              ? "destructive"
              : "outline"
          }
          className="text-sm px-3 py-1"
        >
          Trạng thái hồ sơ: {evaluation?.status ?? "DRAFT"}
        </Badge>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            disabled={saving || isReadOnly}
            onClick={handleSaveDraft}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            Lưu Bản Nháp
          </Button>
          <Button
            disabled={saving || isReadOnly}
            onClick={handleSubmit}
            className="gap-2 bg-primary hover:bg-primary/90"
          >
            <Send className="h-4 w-4" />
            Nộp đánh giá
          </Button>
        </div>
      </div>
    </div>
  );
}

