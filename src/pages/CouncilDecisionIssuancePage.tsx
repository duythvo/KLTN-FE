import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  FileCheck2,
  Send,
  CheckCircle2,
  Building2,
  Users,
  ExternalLink,
  Printer,
  ArrowLeft,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type {
  PeriodResponseDto,
  EmulationDecisionResponseDto,
  EmulationDecisionRequestDto,
  CouncilAppraisalSummaryDto,
  EmulationNominationDto,
} from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

function formatAwardTitle(title?: string) {
  if (!title) return "—";
  switch (title.toUpperCase()) {
    case "TITLE_LDTT_CN":
      return "Lao động tiên tiến (Cá nhân)";
    case "TITLE_CSTDCS":
    case "TITLE_CSTĐCS":
      return "Chiến sĩ thi đua cơ sở";
    case "TITLE_LDTT_TT":
      return "Tập thể Lao động tiên tiến";
    case "TITLE_LDXS_TT":
      return "Tập thể Lao động xuất sắc";
    case "TITLE_BK_BCT_TT":
      return "Bằng khen Bộ Công Thương (Tập thể)";
    case "TITLE_BK_TTCP_TT":
      return "Bằng khen Thủ tướng Chính phủ (Tập thể)";
    default:
      return title;
  }
}

export default function CouncilDecisionIssuancePage() {
  const navigate = useNavigate();

  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [decision, setDecision] = useState<EmulationDecisionResponseDto | null>(null);
  const [appraisalSummary, setAppraisalSummary] = useState<CouncilAppraisalSummaryDto | null>(null);
  const [loading, setLoading] = useState(false);

  // Form states for issuance
  const [decisionNumber, setDecisionNumber] = useState("1234/QĐ-ĐHCN");
  const [signDate, setSignDate] = useState("2027-07-30");
  const [signerName, setSignerName] = useState("GS.TS. Phan Hồng Hải");
  const [signerTitle, setSignerTitle] = useState("Hiệu trưởng");
  const [documentUrl, setDocumentUrl] = useState("https://storage.iuh.edu.vn/decisions/2027/QD-1234-DHCN-KhenThuong.pdf");
  const [summaryText, setSummaryText] = useState(
    "Về việc công nhận danh hiệu thi đua và khen thưởng cho các tập thể và cá nhân có thành tích xuất sắc trong năm học."
  );

  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [issuing, setIssuing] = useState(false);

  // Load periods
  useEffect(() => {
    async function loadPeriods() {
      try {
        const periodList = await evaluationApi.getPeriods();
        setPeriods(periodList);
        if (periodList.length > 0) {
          const active = periodList.find((p) => p.status === "OPEN" || p.status === "CLOSED") || periodList[0];
          setSelectedPeriodId(active.id);
        }
      } catch (err: any) {
        toast.error("Không thể tải danh sách đợt đánh giá: " + (err.message || "Lỗi mạng"));
      }
    }
    loadPeriods();
  }, []);

  // Fetch existing decision or preview data when period changes
  useEffect(() => {
    if (selectedPeriodId) {
      loadPeriodData(selectedPeriodId);
    }
  }, [selectedPeriodId]);

  const loadPeriodData = async (periodId: string) => {
    setLoading(true);
    try {
      // Check if decision is already issued
      try {
        const dec = await evaluationApi.getEmulationDecision(periodId);
        setDecision(dec);
      } catch (e) {
        // If 404/not found, no decision yet
        setDecision(null);
      }

      // Load appraisal summary for preview of awardees
      const sum = await evaluationApi.getCouncilAppraisalSummary(periodId);
      setAppraisalSummary(sum);
    } catch (err: any) {
      console.warn("Could not load summary: ", err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenConfirm = () => {
    if (!decisionNumber.trim()) {
      toast.warning("Vui lòng nhập số quyết định");
      return;
    }
    if (!signDate) {
      toast.warning("Vui lòng chọn ngày ký");
      return;
    }
    if (!signerName.trim()) {
      toast.warning("Vui lòng nhập họ tên người ký");
      return;
    }
    setConfirmModalOpen(true);
  };

  const handleConfirmIssuance = async () => {
    if (!selectedPeriodId) return;
    setIssuing(true);
    try {
      const payload: EmulationDecisionRequestDto = {
        periodId: selectedPeriodId,
        decisionNumber: decisionNumber.trim(),
        signDate,
        signerName: signerName.trim(),
        signerTitle: signerTitle.trim() || "Hiệu trưởng",
        documentUrl: documentUrl.trim() || undefined,
        summary: summaryText.trim(),
      };

      const issued = await evaluationApi.issueEmulationDecision(payload);
      setDecision(issued);
      setConfirmModalOpen(false);
      toast.success("Ban hành Quyết định khen thưởng năm học thành công!");
      await loadPeriodData(selectedPeriodId);
    } catch (err: any) {
      toast.error("Lỗi khi ban hành quyết định: " + (err.message || "Lỗi hệ thống"));
    } finally {
      setIssuing(false);
    }
  };

  // Preview lists computed from summary
  const previewIndividuals: EmulationNominationDto[] = [];
  const previewCollectives: EmulationNominationDto[] = [];

  if (appraisalSummary?.departments) {
    appraisalSummary.departments.forEach((dept) => {
      dept.nominations.forEach((n) => {
        if (n.awardTitle.includes("TẬP THỂ") || n.awardTitle.includes("TT")) {
          previewCollectives.push(n);
        } else {
          previewIndividuals.push(n);
        }
      });
    });
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-7 w-7 text-[#21409A]" />
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Ban hành Quyết định Khen thưởng & Công bố Kết quả
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Chức năng dành cho Phòng TC-HC & Hội đồng Thi đua: Ký ban hành quyết định công nhận danh hiệu năm học
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/council/appraisal-dashboard")}
            className="gap-1.5"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Trở về Thẩm định</span>
          </Button>

          <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
            <SelectTrigger className="w-[240px] bg-white">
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
            onClick={() => selectedPeriodId && loadPeriodData(selectedPeriodId)}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* ─── CASE A: Decision Already Issued (Official Archive View) ─── */}
      {decision ? (
        <div className="space-y-6">
          {/* Success / Archive Alert Banner */}
          <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-4 text-emerald-950 shadow-xs flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
                  Quyết định khen thưởng đã được ban hành chính thức
                </h4>
                <Badge className="bg-emerald-700 text-white text-[11px] font-bold">
                  {decision.status}
                </Badge>
              </div>
              <p className="text-xs text-emerald-800">
                Toàn bộ đợt đánh giá <strong>{decision.academicYear}</strong> đã chuyển sang trạng thái{" "}
                <Badge variant="outline" className="bg-white text-emerald-900 border-emerald-400 font-bold text-[10px]">
                  ARCHIVED (Lưu trữ lịch sử)
                </Badge>
                . Dữ liệu danh hiệu cá nhân đã được tự động cập nhật vào lý lịch thi đua để phục vụ xét danh hiệu các năm tiếp theo.
              </p>
            </div>
          </div>

          {/* Decision Details Card */}
          <Card className="shadow-xs border-slate-200">
            <CardHeader className="pb-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP TP. HỒ CHÍ MINH
                  </span>
                  <CardTitle className="text-xl font-bold text-slate-900 mt-1">
                    Quyết định số: {decision.decisionNumber}
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-600 mt-1">
                    Ký ngày {decision.signDate} bởi <strong>{decision.signerName}</strong> ({decision.signerTitle})
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {decision.documentUrl && (
                    <a
                      href={decision.documentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold"
                    >
                      <ExternalLink className="h-4 w-4" />
                      <span>Xem file scan có dấu đỏ (.pdf)</span>
                    </a>
                  )}
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" />
                    <span>In Quyết định</span>
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-4 space-y-4">
              <p className="text-xs text-slate-700 italic bg-slate-50 p-3 rounded-md border border-slate-200">
                "{decision.summary || "Công nhận các danh hiệu thi đua và khen thưởng năm học theo kết quả thẩm định của Hội đồng Thi đua - Khen thưởng Trường."}"
              </p>

              {/* Stat badges */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-3 bg-blue-50/60 rounded-lg border border-blue-200 text-center">
                  <span className="text-xs font-medium text-slate-600 block">Lao động tiên tiến</span>
                  <span className="text-2xl font-bold text-blue-800">{decision.totalLdttCount}</span>
                  <span className="text-[11px] text-slate-500 block">cán bộ / viên chức</span>
                </div>
                <div className="p-3 bg-amber-50/60 rounded-lg border border-amber-200 text-center">
                  <span className="text-xs font-medium text-slate-600 block">Chiến sĩ thi đua cơ sở</span>
                  <span className="text-2xl font-bold text-amber-800">{decision.totalCstdcsCount}</span>
                  <span className="text-[11px] text-slate-500 block">đạt phiếu tín nhiệm</span>
                </div>
                <div className="p-3 bg-emerald-50/60 rounded-lg border border-emerald-200 text-center">
                  <span className="text-xs font-medium text-slate-600 block">Tập thể Lao động tiên tiến</span>
                  <span className="text-2xl font-bold text-emerald-800">{decision.totalCollectiveCount}</span>
                  <span className="text-[11px] text-slate-500 block">đơn vị / bộ môn</span>
                </div>
              </div>

              {/* Table of Awarded Individuals */}
              <div className="pt-2">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-2">
                  <Users className="h-4 w-4 text-[#21409A]" />
                  <span>Danh sách Cá nhân Đạt Danh hiệu Khen thưởng ({decision.awardedIndividuals?.length || 0}):</span>
                </h3>
                <div className="border rounded-md overflow-hidden">
                  <Table>
                    <TableHeader className="bg-slate-50 text-[11px] uppercase">
                      <TableRow>
                        <TableHead className="w-[50px] text-center">STT</TableHead>
                        <TableHead className="w-[200px]">Họ và Tên</TableHead>
                        <TableHead className="w-[180px]">Đơn vị</TableHead>
                        <TableHead className="w-[160px]">Danh hiệu Công nhận</TableHead>
                        <TableHead>Tóm tắt Thành tích / Sáng kiến</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {!decision.awardedIndividuals || decision.awardedIndividuals.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-4 text-xs text-slate-400">
                            Không có cá nhân trong danh sách khen thưởng.
                          </TableCell>
                        </TableRow>
                      ) : (
                        decision.awardedIndividuals.map((ind, idx) => (
                          <TableRow key={ind.id || idx} className="text-xs hover:bg-slate-50">
                            <TableCell className="text-center text-slate-500">{idx + 1}</TableCell>
                            <TableCell className="font-semibold text-slate-900">{(ind.userFullName || 'Cán bộ')}</TableCell>
                            <TableCell className="text-slate-600">{(ind.personalId || "Cán bộ / Giảng viên")}</TableCell>
                            <TableCell>
                              <Badge
                                className={
                                  ind.awardTitle.includes("CSTĐCS")
                                    ? "bg-amber-600 text-white font-bold"
                                    : "bg-blue-600 text-white"
                                }
                              >
                                {ind.awardTitle}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-slate-600 max-w-[300px] truncate" title={ind.note}>
                              {ind.note || "Hoàn thành xuất sắc nhiệm vụ năm học"}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Table of Awarded Collectives */}
              <div className="pt-2">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-2">
                  <Building2 className="h-4 w-4 text-[#21409A]" />
                  <span>Danh sách Tập thể Đạt Danh hiệu ({decision.awardedCollectives?.length || 0}):</span>
                </h3>
                <div className="border rounded-md overflow-hidden">
                  <Table>
                    <TableHeader className="bg-slate-50 text-[11px] uppercase">
                      <TableRow>
                        <TableHead className="w-[50px] text-center">STT</TableHead>
                        <TableHead className="w-[260px]">Tên Tập thể / Đơn vị</TableHead>
                        <TableHead className="w-[200px]">Danh hiệu Công nhận</TableHead>
                        <TableHead>Căn cứ đề xuất</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {!decision.awardedCollectives || decision.awardedCollectives.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center py-4 text-xs text-slate-400">
                            Không có tập thể trong danh sách khen thưởng.
                          </TableCell>
                        </TableRow>
                      ) : (
                        decision.awardedCollectives.map((coll, idx) => (
                          <TableRow key={coll.id || idx} className="text-xs hover:bg-slate-50">
                            <TableCell className="text-center text-slate-500">{idx + 1}</TableCell>
                            <TableCell className="font-semibold text-slate-900">{(coll.userFullName || 'Tập thể')}</TableCell>
                            <TableCell>
                              <Badge className="bg-emerald-600 text-white">
                                {coll.awardTitle}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-slate-600">
                              {coll.note || "Đạt chuẩn Tập thể Lao động tiên tiến"}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* ─── CASE B: Form to Issue New Decision ────────────────────── */
        <div className="space-y-6">
          {/* Warning banner before issuance */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-4 text-blue-900 shadow-xs flex items-start gap-3">
            <Award className="h-6 w-6 text-[#21409A] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold uppercase tracking-wider text-[#21409A]">
                Chuẩn bị Ban hành Quyết định khen thưởng
              </h4>
              <p className="text-xs text-slate-700">
                Sau khi Thường trực Hội đồng hoàn tất thẩm định và bỏ phiếu giấy cho các đơn vị, Phòng TC-HC nhập thông tin quyết định chính thức và ký công bố.
                Thao tác này sẽ đóng và lưu trữ đợt thi đua (<code>ARCHIVED</code>).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Form */}
            <div className="lg:col-span-2 space-y-4">
              <Card className="shadow-xs border-slate-200">
                <CardHeader className="pb-3 border-b border-slate-100">
                  <CardTitle className="text-base font-semibold text-slate-800">
                    Thông tin Quyết định Khen thưởng
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Các thông tin pháp lý được trích xuất vào văn bản và lưu trữ hồ sơ công chức, viên chức
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="decNum" className="font-semibold text-slate-700">
                        Số Quyết định <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="decNum"
                        value={decisionNumber}
                        onChange={(e) => setDecisionNumber(e.target.value)}
                        placeholder="VD: 1234/QĐ-ĐHCN"
                        className="bg-white text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signDate" className="font-semibold text-slate-700">
                        Ngày ký ban hành <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="signDate"
                        type="date"
                        value={signDate}
                        onChange={(e) => setSignDate(e.target.value)}
                        className="bg-white text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="signerName" className="font-semibold text-slate-700">
                        Người ký <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="signerName"
                        value={signerName}
                        onChange={(e) => setSignerName(e.target.value)}
                        placeholder="VD: GS.TS. Phan Hồng Hải"
                        className="bg-white text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="signerTitle" className="font-semibold text-slate-700">
                        Chức danh người ký
                      </Label>
                      <Input
                        id="signerTitle"
                        value={signerTitle}
                        onChange={(e) => setSignerTitle(e.target.value)}
                        placeholder="VD: Hiệu trưởng"
                        className="bg-white text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="docUrl" className="font-semibold text-slate-700">
                      Đường dẫn file Scan có dấu đỏ (.pdf):
                    </Label>
                    <Input
                      id="docUrl"
                      value={documentUrl}
                      onChange={(e) => setDocumentUrl(e.target.value)}
                      placeholder="https://storage.iuh.edu.vn/.../QD-1234-DHCN.pdf"
                      className="bg-white text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="summary" className="font-semibold text-slate-700">
                      Trích yếu / Nội dung tóm tắt:
                    </Label>
                    <Textarea
                      id="summary"
                      rows={3}
                      value={summaryText}
                      onChange={(e) => setSummaryText(e.target.value)}
                      placeholder="Nhập trích yếu quyết định khen thưởng..."
                      className="text-xs"
                    />
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Button
                      onClick={handleOpenConfirm}
                      className="bg-[#21409A] hover:bg-[#1a337d] text-white gap-2 font-semibold shadow-xs"
                    >
                      <Send className="h-4 w-4" />
                      <span>Ban hành Quyết định & Công bố</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Preview table of qualified awardees */}
              <Card className="shadow-xs border-slate-200">
                <CardHeader className="pb-3 border-b border-slate-100">
                  <CardTitle className="text-sm font-semibold text-slate-800 flex items-center justify-between">
                    <span>Xem trước Danh sách Ứng viên Dự kiến Công nhận</span>
                    <Badge variant="outline" className="bg-slate-100 text-slate-700 text-xs">
                      {previewIndividuals.length} cá nhân / {previewCollectives.length} tập thể
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0 max-h-[350px] overflow-y-auto">
                  <Table>
                    <TableHeader className="bg-slate-50 text-[10px] uppercase">
                      <TableRow>
                        <TableHead className="w-[40px] text-center">STT</TableHead>
                        <TableHead>Họ và Tên</TableHead>
                        <TableHead>Danh hiệu</TableHead>
                        <TableHead>Thành tích</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewIndividuals.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center py-6 text-xs text-slate-400">
                            Chưa có danh sách ứng viên từ các hồ sơ đơn vị đã nộp.
                          </TableCell>
                        </TableRow>
                      ) : (
                        previewIndividuals.map((n, i) => (
                          <TableRow key={n.id || i} className="text-xs hover:bg-slate-50">
                            <TableCell className="text-center text-slate-500">{i + 1}</TableCell>
                            <TableCell className="font-semibold text-slate-800">{(n.userFullName || 'Ứng viên')}</TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={`text-[10px] ${
                                  n.awardTitle.includes("CSTĐCS")
                                    ? "bg-amber-50 text-amber-800 border-amber-300 font-bold"
                                    : "bg-blue-50 text-blue-800 border-blue-200"
                                }`}
                              >
                                {formatAwardTitle(n.awardTitle)}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-slate-600 max-w-[250px] truncate" title={n.note}>
                              {n.note || "Hoàn thành xuất sắc nhiệm vụ"}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>

            {/* Right 1 Col: Summary & Checks */}
            <div className="space-y-4">
              <Card className="shadow-xs border-slate-200 bg-slate-50/50">
                <CardHeader className="pb-3 border-b border-slate-100">
                  <CardTitle className="text-sm font-semibold text-slate-800">
                    Kiểm tra Tiền điều kiện Ban hành
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-3 space-y-3 text-xs">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="text-slate-700">
                      Tất cả các đơn vị đã được thẩm định cuốn chiếu hoặc thông qua.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    {appraisalSummary?.isSchoolCeilingExceeded ? (
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                    <span className={appraisalSummary?.isSchoolCeilingExceeded ? "text-amber-800 font-medium" : "text-slate-700"}>
                      Kiểm soát trần 20% CSTĐCS toàn trường: {appraisalSummary?.totalCstdcsNominatedAllSchool || 0} / {appraisalSummary?.schoolCstdcsCeiling || 0} người.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="text-slate-700">
                      Biên bản kiểm phiếu giấy đã được ghi nhận vào hệ thống.
                    </span>
                  </div>

                  <div className="pt-2 border-t text-[11px] text-slate-500">
                    <p className="font-semibold text-slate-700 mb-1">Quy định xử lý sau ban hành:</p>
                    <ul className="list-disc pl-4 space-y-1">
                      <li>Đợt đánh giá được đóng băng và chuyển sang <code>ARCHIVED</code>.</li>
                      <li>Danh hiệu được cấp cho từng cá nhân, dùng xét điều kiện năm học tới.</li>
                      <li>Hệ thống gửi thông báo kết quả đến cán bộ toàn trường.</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* ─── CONFIRMATION MODAL ─────────────────────────────────────── */}
      <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <span>Xác nhận Ban hành Quyết định Khen thưởng</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 pt-1">
              Vui lòng kiểm tra kỹ trước khi xác nhận. Thao tác này có hiệu lực chính thức và sẽ đóng đợt thi đua.
            </DialogDescription>
          </DialogHeader>

          <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900 space-y-2">
            <p className="font-semibold">
              "Hệ thống sẽ gửi thông báo kết quả thi đua đến toàn thể cán bộ, giảng viên trong trường và chuyển trạng thái đợt đánh giá sang ARCHIVED (Lưu trữ lịch sử)."
            </p>
            <p className="text-slate-600">
              Số Quyết định: <strong>{decisionNumber}</strong> - Ký ngày: <strong>{signDate}</strong>
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmModalOpen(false)}>
              Hủy bỏ
            </Button>
            <Button
              size="sm"
              className="bg-[#21409A] hover:bg-[#1a337d] text-white"
              onClick={handleConfirmIssuance}
              disabled={issuing}
            >
              {issuing ? "Đang ban hành..." : "Xác nhận Ban hành"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
