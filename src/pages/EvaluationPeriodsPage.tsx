import { useState, useEffect, useMemo } from "react";
import { Plus, Calendar, Clock, RefreshCw } from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, PeriodStatus } from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/common/PageHeader";
import {
  DataTableCard,
  DataTable,
  TableActions,
  TableToggleButton,
  type ColumnDef,
} from "@/components/common";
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

  const columns: ColumnDef<PeriodResponseDto>[] = useMemo(
    () => [
      {
        header: "Năm học",
        className: "w-32 font-semibold text-[#21409A]",
        cell: (p) => p.academicYear,
      },
      {
        header: "Tên đợt đánh giá",
        className: "min-w-[280px]",
        cell: (p) => (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium text-slate-900 text-xs sm:text-sm">
              {p.name}
            </span>
            <span className="text-xs text-slate-400">
              Thời gian: {new Date(p.startDate).toLocaleDateString("vi-VN")} –{" "}
              {new Date(p.endDate).toLocaleDateString("vi-VN")}
            </span>
          </div>
        ),
      },
      {
        header: "Hạn nộp Cá nhân (Mẫu 01/02)",
        className: "w-52 text-xs text-slate-700",
        cell: (p) => (
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{new Date(p.personalDeadline).toLocaleString("vi-VN")}</span>
          </div>
        ),
      },
      {
        header: "Hạn nộp Đơn vị (Mẫu 06/07)",
        className: "w-52 text-xs text-slate-700",
        cell: (p) => (
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-red-600 shrink-0" />
            <span>{new Date(p.unitDeadline).toLocaleString("vi-VN")}</span>
          </div>
        ),
      },
      {
        header: "Trạng thái",
        className: "w-36 text-left",
        cell: (p) => renderBadge(p.status),
      },
      {
        header: "Thao tác",
        className: "w-24 text-right pr-4",
        cell: (p) => (
          <TableActions>
            <TableToggleButton
              isOpen={p.status === "OPEN"}
              title={p.status === "OPEN" ? "Đóng đợt đánh giá" : "Mở lại đợt đánh giá"}
              onClick={() => handleToggleStatus(p)}
            />
          </TableActions>
        ),
      },
    ],
    []
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        breadcrumbs={[
          { label: "Quản trị Hệ thống" },
          { label: "Quản lý Đợt đánh giá" },
        ]}
        title="Quản lý Đợt đánh giá"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={loadPeriods}
              disabled={loading}
              className="h-8 text-xs text-slate-600 hover:text-[#21409A] gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[#21409A]" : ""}`} />
              Làm mới
            </Button>
            <Button
              onClick={() => setDialogOpen(true)}
              className="bg-[#21409A] hover:bg-[#1b347d] text-white flex items-center gap-1.5 shadow-2xs h-8 text-xs"
            >
              <Plus className="h-4 w-4" />
              Tạo đợt đánh giá
            </Button>
          </div>
        }
      />

      {/* ── DataTable Card ── */}
      <DataTableCard
        title="Danh sách đợt đánh giá"
        icon={Calendar}
        totalCount={periods.length}
      >
        <DataTable
          columns={columns}
          data={periods}
          keyExtractor={(p) => p.id}
          isLoading={loading}
          emptyMessage="Chưa có đợt đánh giá nào được tạo"
          emptyDescription="Bấm nút 'Tạo đợt đánh giá' ở phía trên để thiết lập đợt mới."
          emptyIcon={Calendar}
        />
      </DataTableCard>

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
