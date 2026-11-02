import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  Building2,
  Plus,
  Search,
  Loader2,
  Edit2,
  Trash2,
  Users,
  Shield,
  RefreshCw,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pagination } from "@/components/common/Pagination";
import { toast } from "sonner";
import {
  useDepartments,
  useCreateDepartment,
  useUpdateDepartment,
  useDeleteDepartment,
} from "@/features/departments/hooks/useDepartments";
import { DepartmentUsersDialog } from "@/features/departments/components/DepartmentUsersDialog";
import type { DepartmentResponse, DepartmentRequest } from "@/services/department.types";

export default function DepartmentManagementPage() {
  const [keyword, setKeyword] = useState("");
  const [searchInput, setSearchInput] = useState("");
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

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setKeyword(searchInput.trim());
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
        onError: (err: any) => {
          toast.error(err.response?.data?.message || "Cập nhật đơn vị thất bại");
        },
      });
    } else {
      createDept(data, {
        onSuccess: () => {
          toast.success("Thêm đơn vị mới thành công");
          setIsDialogOpen(false);
          reset();
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || "Thêm đơn vị mới thất bại");
        },
      });
    }
  };

  const handleDelete = (dept: DepartmentResponse) => {
    if (
      confirm(
        `Bạn có chắc chắn muốn xóa đơn vị "${dept.departmentName}" (${dept.departmentCode}) không?`
      )
    ) {
      deleteDept(dept.id, {
        onSuccess: () => {
          toast.success("Đã xóa đơn vị thành công");
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || "Xóa đơn vị thất bại");
        },
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý Đơn vị (Khoa / Viện)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Quản lý danh mục các Khoa, Viện đào tạo và Đơn vị trực thuộc trong trường
          </p>
        </div>
        <Button
          onClick={handleOpenCreate}
          className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs gap-1.5 shrink-0"
        >
          <Plus className="h-4 w-4" />
          Thêm đơn vị mới
        </Button>
      </div>

      {/* ── Filter Bar ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearch} className="flex items-center gap-2 max-w-md w-full">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo tên hoặc mã khoa..."
              className="pl-9 h-9 text-xs"
            />
          </div>
          <Button type="submit" size="sm" variant="outline" className="text-xs shrink-0">
            Tìm kiếm
          </Button>
        </form>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          className="text-xs text-slate-600 gap-1.5 self-end sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-[#21409A]" : ""}`} />
          Làm mới
        </Button>
      </div>

      {/* ── Table Card ── */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <Table>
          <TableHeader className="bg-slate-50/80">
            <TableRow>
              <TableHead className="w-16 text-center text-xs font-semibold text-slate-600">STT</TableHead>
              <TableHead className="w-36 text-xs font-semibold text-slate-600">Mã đơn vị</TableHead>
              <TableHead className="text-xs font-semibold text-slate-600">Tên Khoa / Đơn vị</TableHead>
              <TableHead className="w-40 text-center text-xs font-semibold text-slate-600">
                <span className="flex items-center justify-center gap-1">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  Số nhân sự
                </span>
              </TableHead>
              <TableHead className="w-40 text-center text-xs font-semibold text-slate-600">
                <span className="flex items-center justify-center gap-1">
                  <Shield className="h-3.5 w-3.5 text-slate-400" />
                  Số hội đồng
                </span>
              </TableHead>
              <TableHead className="w-28 text-right text-xs font-semibold text-slate-600 pr-6">
                Thao tác
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-40 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
                    <Loader2 className="h-6 w-6 animate-spin text-[#21409A]" />
                    <span className="text-xs">Đang tải danh sách đơn vị...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : departments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-40 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-1.5">
                    <Building2 className="h-8 w-8 text-slate-300" />
                    <p className="text-sm font-medium text-slate-600">Chưa có đơn vị nào</p>
                    <p className="text-xs text-slate-400">
                      {keyword ? "Không tìm thấy đơn vị phù hợp với từ khóa" : "Bấm nút \"Thêm đơn vị mới\" để bắt đầu"}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              departments.map((dept, index) => (
                <TableRow key={dept.id} className="hover:bg-slate-50/70 transition-colors">
                  <TableCell className="text-center text-xs font-medium text-slate-500">
                    {page * pageSize + index + 1}
                  </TableCell>
                  <TableCell className="text-xs font-bold text-[#21409A]">
                    {dept.departmentCode}
                  </TableCell>
                  <TableCell className="text-xs font-semibold text-slate-800">
                    {dept.departmentName}
                  </TableCell>
                  <TableCell className="text-center text-xs text-slate-600">
                    <button
                      type="button"
                      onClick={() => setViewingUsersDept(dept)}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-blue-100/70 hover:text-[#21409A] transition-colors px-2.5 py-0.5 text-xs font-medium text-slate-700 cursor-pointer"
                      title="Bấm để xem danh sách nhân sự thuộc khoa này"
                    >
                      <Users className="h-3 w-3 text-slate-400" />
                      {dept.userCount ?? 0} nhân sự
                    </button>
                  </TableCell>
                  <TableCell className="text-center text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-[#21409A]">
                      {dept.councilCount ?? 0} hội đồng
                    </span>
                  </TableCell>
                  <TableCell className="text-right pr-6">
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
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* ── Department Users Dialog ── */}
      <DepartmentUsersDialog
        department={viewingUsersDept}
        isOpen={!!viewingUsersDept}
        onClose={() => setViewingUsersDept(null)}
      />

      {/* ── Pagination ── */}
      {totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          totalElements={totalElements}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      )}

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
    </div>
  );
}
