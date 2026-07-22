import { useState } from "react";
import { Search, Plus, Users2, Loader2, ChevronLeft, ChevronRight } from "lucide-react";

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
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { useUsers, useCreateUser, useDeleteUser } from "@/features/users/hooks/useUsers";
import { getRoleLabel } from "@/lib/roleUtils";
import type { UserCreationRequest } from "@/services/user.types";
import { toast } from "sonner";

function CreateUserForm({ onSuccess, onCancel }: { onSuccess: () => void; onCancel: () => void }) {
  const { mutate: create, isPending } = useCreateUser();
  const { register, handleSubmit, formState: { errors } } = useForm<UserCreationRequest>();

  const onSubmit = (data: UserCreationRequest) => {
    create(data, {
      onSuccess: () => { toast.success("Tạo người dùng thành công"); onSuccess(); },
      onError: () => toast.error("Tạo người dùng thất bại"),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="personalId" className="text-sm font-medium">
            Mã nhân viên <span className="text-red-500">*</span>
          </Label>
          <Input
            id="personalId"
            {...register("personalId", { required: true })}
            className={errors.personalId ? "border-red-400" : ""}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fullName" className="text-sm font-medium">Họ tên</Label>
          <Input id="fullName" {...register("fullName")} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="email" className="text-sm font-medium">Email</Label>
        <Input id="email" type="email" {...register("email")} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="phoneNumber" className="text-sm font-medium">Số điện thoại</Label>
        <Input id="phoneNumber" {...register("phoneNumber")} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password" className="text-sm font-medium">Mật khẩu tạm</Label>
        <Input id="password" type="password" {...register("password")} />
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Hủy</Button>
        <Button type="submit" disabled={isPending} className="bg-[#21409A] hover:bg-[#21409A]/90 text-white">
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Tạo tài khoản
        </Button>
      </div>
    </form>
  );
}

export default function UsersPage() {
  const [page, setPage] = useState(0);
  const [inputKeyword, setInputKeyword] = useState("");
  const [keyword, setKeyword] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const { users, totalElements, totalPages, isLoading, isError, refetch } = useUsers({
    keyword: keyword || undefined,
    page,
    size: 15,
  });

  const { mutate: deleteUser } = useDeleteUser();

  const handleSearch = () => { setKeyword(inputKeyword); setPage(0); };

  const handleDelete = (userId: string, name: string) => {
    if (!window.confirm(`Xóa người dùng "${name}"?`)) return;
    deleteUser(userId, {
      onSuccess: () => { toast.success("Đã xóa người dùng"); refetch(); },
      onError: () => toast.error("Xóa thất bại"),
    });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 md:text-3xl">Quản lý Người dùng</h1>
          <p className="mt-2 text-sm text-gray-500">
            Danh sách tài khoản trong hệ thống
          </p>
        </div>
        <Button
          id="btn-create-user"
          onClick={() => setShowCreate(true)}
          className="bg-[#21409A] hover:bg-[#21409A]/90 text-white shadow-sm"
        >
          <Plus className="mr-2 h-4 w-4" />
          Thêm người dùng mới
        </Button>
      </div>

      <Card className="border-gray-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-gray-900">
            <Users2 className="h-5 w-5 text-[#21409A]" />
            Danh sách
            <span className="rounded-full bg-[#21409A]/10 px-2 py-0.5 text-xs font-medium text-[#21409A]">
              {totalElements}
            </span>
          </CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                id="user-search"
                placeholder="Tìm kiếm..."
                value={inputKeyword}
                onChange={(e) => setInputKeyword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="pl-9 w-56"
              />
            </div>
            <Button variant="outline" size="sm" onClick={handleSearch}>Tìm</Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border border-gray-100">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead>Mã NV</TableHead>
                  <TableHead>Họ tên</TableHead>
                  <TableHead className="hidden md:table-cell">Email</TableHead>
                  <TableHead className="hidden sm:table-cell">Khoa/Bộ môn</TableHead>
                  <TableHead>Vai trò</TableHead>
                  <TableHead className="text-right">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading &&
                  Array.from({ length: 8 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6}>
                        <div className="h-4 w-full animate-pulse rounded bg-gray-100" />
                      </TableCell>
                    </TableRow>
                  ))}
                {isError && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-sm text-red-500">
                      Lỗi tải dữ liệu
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && users.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12">
                      <div className="flex flex-col items-center gap-2">
                        <Users2 className="h-10 w-10 text-gray-200" />
                        <p className="text-sm text-gray-400">Không có người dùng</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
                {users.map((u) => (
                  <TableRow key={u.id} className="hover:bg-gray-50">
                    <TableCell className="font-mono text-sm">{u.personalId}</TableCell>
                    <TableCell className="font-medium text-gray-900">{u.fullName || "—"}</TableCell>
                    <TableCell className="hidden text-sm text-gray-500 md:table-cell">
                      {u.email || "—"}
                    </TableCell>
                    <TableCell className="hidden text-sm text-gray-500 sm:table-cell">
                      {u.departmentName || "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {u.roles?.slice(0, 2).map((r) => (
                          <Badge
                            key={r.name}
                            variant="secondary"
                            className="text-xs bg-[#21409A]/8 text-[#21409A] border-0"
                          >
                            {getRoleLabel(r.name)}
                          </Badge>
                        ))}
                        {(u.roles?.length ?? 0) > 2 && (
                          <Badge variant="outline" className="text-xs">
                            +{(u.roles?.length ?? 0) - 2}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-500 hover:bg-red-50 hover:text-red-600 h-7"
                        onClick={() => handleDelete(u.id, u.fullName ?? u.personalId)}
                      >
                        Xóa
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 text-sm text-gray-500">
              <span>Trang {page + 1} / {totalPages}</span>
              <div className="flex gap-1">
                <Button
                  variant="outline" size="icon" className="h-8 w-8"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline" size="icon" className="h-8 w-8"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#21409A]">Tạo tài khoản mới</DialogTitle>
          </DialogHeader>
          <CreateUserForm
            onSuccess={() => setShowCreate(false)}
            onCancel={() => setShowCreate(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
