import { useState, useTransition } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { isAdmin } from "@/lib/roleUtils";
import { AccountActions } from "@/features/users/AccountActions";
import { adminError } from "@/features/systemAdmin/api";
import {
  Search,
  Plus,
  Users2,
  Loader2,
  Edit2,
  RefreshCw,
  Mail,
  Phone,
  Shield,
  Building2,
  FilterX,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import {
  useUsers,
  useCreateUser,
  useUpdateUser,
} from "@/features/users/hooks/useUsers";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import { getRoleLabel } from "@/lib/roleUtils";
import { Pagination } from "@/components/common/Pagination";
import type { UserCreationRequest, UserResponse } from "@/services/user.types";
import { toast } from "sonner";

const AVAILABLE_ROLES = [
  { value: "GIANG_VIEN", label: "Giảng viên" },
  { value: "QUAN_TRI_VIEN_KHOA", label: "Quản trị viên Khoa" },
  { value: "TRUONG_KHOA", label: "Trưởng Khoa" },
  { value: "TV_HOI_DONG", label: "Thành viên Hội đồng Khoa" },
  { value: "THU_KY", label: "Thư ký Hội đồng" },
  { value: "QUAN_TRI_VIEN_QLKH_HTQT", label: "Quản trị viên QLKH & HTQT" },
  { value: "TV_HOI_DONG_TRUONG", label: "TV Hội đồng Trường" },
  { value: "CHU_TICH_HD_TRUONG", label: "Chủ tịch HĐ Trường" },
  { value: "QUAN_TRI_VIEN_HE_THONG", label: "Quản trị viên Hệ thống" },
  { value: "USER", label: "Người dùng (USER)" },
];

// ─── Create User Form ─────────────────────────────────────────────────────────

function CreateUserForm({
  onSuccess,
  onCancel,
}: {
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { mutate: create, isPending } = useCreateUser();
  const { departments } = useAllDepartments();
  const [role, setRole] = useState("GIANG_VIEN");
  const [departmentId, setDepartmentId] = useState("");
  const [submitError, setSubmitError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UserCreationRequest>();

  const onSubmit = (data: UserCreationRequest) => {
    create(
      { ...data, roles: [role], departmentId: departmentId || undefined },
      {
        onSuccess: () => {
          toast.success("Tạo người dùng thành công");
          onSuccess();
        },
        onError: (error) => setSubmitError(adminError(error)),
      },
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
      {submitError && (
        <p role="alert" className="text-sm text-red-700">
          {submitError}
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="create-role">Vai trò</Label>
          <select
            id="create-role"
            className="h-10 w-full rounded-md border px-2 text-sm"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            {AVAILABLE_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="create-department">Đơn vị</Label>
          <select
            id="create-department"
            className="h-10 w-full rounded-md border px-2 text-sm"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            <option value="">Chưa phân đơn vị</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.departmentName}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="personalId" className="text-sm font-medium">
            Mã nhân viên <span className="text-red-500">*</span>
          </Label>
          <Input
            id="personalId"
            placeholder="VD: NV0123"
            {...register("personalId", { required: true })}
            className={errors.personalId ? "border-red-400" : ""}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fullName" className="text-sm font-medium">
            Họ và tên
          </Label>
          <Input
            id="fullName"
            placeholder="VD: Nguyễn Văn A"
            {...register("fullName", { required: true })}
            required
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="email" className="text-sm font-medium">
          Email
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="example@iuh.edu.vn"
          {...register("email")}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="phoneNumber" className="text-sm font-medium">
          Số điện thoại
        </Label>
        <Input
          id="phoneNumber"
          placeholder="VD: 0912345678"
          {...register("phoneNumber")}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password" className="text-sm font-medium">
          Mật khẩu khởi tạo
        </Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="Ít nhất 8 ký tự, có hoa, thường, số và ký tự đặc biệt"
          required
          minLength={8}
          maxLength={72}
          {...register("password", { required: true, minLength: 8 })}
        />
      </div>
      <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button
          type="submit"
          disabled={isPending}
          className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
        >
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Tạo tài khoản
        </Button>
      </div>
    </form>
  );
}

// ─── Edit User Form ───────────────────────────────────────────────────────────

function EditUserForm({
  user,
  onSuccess,
  onCancel,
}: {
  user: UserResponse;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { mutate: update, isPending } = useUpdateUser();
  const [submitError, setSubmitError] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>(
    user.roles?.map((r) => r.name) ?? [],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{
    fullName: string;
    email: string;
    phoneNumber: string;
  }>({
    defaultValues: {
      fullName: user.fullName || "",
      email: user.email || "",
      phoneNumber: user.phoneNumber || "",
    },
  });

  const toggleRole = (roleName: string) => {
    setSelectedRoles((prev) =>
      prev.includes(roleName)
        ? prev.filter((r) => r !== roleName)
        : [...prev, roleName],
    );
  };

  const onSubmit = (data: {
    fullName: string;
    email: string;
    phoneNumber: string;
  }) => {
    update(
      {
        userId: user.id,
        body: {
          fullName: data.fullName,
          email: data.email,
          phoneNumber: data.phoneNumber,
          roles: selectedRoles,
        },
      },
      {
        onSuccess: () => {
          toast.success("Cập nhật thông tin thành công");
          onSuccess();
        },
        onError: (error) => setSubmitError(adminError(error)),
      },
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
      {submitError && (
        <p role="alert" className="text-sm text-red-700">
          {submitError}
        </p>
      )}
      <div className="rounded-lg bg-gray-50 p-3 border border-gray-100 flex items-center justify-between text-sm text-gray-600">
        <span>
          Mã nhân viên:{" "}
          <strong className="font-mono text-gray-900">{user.personalId}</strong>
        </span>
        <span>
          Khoa:{" "}
          <strong className="text-gray-900">
            {user.departmentName || "—"}
          </strong>
        </span>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="edit-fullName" className="text-sm font-medium">
          Họ và tên
        </Label>
        <Input
          id="edit-fullName"
          {...register("fullName", { required: "Họ tên là bắt buộc" })}
          className={errors.fullName ? "border-red-400" : ""}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="edit-email" className="text-sm font-medium">
            Email
          </Label>
          <Input id="edit-email" type="email" {...register("email")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-phoneNumber" className="text-sm font-medium">
            Số điện thoại
          </Label>
          <Input id="edit-phoneNumber" {...register("phoneNumber")} />
        </div>
      </div>

      {/* Role Selection */}
      <div className="space-y-2">
        <Label className="text-sm font-medium flex items-center gap-1.5">
          <Shield className="h-4 w-4 text-[#21409A]" />
          Vai trò phân quyền
        </Label>
        <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto rounded-lg border border-gray-100 p-2.5 bg-gray-50/50">
          {AVAILABLE_ROLES.map((role) => {
            const isChecked = selectedRoles.includes(role.value);
            return (
              <label
                key={role.value}
                className={`flex items-center gap-2 rounded-md p-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  isChecked
                    ? "bg-[#21409A]/10 text-[#21409A]"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleRole(role.value)}
                  className="rounded border-gray-300 text-[#21409A] focus:ring-[#21409A]"
                />
                <span className="truncate">{role.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button
          type="submit"
          disabled={isPending}
          className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
        >
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Lưu thay đổi
        </Button>
      </div>
    </form>
  );
}

// ─── Main Users Page ──────────────────────────────────────────────────────────

function UsersWorkspace() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDept = searchParams.get("departmentId") || "ALL";

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(15);
  const [inputKeyword, setInputKeyword] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>("ALL");

  const [showCreate, setShowCreate] = useState(false);
  const [editingUser, setEditingUser] = useState<UserResponse | null>(null);

  const { departments = [] } = useAllDepartments();
  const [, startTransition] = useTransition();


  const roleParam = selectedRole === "ALL" ? undefined : selectedRole;
  const deptParam = selectedDept === "ALL" ? undefined : selectedDept;

  const {
    users,
    totalElements,
    totalPages,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    refetch,
  } = useUsers({
    keyword: keyword || undefined,
    roleName: roleParam,
    departmentId: deptParam,
    page,
    size: pageSize,
  });

  const handleSearch = () => {
    startTransition(() => {
      setKeyword(inputKeyword);
      setPage(0);
    });
  };

  const handleResetFilters = () => {
    setInputKeyword("");
    setKeyword("");
    setSelectedRole("ALL");
    setSearchParams({});
    setPage(0);
  };

  return (
    <div className="mx-auto w-full max-w-7xl h-[calc(100vh-6.2rem)] md:h-[calc(100vh-7.2rem)] lg:h-[calc(100vh-8.2rem)] flex flex-col min-h-0">
      {/* ── Page Header ── */}
      <div className="flex-shrink-0 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900 md:text-2xl">
            Quản lý Người dùng
          </h1>
          <p className="mt-0.5 text-xs text-gray-500">
            Danh sách tài khoản và phân quyền người dùng trong hệ thống
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="text-gray-600 hover:text-gray-900 h-8 text-xs"
            title="Làm mới dữ liệu"
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${
                isFetching ? "animate-spin text-[#21409A]" : ""
              }`}
            />
            Làm mới
          </Button>
          <Button
            id="btn-create-user"
            onClick={() => setShowCreate(true)}
            className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-2xs h-8 text-xs font-medium whitespace-nowrap shrink-0"
            size="sm"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Thêm người dùng mới
          </Button>
        </div>
      </div>

      {/* ── Main Data Card (Full Height & Internal Scroll) ── */}
      <Card className="flex flex-1 flex-col min-h-0 border-gray-200 shadow-sm overflow-hidden bg-white">
        <CardHeader className="flex-shrink-0 flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-gray-100 bg-white">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-gray-900">
            <Users2 className="h-4 w-4 text-[#21409A]" />
            Danh sách tài khoản
            <span className="rounded-full bg-[#21409A]/10 px-2 py-0.5 text-[11px] font-semibold text-[#21409A]">
              {totalElements} người dùng
            </span>
            {isFetching && !isLoading && (
              <span className="flex items-center gap-1 text-[11px] text-gray-400 font-normal ml-2">
                <Loader2 className="h-3 w-3 animate-spin text-[#21409A]" />
                Đang đồng bộ...
              </span>
            )}
          </CardTitle>

          {/* ── Filter Toolbar ── */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <Input
                id="user-search"
                placeholder="Tìm mã NV, tên, email..."
                value={inputKeyword}
                onChange={(e) => setInputKeyword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="pl-8 w-52 h-8 text-xs"
              />
            </div>

            {/* Department Filter */}
            <Select
              value={selectedDept}
              onValueChange={(val) => {
                setPage(0);
                if (val === "ALL") {
                  searchParams.delete("departmentId");
                  setSearchParams(searchParams);
                } else {
                  setSearchParams({
                    ...Object.fromEntries(searchParams.entries()),
                    departmentId: val,
                  });
                }
              }}
            >
              <SelectTrigger className="h-8 w-44 text-xs">
                <SelectValue placeholder="Lọc theo đơn vị" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs">
                  Tất cả đơn vị (Khoa)
                </SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id} className="text-xs">
                    {d.departmentName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Role Filter */}
            <Select
              value={selectedRole}
              onValueChange={(val) => {
                setSelectedRole(val);
                setPage(0);
              }}
            >
              <SelectTrigger className="h-8 w-40 text-xs">
                <SelectValue placeholder="Lọc theo vai trò" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs">
                  Tất cả vai trò
                </SelectItem>
                {AVAILABLE_ROLES.map((r) => (
                  <SelectItem key={r.value} value={r.value} className="text-xs">
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="sm"
              onClick={handleSearch}
              className="h-8 px-2.5 text-xs"
            >
              Tìm
            </Button>

            {(keyword || selectedRole !== "ALL" || selectedDept !== "ALL") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-8 px-2 text-xs text-gray-500 hover:text-red-600"
                title="Xóa bộ lọc"
              >
                <FilterX className="h-3.5 w-3.5 mr-1" />
                Xóa lọc
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col min-h-0 p-0 overflow-hidden">
          {/* Scrollable Table Area */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
            <Table containerClassName="min-h-full">
              <TableHeader className="sticky top-0 z-10 bg-gray-50/95 backdrop-blur-xs shadow-xs [&_th]:bg-gray-50/95 [&_th]:backdrop-blur-xs">
                <TableRow className="bg-transparent hover:bg-transparent">
                  <TableHead className="font-semibold text-gray-700 w-28">
                    Mã NV
                  </TableHead>
                  <TableHead className="font-semibold text-gray-700">
                    Họ và tên
                  </TableHead>
                  <TableHead className="hidden md:table-cell font-semibold text-gray-700">
                    Liên hệ
                  </TableHead>
                  <TableHead className="hidden sm:table-cell font-semibold text-gray-700">
                    Khoa / Bộ môn
                  </TableHead>
                  <TableHead className="font-semibold text-gray-700">
                    Vai trò
                  </TableHead>
                  <TableHead className="text-right font-semibold text-gray-700 w-28">
                    Hành động
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* Skeleton Loading State */}
                {isLoading &&
                  Array.from({ length: 6 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6} className="py-3">
                        <div className="h-5 w-full animate-pulse rounded bg-gray-100" />
                      </TableCell>
                    </TableRow>
                  ))}

                {/* Error State */}
                {isError && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center py-10 text-sm text-red-500"
                    >
                      Không thể tải danh sách người dùng. Vui lòng kiểm tra lại
                      kết nối.
                    </TableCell>
                  </TableRow>
                )}

                {/* Empty State */}
                {!isLoading && users.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-14">
                      <div className="flex flex-col items-center gap-2">
                        <Users2 className="h-10 w-10 text-gray-300" />
                        <p className="text-sm font-medium text-gray-500">
                          Không tìm thấy người dùng phù hợp
                        </p>
                        <p className="text-xs text-gray-400">
                          Thử thay đổi từ khóa tìm kiếm hoặc bỏ bộ lọc vai trò
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {/* Data Rows */}
                {users.map((u) => (
                  <TableRow
                    key={u.id}
                    className={`hover:bg-gray-50/80 transition-colors ${
                      isPlaceholderData ? "opacity-60" : ""
                    }`}
                  >
                    <TableCell className="font-mono text-xs font-semibold text-[#21409A]">
                      {u.personalId}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium text-gray-900 text-sm">
                        {u.fullName || "—"}
                      </span>
                    </TableCell>
                    <TableCell className="hidden text-xs text-gray-600 md:table-cell">
                      <div className="space-y-0.5">
                        {u.email && (
                          <div className="flex items-center gap-1.5 text-gray-600">
                            <Mail className="h-3 w-3 text-gray-400 shrink-0" />
                            <span className="truncate max-w-[200px]">
                              {u.email}
                            </span>
                          </div>
                        )}
                        {u.phoneNumber && (
                          <div className="flex items-center gap-1.5 text-gray-500">
                            <Phone className="h-3 w-3 text-gray-400 shrink-0" />
                            <span>{u.phoneNumber}</span>
                          </div>
                        )}
                        {!u.email && !u.phoneNumber && <span>—</span>}
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-xs text-gray-600 sm:table-cell">
                      {u.departmentName ? (
                        <div className="flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                          <span>{u.departmentName}</span>
                        </div>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {u.roles?.slice(0, 2).map((r) => (
                          <Badge
                            key={r.name}
                            variant="secondary"
                            className="text-[11px] bg-[#21409A]/8 text-[#21409A] hover:bg-[#21409A]/12 border-0 font-medium"
                          >
                            {getRoleLabel(r.name)}
                          </Badge>
                        ))}
                        {(u.roles?.length ?? 0) > 2 && (
                          <Badge
                            variant="outline"
                            className="text-[10px] text-gray-500"
                          >
                            +{(u.roles?.length ?? 0) - 2}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-gray-500 hover:text-[#21409A] hover:bg-[#21409A]/10"
                          title="Chỉnh sửa thông tin"
                          onClick={() => setEditingUser(u)}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <AccountActions account={u} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* ── Fixed Pagination Bar at Bottom ── */}
          <div className="flex-shrink-0 px-4 bg-white border-t border-gray-100">
            <Pagination
              page={page}
              pageSize={pageSize}
              totalElements={totalElements}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[10, 15, 25, 50]}
              disabled={isLoading}
              className="py-2.5 border-t-0"
            />
          </div>
        </CardContent>
      </Card>

      {/* ── Dialog Create User ── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#21409A] flex items-center gap-2">
              <Users2 className="h-5 w-5" />
              Tạo tài khoản người dùng mới
            </DialogTitle>
          </DialogHeader>
          <CreateUserForm
            onSuccess={() => setShowCreate(false)}
            onCancel={() => setShowCreate(false)}
          />
        </DialogContent>
      </Dialog>

      {/* ── Dialog Edit User ── */}
      {editingUser && (
        <Dialog
          open={!!editingUser}
          onOpenChange={(open) => !open && setEditingUser(null)}
        >
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-[#21409A] flex items-center gap-2">
                <Edit2 className="h-5 w-5" />
                Cập nhật thông tin người dùng
              </DialogTitle>
            </DialogHeader>
            <EditUserForm
              user={editingUser}
              onSuccess={() => setEditingUser(null)}
              onCancel={() => setEditingUser(null)}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export default function UsersPage() {
  const { user } = useAuth();
  return isAdmin(user) ? (
    <UsersWorkspace />
  ) : (
    <Navigate to="/dashboard" replace />
  );
}
