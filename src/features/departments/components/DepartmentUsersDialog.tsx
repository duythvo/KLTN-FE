import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
Dialog,
DialogContent,
DialogFooter,
DialogHeader,
DialogTitle,
} from "@/components/ui/dialog";
import {
Table,
TableBody,
TableCell,
TableHead,
TableHeader,
TableRow,
} from "@/components/ui/table";
import { useUsers } from "@/features/users/hooks/useUsers";
import { getRoleLabel } from "@/lib/roleUtils";
import type { DepartmentResponse } from "@/services/department.types";
import {
Building2,
Crown,
ExternalLink,
Loader2,
Mail,
Phone,
Shield,
Users
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { departmentApi } from "@/features/departments/api";
import { getErrorMessage } from "@/lib/utils";

interface DepartmentUsersDialogProps {
  department: DepartmentResponse | null;
  isOpen: boolean;
  onClose: () => void;
  /** Gọi lại sau khi đổi trưởng đơn vị để trang cha tải lại danh sách đơn vị. */
  onHeadChanged?: () => void;
}

/** Chỉ quản trị / Phòng TC-HC gán trưởng đơn vị (khớp quyền PUT /api/departments/{id}/head). */
const HEAD_MANAGERS = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "ADMIN_TCHC"];

export function DepartmentUsersDialog({
  department,
  isOpen,
  onClose,
  onHeadChanged,
}: DepartmentUsersDialogProps) {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");
  const { user } = useAuth();
  const canManageHead = !!user?.roles?.some((r) => HEAD_MANAGERS.includes(r.name));
  const [headUserId, setHeadUserId] = useState<string | null>(department?.headUserId ?? null);
  const [savingHead, setSavingHead] = useState(false);
  // Đồng bộ khi mở hộp thoại cho đơn vị khác
  const [shownDeptId, setShownDeptId] = useState(department?.id);
  if (department?.id !== shownDeptId) {
    setShownDeptId(department?.id);
    setHeadUserId(department?.headUserId ?? null);
  }

  const changeHead = async (userId: string | null) => {
    if (!department) return;
    setSavingHead(true);
    try {
      const res = await departmentApi.setHead(department.id, userId);
      setHeadUserId(res.data.result.headUserId ?? null);
      toast.success(userId ? "Đã gán trưởng đơn vị" : "Đã bỏ trưởng đơn vị");
      onHeadChanged?.();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không cập nhật được trưởng đơn vị"));
    } finally {
      setSavingHead(false);
    }
  };

  const { users = [], totalElements = 0, isLoading } = useUsers({
    departmentId: department?.id,
    keyword: keyword || undefined,
    size: 50,
    enabled: isOpen && !!department?.id,
  });

  const handleNavigateToUsers = () => {
    onClose();
    navigate(`/users?departmentId=${department?.id}`);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="pb-3 border-b border-slate-100">
          <div className="flex items-center justify-between gap-3 pr-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#21409A]/10 text-[#21409A]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">
                  Danh sách nhân sự • {department?.departmentName}
                </DialogTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Mã khoa: <strong className="text-[#21409A]">{department?.departmentCode}</strong> • Tổng cộng: {totalElements} nhân sự
                </p>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Search Input */}
        <div className="py-3 flex items-center justify-between gap-3">
          <DataTableToolbar searchValue={keyword} onSearchChange={value => setKeyword(value)} searchPlaceholder="Tìm theo tên, mã hoặc email nhân sự..." className="flex-1 max-w-sm" />

          <Button
            variant="outline"
            size="sm"
            onClick={handleNavigateToUsers}
            className="text-xs gap-1.5 text-[#21409A] hover:bg-blue-50 border-blue-200"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Mở trang Quản lý Người dùng
          </Button>
        </div>

        {/* Users Table */}
        <div className="flex-1 overflow-y-auto no-scrollbar scroll-smooth rounded-lg border border-slate-200">
          <Table>
            <TableHeader className="bg-slate-50 sticky top-0 z-10">
              <TableRow>
                <TableHead className="w-12 text-center text-sm font-semibold text-slate-600">STT</TableHead>
                <TableHead className="w-36 text-sm font-semibold text-slate-600">Mã nhân sự</TableHead>
                <TableHead className="text-sm font-semibold text-slate-600">Họ và tên</TableHead>
                <TableHead className="text-sm font-semibold text-slate-600">Liên hệ</TableHead>
                <TableHead className="text-sm font-semibold text-slate-600">Vai trò / Chức danh</TableHead>
                <TableHead className="w-44 text-sm font-semibold text-slate-600">Trưởng đơn vị</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
                      <Loader2 className="h-5 w-5 animate-spin text-[#21409A]" />
                      <span className="text-xs">Đang tải danh sách nhân sự...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <Users className="h-8 w-8 text-slate-300" />
                      <p className="text-xs font-medium text-slate-600">Khoa chưa có nhân sự nào</p>
                      <p className="text-xs text-slate-400">
                        {keyword ? "Không tìm thấy nhân sự phù hợp với từ khóa" : "Bạn có thể phân công nhân sự vào khoa này tại trang Người dùng"}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u, idx) => (
                  <TableRow key={u.id} className="hover:bg-slate-50/70 transition-colors">
                    <TableCell className="text-center text-sm font-medium text-slate-500">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="text-sm font-mono font-semibold text-slate-700">
                      {u.personalId}
                    </TableCell>
                    <TableCell className="text-sm font-medium text-slate-900">
                      {u.fullName}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      <div className="space-y-0.5">
                        {u.email && (
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                            <span className="truncate max-w-[180px]">{u.email}</span>
                          </div>
                        )}
                        {u.phoneNumber && (
                          <div className="flex items-center gap-1 text-xs text-slate-500">
                            <Phone className="h-3 w-3 shrink-0 text-slate-400" />
                            <span>{u.phoneNumber}</span>
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {u.roles?.map((r) => (
                          <Badge
                            key={r.name}
                            variant="secondary"
                            className="bg-slate-100 text-slate-700 text-xs px-1.5 py-0 font-normal border-slate-200"
                          >
                            <Shield className="mr-0.5 h-2.5 w-2.5 text-slate-400" />
                            {getRoleLabel(r.name)}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      {u.id === headUserId ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge className="gap-1 bg-[#21409A] text-xs text-white">
                            <Crown className="h-3 w-3" />
                            Trưởng đơn vị
                          </Badge>
                          {canManageHead && (
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-slate-500" disabled={savingHead}
                              onClick={() => void changeHead(null)}>
                              Bỏ
                            </Button>
                          )}
                        </div>
                      ) : canManageHead && u.isActive ? (
                        <Button variant="outline" size="sm" className="h-7 text-xs" disabled={savingHead}
                          onClick={() => void changeHead(u.id)}>
                          Đặt làm trưởng đơn vị
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-between sm:justify-between">
          <span className="text-xs text-slate-500">
            Hiển thị <strong>{users.length}</strong> nhân sự
          </span>
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
