import { useState, useEffect } from "react";
import { Plus, Calendar, Clock, AlertCircle, Lock, Unlock, FastForward, PlayCircle, Settings2, Sparkles, CheckCircle2 } from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, PeriodStatus } from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";

export default function EvaluationPeriodsPage() {
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Stage Control State
  const [stageDialogOpen, setStageDialogOpen] = useState(false);
  const [selectedPeriodForStage, setSelectedPeriodForStage] = useState<PeriodResponseDto | null>(null);
  const [executingStageAction, setExecutingStageAction] = useState(false);
  const [editDeadlinesMode, setEditDeadlinesMode] = useState(false);
  const [editDeadlinesData, setEditDeadlinesData] = useState({
    personalDeadline: "",
    unitDeadline: "",
    endDate: "",
  });

  const getStageInfo = (p: PeriodResponseDto) => {
    if (p.status === "CLOSED") {
      return { label: "GĐ 5: Hoàn tất & Đã đóng", color: "bg-slate-100 text-slate-700 border-slate-300" };
    }
    const stage = p.activeStage || "STAGE_1_INDIVIDUAL";
    switch (stage) {
      case "STAGE_1_INDIVIDUAL":
        return { label: "GĐ 1: Cá nhân kê khai", color: "bg-blue-100 text-blue-800 border-blue-300" };
      case "STAGE_2_PARTY_REVIEW":
        return { label: "GĐ 2: Chi bộ nhận xét", color: "bg-purple-100 text-purple-800 border-purple-300" };
      case "STAGE_3_UNIT_MEETING":
        return { label: "GĐ 3: Đơn vị bình xét", color: "bg-amber-100 text-amber-800 border-amber-300" };
      case "STAGE_4_COUNCIL_APPRAISAL":
        return { label: "GĐ 4: Hội đồng trường", color: "bg-indigo-100 text-indigo-800 border-indigo-300" };
      case "STAGE_5_DECISION_ARCHIVE":
        return { label: "GĐ 5: Hoàn tất", color: "bg-emerald-100 text-emerald-800 border-emerald-300" };
      default:
        return { label: stage, color: "bg-slate-100 text-slate-800 border-slate-200" };
    }
  };

  const handleOpenStageDialog = (p: PeriodResponseDto) => {
    setSelectedPeriodForStage(p);
    const toInputFormat = (dStr?: string) => {
      if (!dStr) return "";
      const d = new Date(dStr);
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
    setEditDeadlinesData({
      personalDeadline: toInputFormat(p.personalDeadline),
      unitDeadline: toInputFormat(p.unitDeadline),
      endDate: toInputFormat(p.endDate),
    });
    setEditDeadlinesMode(false);
    setStageDialogOpen(true);
  };

  const handleExecuteStageAction = async (stage: string, action = "END_STAGE", note = "") => {
    if (!selectedPeriodForStage) return;
    setExecutingStageAction(true);
    try {
      await evaluationApi.endStageEarly(selectedPeriodForStage.id, {
        stage,
        action: action as any,
        note,
      });
      toast.success("Đã cập nhật giai đoạn đợt đánh giá thành công!");
      setStageDialogOpen(false);
      loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể cập nhật giai đoạn"));
    } finally {
      setExecutingStageAction(false);
    }
  };

  const handleSaveDeadlines = async () => {
    if (!selectedPeriodForStage) return;
    setExecutingStageAction(true);
    try {
      await evaluationApi.updatePeriod(selectedPeriodForStage.id, {
        personalDeadline: editDeadlinesData.personalDeadline ? new Date(editDeadlinesData.personalDeadline).toISOString() : undefined,
        unitDeadline: editDeadlinesData.unitDeadline ? new Date(editDeadlinesData.unitDeadline).toISOString() : undefined,
        endDate: editDeadlinesData.endDate ? new Date(editDeadlinesData.endDate).toISOString() : undefined,
      });
      toast.success("Đã cập nhật các mốc thời gian thành công!");
      setStageDialogOpen(false);
      loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể lưu mốc thời gian"));
    } finally {
      setExecutingStageAction(false);
    }
  };

  // Form State
  const [formData, setFormData] = useState({
    academicYear: "2026-2027",
    name: "Đánh giá, phân loại viên chức và xét thi đua năm học 2026-2027",
    startDate: "2027-06-01",
    personalDeadline: "2027-07-10T17:00",
    unitDeadline: "2027-07-20T16:00",
    endDate: "2027-07-31T23:59",
  });

  const loadPeriods = async () => {
    setLoading(true);
    try {
      const data = await evaluationApi.getPeriods();
      setPeriods(data);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách đợt đánh giá"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPeriods();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.academicYear || !formData.name) {
      toast.error("Vui lòng điền đầy đủ năm học và tên đợt đánh giá");
      return;
    }

    if (new Date(formData.endDate) <= new Date(formData.startDate)) {
      toast.error("Ngày kết thúc phải sau ngày bắt đầu");
      return;
    }

    setSubmitting(true);
    try {
      await evaluationApi.createPeriod({
        academicYear: formData.academicYear,
        name: formData.name,
        startDate: new Date(formData.startDate).toISOString(),
        personalDeadline: new Date(formData.personalDeadline).toISOString(),
        unitDeadline: new Date(formData.unitDeadline).toISOString(),
        endDate: new Date(formData.endDate).toISOString(),
      });
      toast.success("Tạo đợt đánh giá mới thành công!");
      setDialogOpen(false);
      loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Tạo đợt đánh giá thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (period: PeriodResponseDto) => {
    const nextStatus: PeriodStatus = period.status === "OPEN" ? "CLOSED" : "OPEN";
    const confirmMsg =
      nextStatus === "CLOSED"
        ? `Bạn có chắc muốn ĐÓNG đợt đánh giá năm học ${period.academicYear}? Cán bộ sẽ không thể nộp hồ sơ mới.`
        : `Bạn có muốn MỞ LẠI đợt đánh giá năm học ${period.academicYear}?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await evaluationApi.updatePeriodStatus(period.id, nextStatus);
      toast.success(`Đã cập nhật trạng thái đợt đánh giá sang ${nextStatus}`);
      loadPeriods();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể cập nhật trạng thái"));
    }
  };

  const renderBadge = (status: PeriodStatus) => {
    switch (status) {
      case "OPEN":
        return <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium">Đang mở (OPEN)</Badge>;
      case "CLOSED":
        return <Badge variant="secondary" className="bg-slate-200 text-slate-700 font-medium">Đã đóng (CLOSED)</Badge>;
      case "ARCHIVED":
        return <Badge variant="outline" className="border-purple-300 text-purple-700 font-medium">Lưu trữ (ARCHIVED)</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Calendar className="h-6 w-6 text-[#21409A]" />
            Quản lý Đợt Đánh giá Thi đua
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Thiết lập đợt đánh giá, các mốc hạn chót nộp hồ sơ cá nhân (Mẫu 01/02) và cấp đơn vị (Mẫu 06/07) theo biểu mẫu IUH.
          </p>
        </div>
        <Button
          onClick={() => setDialogOpen(true)}
          className="bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Tạo đợt đánh giá
        </Button>
      </div>

      {/* List Card */}
      <Card className="border border-slate-200 shadow-xs">
        <CardHeader className="bg-slate-50/60 border-b border-slate-100">
          <CardTitle className="text-base text-slate-800 font-semibold">Danh sách đợt đánh giá</CardTitle>
          <CardDescription>Các đợt xét thi đua khen thưởng toàn trường</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-12 text-center text-slate-500">Đang tải danh sách...</div>
          ) : periods.length === 0 ? (
            <div className="py-12 text-center">
              <AlertCircle className="h-8 w-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-600 font-medium">Chưa có đợt đánh giá nào được tạo</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 text-[#21409A] border-[#21409A]/30"
                onClick={() => setDialogOpen(true)}
              >
                Tạo đợt đầu tiên ngay
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-100/70 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Năm học</th>
                    <th className="py-3 px-4">Tên đợt đánh giá</th>
                    <th className="py-3 px-4">Giai đoạn hiện tại</th>
                    <th className="py-3 px-4">Hạn nộp Cá nhân (Mẫu 01/02)</th>
                    <th className="py-3 px-4">Hạn nộp Đơn vị (Mẫu 06/07)</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {periods.map((p) => {
                    const stageInfo = getStageInfo(p);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-semibold text-[#21409A]">{p.academicYear}</td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-500">
                            Thời gian: {new Date(p.startDate).toLocaleDateString("vi-VN")} -{" "}
                            {new Date(p.endDate).toLocaleDateString("vi-VN")}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="outline" className={`${stageInfo.color} font-medium`}>
                            {stageInfo.label}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                            <span>{new Date(p.personalDeadline).toLocaleString("vi-VN")}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <Clock className="h-4 w-4 text-red-600 shrink-0" />
                            <span>{new Date(p.unitDeadline).toLocaleString("vi-VN")}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">{renderBadge(p.status)}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenStageDialog(p)}
                              className="text-blue-700 border-blue-300 hover:bg-blue-50 font-medium"
                              title="Điều phối giai đoạn / Kết thúc sớm / Sửa hạn chót"
                            >
                              <FastForward className="h-3.5 w-3.5 mr-1 text-[#21409A]" />
                              Giai đoạn & Mốc
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleToggleStatus(p)}
                              className={
                                p.status === "OPEN"
                                  ? "text-slate-600 hover:text-red-700 hover:border-red-300"
                                  : "text-emerald-700 hover:text-emerald-800 hover:border-emerald-300"
                              }
                            >
                              {p.status === "OPEN" ? (
                                <>
                                  <Lock className="h-3.5 w-3.5 mr-1" /> Đóng
                                </>
                              ) : (
                                <>
                                  <Unlock className="h-3.5 w-3.5 mr-1" /> Mở
                                </>
                              )}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Dialog Tạo đợt mới */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <form onSubmit={handleCreate}>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-slate-900">Tạo Đợt Đánh giá Thi đua mới</DialogTitle>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="academicYear" className="text-right text-sm">
                  Năm học <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="academicYear"
                  value={formData.academicYear}
                  onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                  placeholder="2026-2027"
                  className="col-span-3"
                  required
                />
              </div>

              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="name" className="text-right text-sm">
                  Tên đợt <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="col-span-3"
                  required
                />
              </div>

              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="startDate" className="text-right text-sm">
                  Ngày bắt đầu
                </Label>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="col-span-3"
                  required
                />
              </div>

              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="personalDeadline" className="text-right text-sm">
                  Hạn nộp Cá nhân
                </Label>
                <Input
                  id="personalDeadline"
                  type="datetime-local"
                  value={formData.personalDeadline}
                  onChange={(e) => setFormData({ ...formData, personalDeadline: e.target.value })}
                  className="col-span-3"
                  required
                />
              </div>

              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="unitDeadline" className="text-right text-sm">
                  Hạn nộp Đơn vị
                </Label>
                <Input
                  id="unitDeadline"
                  type="datetime-local"
                  value={formData.unitDeadline}
                  onChange={(e) => setFormData({ ...formData, unitDeadline: e.target.value })}
                  className="col-span-3"
                  required
                />
              </div>

              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="endDate" className="text-right text-sm">
                  Ngày kết thúc
                </Label>
                <Input
                  id="endDate"
                  type="datetime-local"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className="col-span-3"
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Hủy bỏ
              </Button>
              <Button type="submit" disabled={submitting} className="bg-[#21409A] hover:bg-[#1a347d] text-white">
                {submitting ? "Đang lưu..." : "Lưu & Kích hoạt"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Dialog Quản lý & Điều phối Giai đoạn (Kết thúc sớm / Fast-forward / Mở lại phục vụ test) */}
      <Dialog open={stageDialogOpen} onOpenChange={setStageDialogOpen}>
        <DialogContent className="sm:max-w-[620px]">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <FastForward className="h-5 w-5 text-[#21409A]" />
              Điều Phối & Kết Thúc Giai Đoạn Sớm
            </DialogTitle>
          </DialogHeader>

          {selectedPeriodForStage && (
            <div className="space-y-4 py-2">
              {/* Thẻ tóm tắt trạng thái đợt */}
              <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-lg text-sm space-y-1.5">
                <div className="font-semibold text-blue-950 flex items-center justify-between">
                  <span>{selectedPeriodForStage.name}</span>
                  <Badge variant="outline" className={`${getStageInfo(selectedPeriodForStage).color} font-bold`}>
                    {getStageInfo(selectedPeriodForStage).label}
                  </Badge>
                </div>
                <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1 pt-1">
                  <span>
                    <strong>Hạn Cá nhân:</strong>{" "}
                    {new Date(selectedPeriodForStage.personalDeadline).toLocaleString("vi-VN")}
                  </span>
                  <span>
                    <strong>Hạn Đơn vị:</strong>{" "}
                    {new Date(selectedPeriodForStage.unitDeadline).toLocaleString("vi-VN")}
                  </span>
                  <span>
                    <strong>Hạn Chung:</strong>{" "}
                    {new Date(selectedPeriodForStage.endDate).toLocaleString("vi-VN")}
                  </span>
                </div>
              </div>

              {/* Nút chuyển đổi chế độ Thao tác nhanh / Chỉnh sửa mốc thủ công */}
              <div className="flex items-center justify-between border-b pb-2">
                <span className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                  {editDeadlinesMode ? "Chỉnh sửa mốc thời gian thủ công" : "Thao tác kết thúc giai đoạn nhanh"}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditDeadlinesMode(!editDeadlinesMode)}
                  className="text-xs text-[#21409A] hover:bg-blue-50 h-7"
                >
                  <Settings2 className="h-3.5 w-3.5 mr-1" />
                  {editDeadlinesMode ? "Quay lại nút hành động nhanh" : "Sửa chi tiết ngày giờ..."}
                </Button>
              </div>

              {!editDeadlinesMode ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Chọn hành động để chốt hạn ngay lập tức và chuyển sang giai đoạn tiếp theo (hoặc mở lại phục vụ kiểm thử):
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* Kết thúc Giai đoạn 1 */}
                    <div className="p-3 border rounded-lg hover:border-blue-400 bg-white transition-all space-y-1.5">
                      <div className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                        Giai đoạn 1: Cá nhân tự khai
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Chốt hạn nộp cá nhân (Mẫu 01/02) ngay bây giờ, chuyển sang Giai đoạn Chi bộ & Đơn vị.
                      </p>
                      <Button
                        size="sm"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_1_INDIVIDUAL", "END_STAGE", "Kết thúc sớm GĐ 1")}
                        className="w-full bg-[#21409A] hover:bg-[#1a347d] text-white text-xs h-7"
                      >
                        ⚡ Kết thúc GĐ 1 sớm
                      </Button>
                    </div>

                    {/* Kết thúc Giai đoạn 2 */}
                    <div className="p-3 border rounded-lg hover:border-purple-400 bg-white transition-all space-y-1.5">
                      <div className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                        Giai đoạn 2: Chi bộ nhận xét
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Chi bộ đã hoàn tất nhận xét đảng viên, chuyển sang Giai đoạn Đơn vị họp & bỏ phiếu.
                      </p>
                      <Button
                        size="sm"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_2_PARTY_REVIEW", "END_STAGE", "Kết thúc sớm GĐ 2")}
                        className="w-full bg-purple-700 hover:bg-purple-800 text-white text-xs h-7"
                      >
                        ⚡ Hoàn tất GĐ 2
                      </Button>
                    </div>

                    {/* Kết thúc Giai đoạn 3 */}
                    <div className="p-3 border rounded-lg hover:border-amber-400 bg-white transition-all space-y-1.5">
                      <div className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                        Giai đoạn 3: Đơn vị họp & Tờ trình
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Chốt nộp hồ sơ cấp đơn vị (Mẫu 04/05/06/07/08), chuyển lên Hội đồng Trường thẩm định.
                      </p>
                      <Button
                        size="sm"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_3_UNIT_MEETING", "END_STAGE", "Kết thúc sớm GĐ 3")}
                        className="w-full bg-amber-600 hover:bg-amber-700 text-white text-xs h-7"
                      >
                        ⚡ Kết thúc GĐ 3 sớm
                      </Button>
                    </div>

                    {/* Kết thúc Đợt đánh giá */}
                    <div className="p-3 border rounded-lg hover:border-slate-400 bg-white transition-all space-y-1.5">
                      <div className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Giai đoạn 4: Hội đồng trường
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Hội đồng đã thẩm định xong & ra quyết định khen thưởng, chính thức đóng đợt đánh giá.
                      </p>
                      <Button
                        size="sm"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_4_COUNCIL_APPRAISAL", "END_STAGE", "Kết thúc sớm đợt")}
                        className="w-full bg-slate-800 hover:bg-slate-900 text-white text-xs h-7"
                      >
                        ⚡ Hoàn tất & Đóng đợt
                      </Button>
                    </div>
                  </div>

                  {/* Nhóm nút phục vụ kiểm thử (Test Helpers) */}
                  <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-lg space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <PlayCircle className="h-4 w-4 text-amber-600" />
                      Tiện ích hỗ trợ Kiểm thử (Testing Helpers)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_1_INDIVIDUAL", "REOPEN_STAGE", "Mở lại GĐ 1 phục vụ test")}
                        className="text-xs bg-white text-blue-700 border-blue-300 hover:bg-blue-50 h-7"
                      >
                        🔄 Mở lại GĐ 1 (Gia hạn 7 ngày nộp cá nhân)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={executingStageAction}
                        onClick={() => handleExecuteStageAction("STAGE_3_UNIT_MEETING", "REOPEN_STAGE", "Mở lại GĐ 3 phục vụ test")}
                        className="text-xs bg-white text-amber-700 border-amber-300 hover:bg-amber-50 h-7"
                      >
                        🔄 Mở lại GĐ 3 (Gia hạn 7 ngày nộp đơn vị)
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="editPersonalDl" className="text-xs font-semibold">
                      Hạn nộp Cá nhân (Mẫu 01/02)
                    </Label>
                    <Input
                      id="editPersonalDl"
                      type="datetime-local"
                      value={editDeadlinesData.personalDeadline}
                      onChange={(e) =>
                        setEditDeadlinesData({ ...editDeadlinesData, personalDeadline: e.target.value })
                      }
                      className="text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="editUnitDl" className="text-xs font-semibold">
                      Hạn nộp Đơn vị (Mẫu 04/05/06/07/08 & Tờ trình)
                    </Label>
                    <Input
                      id="editUnitDl"
                      type="datetime-local"
                      value={editDeadlinesData.unitDeadline}
                      onChange={(e) =>
                        setEditDeadlinesData({ ...editDeadlinesData, unitDeadline: e.target.value })
                      }
                      className="text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="editEndDl" className="text-xs font-semibold">
                      Ngày kết thúc đợt (Hội đồng trường)
                    </Label>
                    <Input
                      id="editEndDl"
                      type="datetime-local"
                      value={editDeadlinesData.endDate}
                      onChange={(e) =>
                        setEditDeadlinesData({ ...editDeadlinesData, endDate: e.target.value })
                      }
                      className="text-xs"
                    />
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setEditDeadlinesMode(false)}
                      disabled={executingStageAction}
                    >
                      Quay lại
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSaveDeadlines}
                      disabled={executingStageAction}
                      className="bg-[#21409A] hover:bg-[#1a347d] text-white"
                    >
                      {executingStageAction ? "Đang lưu..." : "Lưu mốc thời gian"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStageDialogOpen(false)}
              disabled={executingStageAction}
            >
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
