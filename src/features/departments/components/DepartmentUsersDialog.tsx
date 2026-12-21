import { DataTable, type ColumnDef } from "@/components/common/DataTable";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUsers } from "@/features/users/hooks/useUsers";
import { getRoleLabel } from "@/lib/roleUtils";
import type { DepartmentResponse } from "@/services/department.types";
import { ExternalLink, Users } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

interface DepartmentUsersDialogProps {
  department: DepartmentResponse | null;
  isOpen: boolean;
  onClose: () => void;
}

const PAGE_SIZE = 10;
type UserRow = ReturnType<typeof useUsers>["users"][number];

/** Nhân sự của một khoa — tìm và phân trang ở backend; trưởng đơn vị gắn nhãn cạnh tên. Nơi gọi đặt key = id khoa để đổi khoa là về trang đầu. */
export function DepartmentUsersDialog({ department, isOpen, onClose }: DepartmentUsersDialogProps) {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  // Trưởng đơn vị = người giữ vai trò Quản trị viên khoa (mỗi khoa 1 người, admin gán ở Quản lý người dùng)
  const headUserId = department?.headUserId ?? null;

  const {
    users = [],
    totalElements = 0,
    totalPages = 0,
    isLoading,
  } = useUsers({
    departmentId: department?.id,
    keyword: keyword || undefined,
    page,
    size: PAGE_SIZE,
    enabled: isOpen && !!department?.id,
  });

  const columns: ColumnDef<UserRow>[] = [
    {
      header: "STT",
      width: "w-12",
      align: "center",
      cell: (_u, idx) => <span className="text-slate-500">{page * PAGE_SIZE + idx + 1}</span>,
    },
    {
      header: "Mã nhân sự",
      width: "w-32",
      cell: (u) => <span className="font-mono text-sm text-slate-700">{u.personalId}</span>,
    },
    {
      header: "Họ và tên",
      cell: (u) => (
        <span className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
          {u.fullName}
          {u.id === headUserId && (
            <Badge variant="outline" className="border-blue-200 bg-blue-50 text-xs font-medium text-[#21409A]">
              Trưởng đơn vị
            </Badge>
          )}
        </span>
      ),
    },
    { header: "Email", cell: (u) => <span className="text-sm text-slate-600">{u.email || "—"}</span> },
    {
      header: "Vai trò",
      cell: (u) => (
        <div className="flex flex-wrap gap-1">
          {u.roles?.map((r) => (
            <Badge key={r.name} variant="secondary" className="bg-slate-100 text-xs font-normal text-slate-700">
              {getRoleLabel(r.name)}
            </Badge>
          ))}
        </div>
      ),
    },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[85vh] max-w-4xl flex-col overflow-hidden p-6">
        <DialogHeader className="border-b border-slate-100 pb-3">
          <DialogTitle className="pr-6 text-lg font-bold text-slate-900">
            Nhân sự · {department?.departmentName}
          </DialogTitle>
        </DialogHeader>

        <DataTableToolbar
          searchValue={keyword}
          onSearch={(term: string) => {
            setKeyword(term);
            setPage(0);
          }}
          searchPlaceholder="Tìm theo tên, mã, email..."
          className="py-3"
          actions={
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => {
                onClose();
                navigate(`/users?departmentId=${department?.id}`);
              }}
            >
              <ExternalLink className="h-4 w-4" />
              Quản lý người dùng
            </Button>
          }
        />

        <div className="min-h-0 flex-1 overflow-y-auto">
          <DataTable
            columns={columns}
            data={users}
            isLoading={isLoading}
            emptyIcon={Users}
            emptyMessage={keyword ? "Không có nhân sự phù hợp" : "Khoa chưa có nhân sự"}
            pagination={{ page, pageSize: PAGE_SIZE, totalElements, totalPages, onPageChange: setPage }}
          />
        </div>

        <DialogFooter className="border-t border-slate-100 pt-3">
          <Button variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
