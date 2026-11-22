import { useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import {
  Building2,
  Plus,
  Users,
  Shield,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import {
  DataTableCard,
  DataTableToolbar,
  DataTable,
  TableActions,
  TableUsersButton,
  TableEditButton,
  TableDeleteButton,
  type ColumnDef,
} from "@/components/common";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";
import {
  useDepartments,
  useCreateDepartment,
  useUpdateDepartment,
  useDeleteDepartment,
} from "@/features/departments/hooks/useDepartments";
import { DepartmentUsersDialog } from "@/features/departments/components/DepartmentUsersDialog";
import type { DepartmentResponse, DepartmentRequest } from "@/services/department.types";

export default function DepartmentManagementPage() {
  const [confirmAction, confirmDialog] = useConfirmDialog();
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 10;

  // Dialog state
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentResponse | null>(null);
  const [viewingUsersDept, setViewingUsersDept] = useState<DepartmentResponse | null>(null);

  // Queries & Mutations
  const {
    departments,
    totalElements,
    totalPages,
    isLoading,
    isFetching,
    refetch,
  } = useDepartments({ keyword, page, size: pageSize });

  const { mutate: createDept, isPending: isCreating } = useCreateDepartment();
  const { mutate: updateDept, isPending: isUpdating } = useUpdateDepartment(editingDept?.id || "");
  const { mutate: deleteDept, isPending: isDeleting } = useDeleteDepartment();

  const isSaving = isCreating || isUpdating;

  // Form handling
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<DepartmentRequest>();

  const handleSearch = (term: string) => {
    setKeyword(term);
    setPage(0);
  };

  const handleResetFilters = () => {
    setKeyword("");
    setPage(0);
  };

  const handleOpenCreate = () => {
    setEditingDept(null);
    reset({ departmentCode: "", departmentName: "" });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (dept: DepartmentResponse) => {
    setEditingDept(dept);
    setValue("departmentCode", dept.departmentCode);
    setValue("departmentName", dept.departmentName);
    setIsDialogOpen(true);
  };

  const onSubmit = (data: DepartmentRequest) => {
    if (editingDept) {
      updateDept(data, {
        onSuccess: () => {
          toast.success("Cập nhật đơn vị thành công");
          setIsDialogOpen(false);
          reset();
        },
        onError: (err: unknown) => {
          toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.departmentUpdateFailed));
        },
      });
    } else {
      createDept(data, {
        onSuccess: () => {
          toast.success(COMMON_UI_MESSAGES.departmentCreated);
          setIsDialogOpen(false);
          reset();
        },
        onError: (err: unknown) => {
          toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.departmentCreateFailed));
        },
      });
    }
  };

  const handleDelete = async (dept: DepartmentResponse) => {
    if (
      await confirmAction({
        title: COMMON_UI_MESSAGES.departmentDeleteConfirmTitle,
        description: `Đơn vị "${dept.departmentName}" (${dept.departmentCode}) sẽ bị xóa vĩnh viễn.`,
      })
    ) {
      deleteDept(dept.id, {
        onSuccess: () => {
          toast.success(COMMON_UI_MESSAGES.departmentDeleted);
        },
        onError: (err: unknown) => {
          toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.departmentDeleteFailed));
        },
      });
    }
  };

  const columns: ColumnDef<DepartmentResponse>[] = useMemo(
    () => [
      {
        header: "STT",
        className: "w-16 text-center",
        cell: (_dept, index) => (
          <span className="text-center text-xs font-medium text-slate-500">
            {page * pageSize + index + 1}
          </span>
        ),
      },
      {
        header: "Mã đơn vị",
        className: "w-36",
        cell: (dept) => (
          <span className="text-xs font-bold text-[#21409A]">
            {dept.departmentCode}
          </span>
        ),
      },
      {
        header: "Tên Khoa / Đơn vị",
        cell: (dept) => (
          <span className="text-xs font-semibold text-slate-800">
            {dept.departmentName}
          </span>
        ),
      },
      {
        header: "Trưởng đơn vị",
        cell: (dept) =>
          dept.headFullName ? (
            <span className="text-xs text-slate-800">{dept.headFullName}</span>
          ) : (
            <button
              type="button"
              onClick={() => setViewingUsersDept(dept)}
              className="text-xs text-amber-700 underline-offset-2 hover:underline"
              title="Mở danh sách nhân sự để gán trưởng đơn vị"
            >
              Chưa gán
            </button>
          ),
      },
      {
        header: (
          <span className="flex items-center justify-center gap-1">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            Số nhân sự
          </span>
        ),
        className: "w-40 text-center",
        cell: (dept) => (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setViewingUsersDept(dept)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-blue-100/70 hover:text-[#21409A] transition-colors px-2.5 py-0.5 text-xs font-medium text-slate-700 cursor-pointer"
              title="Bấm để xem danh sách nhân sự thuộc khoa này"
            >
              <Users className="h-3 w-3 text-slate-400" />
              {dept.userCount ?? 0} nhân sự
            </button>
          </div>
        ),
      },
      {
        header: (
          <span className="flex items-center justify-center gap-1">
            <Shield className="h-3.5 w-3.5 text-slate-400" />
            Số hội đồng
          </span>
        ),
        className: "w-40 text-center",
        cell: (dept) => (
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-[#21409A]">
              {dept.councilCount ?? 0} hội đồng
            </span>
          </div>
        ),
      },
      {
        header: "Thao tác",
        className: "w-28 text-right pr-6",
        cell: (dept) => (
          <TableActions>
            <TableUsersButton
              title="Xem danh sách nhân sự của khoa"
              onClick={() => setViewingUsersDept(dept)}
            />
            <TableEditButton
              title="Chỉnh sửa đơn vị"
              onClick={() => handleOpenEdit(dept)}
            />
            <TableDeleteButton
              title="Xóa đơn vị"
              disabled={isDeleting}
              onClick={() => handleDelete(dept)}
            />
          </TableActions>
        ),
      },
    ],
    [page, pageSize, isDeleting]
  );

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        breadcrumbs={[
          { label: "Quản trị Hệ thống" },
          { label: "Quản lý Đơn vị" },
        ]}
        title="Quản lý Đơn vị"
        actions={
          <Button
            onClick={handleOpenCreate}
            className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs gap-1.5 shrink-0"
          >
            <Plus className="h-4 w-4" />
            Thêm đơn vị
          </Button>
        }
      />

      {/* ── DataTable Card matching Hình 1 Standard ── */}
      <DataTableCard
        title="Danh sách đơn vị"
        icon={Building2}
        totalCount={totalElements}
        headerActions={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-8 text-xs text-slate-600 hover:text-[#21409A] gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-[#21409A]" : ""}`} />
            Làm mới
          </Button>
        }
      >
        <DataTableToolbar
          searchPlaceholder="Tìm theo tên hoặc mã khoa..."
          searchValue={keyword}
          onSearch={handleSearch}
          onReset={handleResetFilters}
          hasActiveFilters={Boolean(keyword)}
        />

        <DataTable
          columns={columns}
          data={departments}
          keyExtractor={(dept) => dept.id}
          isLoading={isLoading}
          emptyMessage="Chưa có đơn vị nào"
          pagination={{
            page,
            totalPages,
            totalElements,
            pageSize,
            onPageChange: setPage,
          }}
        />
      </DataTableCard>

      {/* ── Department Users Dialog ── */}
      <DepartmentUsersDialog
        department={viewingUsersDept}
        isOpen={!!viewingUsersDept}
        onClose={() => setViewingUsersDept(null)}
        onHeadChanged={() => void refetch()}
      />

      {/* ── Dialog Thêm / Sửa Đơn vị ── */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#21409A]" />
              {editingDept ? "Chỉnh sửa Khoa / Đơn vị" : "Thêm mới Khoa / Đơn vị"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="departmentCode" className="text-xs font-semibold text-slate-700">
                Mã đơn vị / Khoa <span className="text-red-500">*</span>
              </Label>
              <Input
                id="departmentCode"
                placeholder="Ví dụ: CNTT, DĐT, CK..."
                className="h-9 text-xs"
                {...register("departmentCode", {
                  required: "Vui lòng nhập mã đơn vị",
                  minLength: { value: 2, message: "Mã đơn vị tối thiểu 2 ký tự" },
                })}
              />
              {errors.departmentCode && (
                <p className="text-xs text-red-500">{errors.departmentCode.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="departmentName" className="text-xs font-semibold text-slate-700">
                Tên Khoa / Đơn vị đào tạo <span className="text-red-500">*</span>
              </Label>
              <Input
                id="departmentName"
                placeholder="Ví dụ: Khoa Công nghệ Thông tin"
                className="h-9 text-xs"
                {...register("departmentName", {
                  required: "Vui lòng nhập tên khoa / đơn vị",
                  minLength: { value: 3, message: "Tên đơn vị tối thiểu 3 ký tự" },
                })}
              />
              {errors.departmentName && (
                <p className="text-xs text-red-500">{errors.departmentName.message}</p>
              )}
            </div>

            <DialogFooter className="pt-3 border-t">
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
                disabled={isSaving}
                className="bg-[#21409A] hover:bg-[#1b347d] text-white text-xs min-w-[100px]"
              >
                {isSaving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                {editingDept ? "Lưu thay đổi" : "Tạo đơn vị"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </div>
  );
}
