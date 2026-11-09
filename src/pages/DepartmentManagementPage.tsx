import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  Building2,
  Plus,
  Edit2,
  Trash2,
  Users,
  Shield,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DataTable,
  DataTableToolbar,
  type DataTableColumn,
} from "@/components/common/DataTable";
import { toast } from "sonner";
import {
  useDepartments,
  useCreateDepartment,
  useUpdateDepartment,
  useDeleteDepartment,
} from "@/features/departments/hooks/useDepartments";
import { DepartmentUsersDialog } from "@/features/departments/components/DepartmentUsersDialog";
import type { DepartmentResponse } from "@/services/department.types";

interface DepartmentFormValues {
  departmentCode: string;
  departmentName: string;
}

export default function DepartmentManagementPage() {
  const [page, setPage] = useState(0);
  const pageSize = 10;
  const [keyword, setKeyword] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentResponse | null>(null);
  const [viewingUsersDept, setViewingUsersDept] = useState<DepartmentResponse | null>(null);

  const {
    departments,
    totalElements,
    totalPages,
    isLoading,
    isFetching,
    refetch,
  } = useDepartments({
    page,
    size: pageSize,
    keyword: keyword || undefined,
  });

  const { mutate: createDept, isPending: isCreating } = useCreateDepartment();
  const { mutate: updateDept, isPending: isUpdating } = useUpdateDepartment(editingDept?.id || "");
  const { mutate: deleteDept, isPending: isDeleting } = useDeleteDepartment();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DepartmentFormValues>();

  const handleOpenCreate = () => {
    setEditingDept(null);
    reset({ departmentCode: "", departmentName: "" });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (dept: DepartmentResponse) => {
    setEditingDept(dept);
    reset({
      departmentCode: dept.departmentCode,
      departmentName: dept.departmentName,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (dept: DepartmentResponse) => {
    if (dept.userCount && dept.userCount > 0) {
      toast.warning(`Không thể xóa "${dept.departmentName}" vì đang có ${dept.userCount} nhân sự.`);
      return;
    }

    if (
      window.confirm(
        `Bạn có chắc chắn muốn xóa đơn vị "${dept.departmentName}" (${dept.departmentCode})?`
      )
    ) {
      deleteDept(dept.id, {
        onSuccess: () => {
          toast.success("Xóa đơn vị thành công");
        },
      });
    }
  };

  const onSubmit = (values: DepartmentFormValues) => {
    if (editingDept) {
      updateDept(values, {
        onSuccess: () => {
          toast.success("Cập nhật đơn vị thành công");
          setIsDialogOpen(false);
        },
      });
    } else {
      createDept(values, {
        onSuccess: () => {
          toast.success("Tạo đơn vị mới thành công");
          setIsDialogOpen(false);
        },
      });
    }
  };

  const columns: DataTableColumn<DepartmentResponse>[] = [
    {
      id: "index",
      header: "STT",
      width: "60px",
      align: "center",
      cell: (_, idx) => (
        <span className="text-xs font-medium text-slate-500">
          {page * pageSize + idx + 1}
        </span>
      ),
    },
    {
      id: "departmentCode",
      header: "Mã đơn vị",
      width: "150px",
      cell: (dept) => (
        <span className="text-xs font-bold text-[#21409A] font-mono">
          {dept.departmentCode}
        </span>
      ),
    },
    {
      id: "departmentName",
      header: "Tên Khoa / Đơn vị",
      cell: (dept) => (
        <span className="text-xs font-semibold text-slate-800">
          {dept.departmentName}
        </span>
      ),
    },
    {
      id: "userCount",
      header: (
        <span className="flex items-center justify-center gap-1">
          <Users className="h-3.5 w-3.5 text-slate-400" />
          Số nhân sự
        </span>
      ),
      width: "160px",
      align: "center",
      cell: (dept) => (
        <button
          type="button"
          onClick={() => setViewingUsersDept(dept)}
          className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-blue-100/70 hover:text-[#21409A] transition-colors px-2.5 py-0.5 text-xs font-medium text-slate-700 cursor-pointer"
          title="Bấm để xem danh sách nhân sự thuộc khoa này"
        >
          <Users className="h-3 w-3 text-slate-400" />
          {dept.userCount ?? 0} nhân sự
        </button>
      ),
    },
    {
      id: "councilCount",
      header: (
        <span className="flex items-center justify-center gap-1">
          <Shield className="h-3.5 w-3.5 text-slate-400" />
          Số hội đồng
        </span>
      ),
      width: "160px",
      align: "center",
      cell: (dept) => (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-[#21409A]">
          {dept.councilCount ?? 0} hội đồng
        </span>
      ),
    },
    {
      id: "actions",
      header: "Thao tác",
      align: "right",
      width: "120px",
      cell: (dept) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewingUsersDept(dept)}
            className="h-8 w-8 p-0 text-slate-500 hover:text-[#21409A]"
            title="Xem danh sách nhân sự của khoa"
          >
            <Users className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleOpenEdit(dept)}
            className="h-8 w-8 p-0 text-slate-500 hover:text-[#21409A]"
            title="Chỉnh sửa đơn vị"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleDelete(dept)}
            disabled={isDeleting}
            className="h-8 w-8 p-0 text-slate-500 hover:text-red-600"
            title="Xóa đơn vị"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý Khoa / Đơn vị
          </h1>
        </div>
        <Button
          onClick={handleOpenCreate}
          className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs gap-1.5 shrink-0"
        >
          <Plus className="h-4 w-4" />
          Thêm đơn vị
        </Button>
      </div>

      {/* ── Unified DataTable ── */}
      <DataTable
        columns={columns}
        data={departments}
        keyExtractor={(item) => item.id}
        isLoading={isLoading}
        loadingText="Đang tải danh sách đơn vị..."
        emptyIcon={Building2}
        emptyTitle="Chưa có đơn vị nào"
        emptyDescription={
          keyword
            ? "Không tìm thấy đơn vị phù hợp với từ khóa tìm kiếm"
            : "Bấm nút 'Thêm đơn vị' để bắt đầu thiết lập danh mục."
        }
        toolbar={
          <DataTableToolbar
            searchPlaceholder="Tìm theo tên hoặc mã khoa..."
            searchValue={searchInput}
            onSearchChange={(val) => {
              setSearchInput(val);
              setKeyword(val.trim());
              setPage(0);
            }}
            isFiltered={Boolean(keyword.trim())}
            onResetFilters={() => {
              setSearchInput("");
              setKeyword("");
              setPage(0);
            }}
            onRefresh={() => refetch()}
            isRefreshing={isFetching}
          />
        }
        pagination={{
          page,
          pageSize,
          totalElements,
          totalPages,
          onPageChange: setPage,
        }}
      />

      {/* ── Department Users Dialog ── */}
      <DepartmentUsersDialog
        department={viewingUsersDept}
        isOpen={!!viewingUsersDept}
        onClose={() => setViewingUsersDept(null)}
      />

      {/* ── Dialog Thêm / Sửa Đơn vị ── */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSubmit(onSubmit)}>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-slate-900">
                {editingDept ? "Chỉnh sửa Khoa / Đơn vị" : "Thêm mới Khoa / Đơn vị"}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="departmentCode" className="text-xs font-semibold text-slate-700">
                  Mã đơn vị <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="departmentCode"
                  placeholder="Ví dụ: FIT, FBA, FME..."
                  className="h-9 text-xs"
                  {...register("departmentCode", {
                    required: "Mã đơn vị không được để trống",
                    maxLength: { value: 20, message: "Tối đa 20 ký tự" },
                  })}
                />
                {errors.departmentCode && (
                  <p className="text-[11px] text-red-500">{errors.departmentCode.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="departmentName" className="text-xs font-semibold text-slate-700">
                  Tên Khoa / Đơn vị <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="departmentName"
                  placeholder="Ví dụ: Khoa Công nghệ Thông tin"
                  className="h-9 text-xs"
                  {...register("departmentName", {
                    required: "Tên đơn vị không được để trống",
                    maxLength: { value: 255, message: "Tối đa 255 ký tự" },
                  })}
                />
                {errors.departmentName && (
                  <p className="text-[11px] text-red-500">{errors.departmentName.message}</p>
                )}
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsDialogOpen(false)}
                className="text-xs"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isCreating || isUpdating}
                className="bg-[#21409A] hover:bg-[#1b347d] text-white text-xs"
              >
                {isCreating || isUpdating
                  ? "Đang lưu..."
                  : editingDept
                  ? "Cập nhật"
                  : "Thêm đơn vị"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
