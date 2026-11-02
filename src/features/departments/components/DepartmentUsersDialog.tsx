import { useState } from "react";
import {
  Users,
  Search,
  Loader2,
  Mail,
  Phone,
  Shield,
  ExternalLink,
  Building2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import { useUsers } from "@/features/users/hooks/useUsers";
import { getRoleLabel } from "@/lib/roleUtils";
import type { DepartmentResponse } from "@/services/department.types";
import { useNavigate } from "react-router-dom";

interface DepartmentUsersDialogProps {
  department: DepartmentResponse | null;
  isOpen: boolean;
  onClose: () => void;
}

export function DepartmentUsersDialog({
  department,
  isOpen,
  onClose,
}: DepartmentUsersDialogProps) {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");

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
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm theo tên, mã hoặc email nhân sự..."
              className="pl-8 h-8 text-xs"
            />
          </div>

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
                <TableHead className="w-12 text-center text-xs font-semibold text-slate-600">STT</TableHead>
                <TableHead className="w-36 text-xs font-semibold text-slate-600">Mã nhân sự</TableHead>
                <TableHead className="text-xs font-semibold text-slate-600">Họ và tên</TableHead>
                <TableHead className="text-xs font-semibold text-slate-600">Liên hệ</TableHead>
                <TableHead className="text-xs font-semibold text-slate-600">Vai trò / Chức danh</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-36 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
                      <Loader2 className="h-5 w-5 animate-spin text-[#21409A]" />
                      <span className="text-xs">Đang tải danh sách nhân sự...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-36 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <Users className="h-8 w-8 text-slate-300" />
                      <p className="text-xs font-medium text-slate-600">Khoa chưa có nhân sự nào</p>
                      <p className="text-[11px] text-slate-400">
                        {keyword ? "Không tìm thấy nhân sự phù hợp với từ khóa" : "Bạn có thể phân công nhân sự vào khoa này tại trang Người dùng"}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u, idx) => (
                  <TableRow key={u.id} className="hover:bg-slate-50/70 transition-colors">
                    <TableCell className="text-center text-xs font-medium text-slate-500">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="text-xs font-mono font-semibold text-slate-700">
                      {u.personalId}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-slate-900">
                      {u.fullName}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      <div className="space-y-0.5">
                        {u.email && (
                          <div className="flex items-center gap-1 text-[11px] text-slate-500">
                            <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                            <span className="truncate max-w-[180px]">{u.email}</span>
                          </div>
                        )}
                        {u.phoneNumber && (
                          <div className="flex items-center gap-1 text-[11px] text-slate-500">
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
                            className="bg-slate-100 text-slate-700 text-[10px] px-1.5 py-0 font-normal border-slate-200"
                          >
                            <Shield className="mr-0.5 h-2.5 w-2.5 text-slate-400" />
                            {getRoleLabel(r.name)}
                          </Badge>
                        ))}
                      </div>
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
