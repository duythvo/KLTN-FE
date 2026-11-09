import { useEffect, useState, useMemo } from "react";
import {
  Calendar,
  Plus,
  Lock,
  Unlock,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DataTable,
  DataTableToolbar,
  type DataTableColumn,
} from "@/components/common/DataTable";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, PeriodStatus } from "@/services/evaluation.types";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";

export default function EvaluationPeriodsPage() {
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Pagination & filter state
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Form State
  const [formData, setFormData] = useState({
    academicYear: "2024-2025",
    name: "Đợt Đánh giá & Phân loại Viên chức 2024-2025",
    startDate: "",
    personalDeadline: "",
    unitDeadline: "",
    endDate: "",
  });

  const loadPeriods = async () => {
    setLoading(true);
    try {
      const data = await evaluationApi.getPeriods();
      setPeriods(data || []);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách đợt"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPeriods();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !formData.academicYear ||
      !formData.name ||
      !formData.startDate ||
      !formData.personalDeadline ||
      !formData.unitDeadline ||
      !formData.endDate
    ) {
      toast.error("Vui lòng điền đầy đủ các mốc thời gian bắt buộc");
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
      toast.success("Tạo đợt đánh giá thành công");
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
        ? `Xác nhận đóng đợt đánh giá năm học ${period.academicYear}? Cán bộ sẽ không thể nộp hồ sơ mới.`
        : `Xác nhận mở lại đợt đánh giá năm học ${period.academicYear}?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await evaluationApi.updatePeriodStatus(period.id, nextStatus);
      toast.success(
        nextStatus === "OPEN"
          ? "Mở đợt đánh giá thành công"
          : "Đóng đợt đánh giá thành công"
      );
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

  // Filtered periods
  const filteredPeriods = useMemo(() => {
    return periods.filter((p) => {
      const matchKeyword =
        !keyword.trim() ||
        p.name.toLowerCase().includes(keyword.toLowerCase()) ||
        p.academicYear.toLowerCase().includes(keyword.toLowerCase());

      const matchStatus = statusFilter === "ALL" || p.status === statusFilter;
      return matchKeyword && matchStatus;
    });
  }, [periods, keyword, statusFilter]);

  const pagedPeriods = useMemo(() => {
    const start = page * pageSize;
    return filteredPeriods.slice(start, start + pageSize);
  }, [filteredPeriods, page, pageSize]);

  const columns: DataTableColumn<PeriodResponseDto>[] = [
    {
      id: "academicYear",
      header: "Năm học",
      width: "120px",
      cell: (p) => (
        <span className="font-semibold text-[#21409A] whitespace-nowrap">
          {p.academicYear}
        </span>
      ),
    },
    {
      id: "name",
      header: "Tên đợt đánh giá",
      cell: (p) => (
        <div className="space-y-0.5">
          <div className="font-medium text-slate-900">{p.name}</div>
          <div className="text-xs text-slate-500">
            Thời gian: {new Date(p.startDate).toLocaleDateString("vi-VN")} -{" "}
            {new Date(p.endDate).toLocaleDateString("vi-VN")}
          </div>
        </div>
      ),
    },
    {
      id: "personalDeadline",
      header: "Hạn nộp Cá nhân",
      width: "180px",
      cell: (p) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
          <span>{new Date(p.personalDeadline).toLocaleString("vi-VN")}</span>
        </div>
      ),
    },
    {
      id: "unitDeadline",
      header: "Hạn nộp Đơn vị",
      width: "180px",
      cell: (p) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 text-red-600 shrink-0" />
          <span>{new Date(p.unitDeadline).toLocaleString("vi-VN")}</span>
        </div>
      ),
    },
    {
      id: "status",
      header: "Trạng thái",
      align: "center",
      width: "140px",
      cell: (p) => renderBadge(p.status),
    },
    {
      id: "actions",
      header: "Thao tác",
      align: "right",
      width: "120px",
      cell: (p) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => handleToggleStatus(p)}
          className={
            p.status === "OPEN"
              ? "text-slate-600 hover:text-red-700 hover:border-red-300 text-xs h-8"
              : "text-emerald-700 hover:text-emerald-800 hover:border-emerald-300 text-xs h-8"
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
      ),
    },
  ];

  const isFiltered = Boolean(keyword.trim()) || statusFilter !== "ALL";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Calendar className="h-6 w-6 text-[#21409A]" />
            Quản lý Đợt Đánh giá Thi đua
          </h1>
        </div>
        <Button
          onClick={() => setDialogOpen(true)}
          className="bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center gap-1.5 shadow-xs"
        >
          <Plus className="h-4 w-4" />
          Tạo đợt đánh giá
        </Button>
      </div>

      {/* Unified DataTable */}
      <DataTable
        columns={columns}
        data={pagedPeriods}
        keyExtractor={(item) => item.id}
        isLoading={loading}
        loadingText="Đang tải danh sách đợt đánh giá..."
        emptyIcon={Calendar}
        emptyTitle="Chưa có đợt đánh giá nào"
        emptyDescription="Bấm nút 'Tạo đợt đánh giá' để thiết lập đợt mới."
        emptyAction={
          <Button
            variant="outline"
            size="sm"
            className="text-[#21409A] border-[#21409A]/30"
            onClick={() => setDialogOpen(true)}
          >
            Tạo đợt đánh giá ngay
          </Button>
        }
        toolbar={
          <DataTableToolbar
            searchPlaceholder="Tìm theo tên đợt hoặc năm học..."
            searchValue={keyword}
            onSearchChange={(val) => {
              setKeyword(val);
              setPage(0);
            }}
            filters={
              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  setStatusFilter(val);
                  setPage(0);
                }}
              >
                <SelectTrigger className="h-9 w-[150px] text-xs bg-slate-50/50">
                  <SelectValue placeholder="Trạng thái" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                  <SelectItem value="OPEN">Đang mở (OPEN)</SelectItem>
                  <SelectItem value="CLOSED">Đã đóng (CLOSED)</SelectItem>
                  <SelectItem value="ARCHIVED">Lưu trữ (ARCHIVED)</SelectItem>
                </SelectContent>
              </Select>
            }
            isFiltered={isFiltered}
            onResetFilters={() => {
              setKeyword("");
              setStatusFilter("ALL");
              setPage(0);
            }}
            onRefresh={loadPeriods}
            isRefreshing={loading}
          />
        }
        pagination={{
          page,
          pageSize,
          totalElements: filteredPeriods.length,
          totalPages: Math.ceil(filteredPeriods.length / pageSize),
          onPageChange: setPage,
          onPageSizeChange: (newPageSize) => {
            setPageSize(newPageSize);
            setPage(0);
          },
        }}
      />

      {/* Modal Dialog Tạo đợt mới */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <form onSubmit={handleCreate}>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-slate-900">
                Thiết lập Đợt Đánh giá Thi đua Mới
              </DialogTitle>
            </DialogHeader>

            <div className="grid gap-4 py-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="academicYear">Năm học</Label>
                  <Input
                    id="academicYear"
                    placeholder="2024-2025"
                    value={formData.academicYear}
                    onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="name">Tên đợt hiển thị</Label>
                  <Input
                    id="name"
                    placeholder="Đợt Đánh giá Viên chức 2024-2025"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="startDate">Ngày mở đợt</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="endDate">Ngày kết thúc toàn bộ</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="border-t pt-3 space-y-3">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Các mốc hạn chót (Deadlines)
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="personalDeadline">Hạn nộp Cá nhân (Mẫu 01/02)</Label>
                  <Input
                    id="personalDeadline"
                    type="datetime-local"
                    value={formData.personalDeadline}
                    onChange={(e) => setFormData({ ...formData, personalDeadline: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="unitDeadline">Hạn nộp Cấp Đơn vị (Mẫu 06/07)</Label>
                  <Input
                    id="unitDeadline"
                    type="datetime-local"
                    value={formData.unitDeadline}
                    onChange={(e) => setFormData({ ...formData, unitDeadline: e.target.value })}
                    required
                  />
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={submitting}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                className="bg-[#21409A] hover:bg-[#1a347d] text-white"
                disabled={submitting}
              >
                {submitting ? "Đang tạo..." : "Xác nhận tạo đợt"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
