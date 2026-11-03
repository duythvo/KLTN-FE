import { useState, useEffect } from "react";
import { Plus, Calendar, Clock, AlertCircle, Lock, Unlock } from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, PeriodStatus } from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function EvaluationPeriodsPage() {
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
      const message = err instanceof Error ? err.message : "Không thể tải danh sách đợt đánh giá";
      toast.error(message);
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
      const message = err instanceof Error ? err.message : "Tạo đợt đánh giá thất bại";
      toast.error(message);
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
      const message = err instanceof Error ? err.message : "Không thể cập nhật trạng thái";
      toast.error(message);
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
            Thiết lập đợt đánh giá, các mốc hạn chót nộp hồ sơ cá nhân (Mẫu 02) và cấp đơn vị (Mẫu 07) theo CV 882.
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
                    <th className="py-3 px-4">Hạn nộp Cá nhân (Mẫu 02)</th>
                    <th className="py-3 px-4">Hạn nộp Đơn vị (Mẫu 07)</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {periods.map((p) => (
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
                              <Lock className="h-3.5 w-3.5 mr-1" /> Đóng đợt
                            </>
                          ) : (
                            <>
                              <Unlock className="h-3.5 w-3.5 mr-1" /> Mở lại
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  ))}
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
    </div>
  );
}
