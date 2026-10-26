import { useState } from "react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import {
  FileText,
  Plus,
  Search,
  Send,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMyInnovations } from "../hooks/useMyInnovations";
import { useSubmitInnovation, useDeleteInnovation } from "../hooks/useInnovationMutations";
import { InnovationStatusBadge } from "./InnovationStatusBadge";
import { Pagination } from "@/components/common/Pagination";
import { toast } from "sonner";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "DRAFT", label: "Nháp" },
  { value: "SUBMITTED", label: "Đã nộp" },
  { value: "PENDING_KHOA_REVIEW", label: "Chờ HĐ Khoa" },
  { value: "KHOA_APPROVED", label: "HĐ Khoa duyệt" },
  { value: "KHOA_REJECTED", label: "HĐ Khoa từ chối" },
  { value: "PENDING_TRUONG_REVIEW", label: "Chờ HĐ Trường" },
  { value: "TRUONG_APPROVED", label: "HĐ Trường duyệt" },
  { value: "FINAL_APPROVED", label: "Phê duyệt cuối" },
];

interface InnovationListProps {
  onCreateClick?: () => void;
  onRowClick?: (id: string) => void;
}

export function InnovationList({ onCreateClick, onRowClick }: InnovationListProps) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState("");
  const [inputKeyword, setInputKeyword] = useState("");
  const [status, setStatus] = useState("");

  const { innovations, totalElements, totalPages, isLoading, isFetching, isPlaceholderData, isError, error, refetch } =
    useMyInnovations({ page, size: pageSize, keyword: keyword || undefined, status: status || undefined });

  const { mutate: submit, isPending: isSubmitting } = useSubmitInnovation();
  const { mutate: deleteInnovation, isPending: isDeleting } = useDeleteInnovation();

  const handleSearch = () => {
    setKeyword(inputKeyword);
    setPage(0);
  };

  const handleSubmit = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    submit(id, {
      onSuccess: () => toast.success("Đã nộp sáng kiến thành công"),
      onError: () => toast.error("Nộp sáng kiến thất bại"),
    });
  };

  const handleDelete = (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(`Bạn có chắc chắn muốn xóa bản nháp sáng kiến "${name}"?`)) {
      deleteInnovation(id, {
        onSuccess: () => toast.success(`Đã xóa sáng kiến "${name}" thành công`),
        onError: (err: any) =>
          toast.error(err.response?.data?.message || "Xóa sáng kiến thất bại"),
      });
    }
  };

  return (
    <Card className="border-gray-200 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="flex items-center gap-2 text-lg font-semibold text-gray-900">
          <FileText className="h-5 w-5 text-[#21409A]" />
          Sáng kiến của tôi
          <span className="ml-1 rounded-full bg-[#21409A]/10 px-2 py-0.5 text-xs font-medium text-[#21409A]">
            {totalElements}
          </span>
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-8 w-8 text-gray-400 hover:text-[#21409A]"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin text-[#21409A]" : ""}`} />
          </Button>
          {onCreateClick && (
            <Button
              id="btn-create-innovation"
              onClick={onCreateClick}
              className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
              size="sm"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Tạo sáng kiến
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              id="innovation-search"
              placeholder="Tìm kiếm sáng kiến..."
              value={inputKeyword}
              onChange={(e) => setInputKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="pl-9"
            />
          </div>
          <Select value={status} onValueChange={(v: string) => { setStatus(v); setPage(0); }}>
            <SelectTrigger id="innovation-status-filter" className="w-48">
              <SelectValue placeholder="Trạng thái" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleSearch} variant="outline" size="sm">
            <Search className="mr-1.5 h-4 w-4" />
            Tìm
          </Button>
        </div>

        {/* Table */}
        <div className={`overflow-x-auto rounded-lg border border-gray-100 ${isPlaceholderData ? "opacity-60" : ""}`}>
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="font-semibold text-gray-700">Tên sáng kiến</TableHead>
                <TableHead className="font-semibold text-gray-700">Trạng thái</TableHead>
                <TableHead className="hidden font-semibold text-gray-700 sm:table-cell">
                  Ngày tạo
                </TableHead>
                <TableHead className="text-right font-semibold text-gray-700">Hành động</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={4}>
                      <div className="h-4 w-full animate-pulse rounded bg-gray-100" />
                    </TableCell>
                  </TableRow>
                ))
              )}
              {isError && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-sm text-red-500">
                    Lỗi tải dữ liệu: {error instanceof Error ? error.message : "Lỗi không xác định"}
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && !isError && innovations.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <FileText className="h-10 w-10 text-gray-200" />
                      <p className="text-sm text-gray-400">Chưa có sáng kiến nào</p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
              {innovations.map((item) => (
                <TableRow
                  key={item.id}
                  className="cursor-pointer hover:bg-[#21409A]/4 transition-colors"
                  onClick={() => onRowClick?.(item.id)}
                >
                  <TableCell className="max-w-xs font-medium text-gray-900 truncate">
                    {item.innovationName}
                  </TableCell>
                  <TableCell>
                    <InnovationStatusBadge status={item.status} />
                  </TableCell>
                  <TableCell className="hidden text-sm text-gray-500 sm:table-cell">
                    {item.createdAt
                      ? format(new Date(item.createdAt), "dd/MM/yyyy", { locale: vi })
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {item.status === "DRAFT" && (
                        <>
                          <Button
                            id={`btn-submit-${item.id}`}
                            size="sm"
                            variant="outline"
                            onClick={(e) => handleSubmit(item.id, e)}
                            disabled={isSubmitting || isDeleting}
                            className="border-[#21409A] text-[#21409A] hover:bg-[#21409A] hover:text-white"
                          >
                            {isSubmitting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Send className="h-3.5 w-3.5 mr-1" />
                            )}
                            Nộp
                          </Button>
                          <Button
                            id={`btn-delete-${item.id}`}
                            size="icon"
                            variant="ghost"
                            onClick={(e) => handleDelete(item.id, item.innovationName, e)}
                            disabled={isSubmitting || isDeleting}
                            className="h-8 w-8 text-gray-400 hover:text-red-600 hover:bg-red-50"
                            title="Xóa bản nháp sáng kiến"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <Pagination
          page={page}
          pageSize={pageSize}
          totalElements={totalElements}
          totalPages={totalPages}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          disabled={isLoading}
        />
      </CardContent>
    </Card>
  );
}
