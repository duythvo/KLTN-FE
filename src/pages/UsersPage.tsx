import { useAuth } from "@/context/AuthContext";
import { adminError } from "@/features/systemAdmin/api";
import { AccountActions } from "@/features/users/AccountActions";
import { PartyCellsDialog } from "@/features/users/PartyCells";
import { ImportUsersDialog } from "@/features/users/ImportUsersDialog";
import { usePartyCells } from "@/features/users/hooks/usePartyCells";
import { isAdmin } from "@/lib/roleUtils";
import {
Building2,
Edit2,
FileSpreadsheet,
Flag,
Loader2,
Mail,
Phone,
Plus,
RefreshCw,
Shield,
Users2,
} from "lucide-react";
import { useMemo,useState } from "react";
import { Navigate,useSearchParams } from "react-router-dom";

import {
DataTable,
DataTableCard,
DataTableToolbar,
TableActions,
TableEditButton,
type ColumnDef,
} from "@/components/common";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
Dialog,
DialogContent,
DialogHeader,
DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
Select,
SelectContent,
SelectItem,
SelectTrigger,
SelectValue,
} from "@/components/ui/select";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import {
useCreateUser,
useUpdateUser,
useUsers,
} from "@/features/users/hooks/useUsers";
import { getRoleLabel } from "@/lib/roleUtils";
import type { UserCreationRequest,UserResponse } from "@/services/user.types";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

const AVAILABLE_ROLES = [
  { value: "GIANG_VIEN", label: "Giảng viên" },
  { value: "QUAN_TRI_VIEN_KHOA", label: "Quản trị viên Khoa (Trưởng khoa)" },
  { value: "THU_KY", label: "Thư ký (Sáng kiến)" },
  { value: "QUAN_TRI_VIEN_QLKH_HTQT", label: "Quản trị viên QLKH & HTQT" },
  { value: "ADMIN_TCHC", label: "Quản trị viên Phòng TCHC" },
  { value: "BI_THU_CHI_BO", label: "Bí thư Chi bộ" },
];
// Vai trò ADMIN (Quản trị viên hệ thống) không cấp / gỡ được trên giao diện: BE từ chối.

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
      <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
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
  const { data: partyCells = [] } = usePartyCells();
  const [staff, setStaff] = useState({
    isManager: user.isManager ?? false,
    isPartyMember: user.isPartyMember ?? false,
    partyCellId: user.partyCellId ?? "",
    hireDate: user.hireDate ?? "",
    isEvaluationSubject: user.isEvaluationSubject ?? true,
  });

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
          isManager: staff.isManager,
          isPartyMember: staff.isPartyMember,
          partyCellId: staff.isPartyMember ? staff.partyCellId : "",
          isEvaluationSubject: staff.isEvaluationSubject,
          ...(staff.hireDate ? { hireDate: staff.hireDate } : {}),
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
      <div className="rounded-lg bg-slate-50 p-3 border border-slate-100 flex items-center justify-between text-sm text-slate-600">
        <span>
          Mã nhân viên:{" "}
          <strong className="font-mono text-slate-900">{user.personalId}</strong>
        </span>
        <span>
          Khoa:{" "}
          <strong className="text-slate-900">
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
        {selectedRoles.includes("ADMIN") && (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
            Tài khoản Quản trị viên hệ thống: vai trò ADMIN được giữ nguyên, không cấp hay gỡ ở đây.
          </p>
        )}
        <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto rounded-lg border border-slate-100 p-2.5 bg-slate-50/50">
          {AVAILABLE_ROLES.map((role) => {
            const isChecked = selectedRoles.includes(role.value);
            return (
              <label
                key={role.value}
                className={`flex items-center gap-2 rounded-md p-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  isChecked
                    ? "bg-[#21409A]/10 text-[#21409A]"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleRole(role.value)}
                  className="rounded border-slate-300 text-[#21409A] focus:ring-[#21409A]"
                />
                <span className="truncate">{role.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Evaluation module: manager / party member / hire date */}
      <div className="space-y-2">
        <Label className="text-sm font-medium flex items-center gap-1.5">
          <Flag className="h-4 w-4 text-[#21409A]" />
          Thông tin thi đua – khen thưởng
        </Label>
        <div className="space-y-3 rounded-lg border border-slate-100 p-2.5 bg-slate-50/50">
          <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={staff.isManager}
                onChange={(e) => setStaff({ ...staff, isManager: e.target.checked })}
                className="rounded border-slate-300 text-[#21409A] focus:ring-[#21409A]"
              />
              Cán bộ quản lý
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={staff.isPartyMember}
                onChange={(e) => setStaff({ ...staff, isPartyMember: e.target.checked })}
                className="rounded border-slate-300 text-[#21409A] focus:ring-[#21409A]"
              />
              Đảng viên
            </label>
            <label className="flex items-center gap-2 cursor-pointer" title="Bỏ chọn cho tài khoản hệ thống hoặc người không thuộc diện đánh giá năm nay: không kê khai, không tính vào số liệu đơn vị">
              <input
                type="checkbox"
                checked={staff.isEvaluationSubject}
                onChange={(e) => setStaff({ ...staff, isEvaluationSubject: e.target.checked })}
                className="rounded border-slate-300 text-[#21409A] focus:ring-[#21409A]"
              />
              Thuộc diện đánh giá
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-partyCell" className="text-xs">Chi bộ</Label>
              <Select
                value={staff.partyCellId || "__none__"}
                onValueChange={(v) => setStaff({ ...staff, partyCellId: v === "__none__" ? "" : v })}
                disabled={!staff.isPartyMember}
              >
                <SelectTrigger id="edit-partyCell" className="h-9 text-xs bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__" className="text-xs">Chưa chọn</SelectItem>
                  {partyCells.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-hireDate" className="text-xs">Ngày tuyển dụng</Label>
              <Input
                id="edit-hireDate"
                type="date"
                className="h-9 text-xs bg-white"
                value={staff.hireDate}
                onChange={(e) => setStaff({ ...staff, hireDate: e.target.value })}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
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
  const [keyword, setKeyword] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>("ALL");

  const [showCreate, setShowCreate] = useState(false);
  const [editingUser, setEditingUser] = useState<UserResponse | null>(null);
  const [showPartyCells, setShowPartyCells] = useState(false);
  const [showImport, setShowImport] = useState(false);

  const { departments = [] } = useAllDepartments();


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

  const handleSearch = (term: string) => {
    setKeyword(term);
    setPage(0);
  };

  const handleResetFilters = () => {
    setKeyword("");
    setSelectedRole("ALL");
    setSearchParams({});
    setPage(0);
  };

  const columns: ColumnDef<UserResponse>[] = useMemo(
    () => [
      {
        header: "Mã NV",
        className: "w-28 font-mono text-xs font-semibold text-[#21409A]",
        cell: (u) => u.personalId,
      },
      {
        header: "Họ và tên",
        className: "min-w-[180px]",
        cell: (u) => (
          <span className="font-medium text-slate-900 text-sm">
            {u.fullName || "—"}
          </span>
        ),
      },
      {
        header: "Ngày tuyển dụng",
        className: "w-32 text-xs tabular-nums text-slate-700",
        cell: (u) => (u.hireDate ? u.hireDate.split("-").reverse().join("/") : "—"),
      },
      {
        header: "Liên hệ",
        className: "hidden md:table-cell text-xs text-slate-600",
        cell: (u) => (
          <div className="space-y-0.5">
            {u.email && (
              <div className="flex items-center gap-1.5 text-slate-600">
                <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                <span className="truncate max-w-[200px]">{u.email}</span>
              </div>
            )}
            {u.phoneNumber && (
              <div className="flex items-center gap-1.5 text-slate-500">
                <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                <span>{u.phoneNumber}</span>
              </div>
            )}
            {!u.email && !u.phoneNumber && <span>—</span>}
          </div>
        ),
      },
      {
        header: "Khoa / Bộ môn",
        className: "hidden sm:table-cell text-xs text-slate-600",
        cell: (u) =>
          u.departmentName ? (
            <div className="flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>{u.departmentName}</span>
            </div>
          ) : (
            "—"
          ),
      },
      {
        header: "Vai trò",
        className: "min-w-[160px]",
        cell: (u) => (
          <div className="flex flex-wrap gap-1">
            {u.roles?.slice(0, 2).map((r) => (
              <Badge
                key={r.name}
                variant="secondary"
                className="text-xs bg-[#21409A]/8 text-[#21409A] hover:bg-[#21409A]/12 border-0 font-medium"
              >
                {getRoleLabel(r.name)}
              </Badge>
            ))}
            {(u.roles?.length ?? 0) > 2 && (
              <Badge variant="outline" className="text-xs text-slate-500">
                +{(u.roles?.length ?? 0) - 2}
              </Badge>
            )}
          </div>
        ),
      },
      {
        header: "Trạng thái",
        className: "w-32 text-left",
        cell: (u) => (
          <Badge
            variant="outline"
            className={
              u.isActive
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 font-medium text-xs px-2.5 py-0.5"
                : "bg-rose-50 text-rose-700 border-rose-200 font-medium text-xs px-2.5 py-0.5"
            }
          >
            {u.isActive ? "Hoạt động" : "Đã khóa"}
          </Badge>
        ),
      },
      {
        header: "Hành động",
        className: "w-32 text-right pr-4",
        cell: (u) => (
          <TableActions>
            <TableEditButton
              title="Chỉnh sửa thông tin người dùng"
              onClick={() => setEditingUser(u)}
            />
            <AccountActions account={u} />
          </TableActions>
        ),
      },
    ],
    []
  );

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        breadcrumbs={[
          { label: "Quản trị Hệ thống" },
          { label: "Quản lý Người dùng" },
        ]}
        title="Quản lý Người dùng"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="text-slate-600 hover:text-slate-900 h-8 text-xs gap-1.5"
              title="Làm mới dữ liệu"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  isFetching ? "animate-spin text-[#21409A]" : ""
                }`}
              />
              Làm mới
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPartyCells(true)}
              className="h-8 text-xs gap-1.5"
            >
              <Flag className="h-3.5 w-3.5" />
              Quản lý Chi bộ
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowImport(true)}
              className="h-8 text-xs gap-1.5"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Nhập từ Excel
            </Button>
            <Button
              id="btn-create-user"
              onClick={() => setShowCreate(true)}
              className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-2xs h-8 text-xs font-medium whitespace-nowrap shrink-0 gap-1.5"
              size="sm"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm người dùng mới
            </Button>
          </div>
        }
      />

      {/* ── Main Data Card ── */}
      <DataTableCard
        title="Danh sách tài khoản"
        icon={Users2}
        totalCount={totalElements}
        headerActions={
          isFetching && !isLoading ? (
            <span className="flex items-center gap-1 text-xs text-slate-400 font-normal">
              <Loader2 className="h-3 w-3 animate-spin text-[#21409A]" />
              Đang đồng bộ...
            </span>
          ) : undefined
        }
      >
        <DataTableToolbar
          searchPlaceholder="Tìm mã NV, tên, email..."
          searchValue={keyword}
          onSearch={handleSearch}
          onReset={handleResetFilters}
          hasActiveFilters={Boolean(
            keyword || selectedRole !== "ALL" || selectedDept !== "ALL"
          )}
          filters={
            <>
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
                <SelectTrigger className="h-9 w-44 text-xs bg-white">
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
                <SelectTrigger className="h-9 w-40 text-xs bg-white">
                  <SelectValue placeholder="Lọc theo vai trò" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">
                    Tất cả vai trò
                  </SelectItem>
                  {[...AVAILABLE_ROLES, { value: "ADMIN", label: "Quản trị viên hệ thống" }].map((r) => (
                    <SelectItem key={r.value} value={r.value} className="text-xs">
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          }
        />

        <DataTable
          columns={columns}
          data={users}
          keyExtractor={(u) => u.id}
          isLoading={isLoading}
          isError={isError}
          errorMessage="Không thể tải danh sách người dùng. Vui lòng kiểm tra lại kết nối."
          emptyMessage="Không tìm thấy người dùng phù hợp"
          emptyDescription="Thử thay đổi từ khóa tìm kiếm hoặc bỏ bộ lọc vai trò"
          emptyIcon={Users2}
          className={isPlaceholderData ? "opacity-60" : ""}
          pagination={{
            page,
            pageSize,
            totalElements,
            totalPages,
            onPageChange: setPage,
            onPageSizeChange: setPageSize,
            pageSizeOptions: [10, 15, 25, 50],
            disabled: isLoading,
          }}
        />
      </DataTableCard>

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

      <PartyCellsDialog open={showPartyCells} onOpenChange={setShowPartyCells} />
      <ImportUsersDialog open={showImport} onOpenChange={setShowImport} />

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
