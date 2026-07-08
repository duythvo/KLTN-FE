import { useState } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Search, Filter } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

// ─── Mock data ────────────────────────────────────────────────────────────────

type StatusType = "Đã phê duyệt" | "Đang chờ" | "Đã từ chối" | "Bản nháp";

interface Initiative {
  id: string;
  title: string;
  author: string;
  department: string;
  submittedAt: string;
  status: StatusType;
}

const MOCK_INITIATIVES: Initiative[] = [
  { id: "SK-001", title: "Ứng dụng AI vào quản lý sinh viên", author: "Nguyễn Văn An", department: "CNTT", submittedAt: "10/06/2025", status: "Đã phê duyệt" },
  { id: "SK-002", title: "Cải tiến quy trình đăng ký học phần trực tuyến", author: "Trần Thị Bình", department: "CNTT", submittedAt: "12/06/2025", status: "Đang chờ" },
  { id: "SK-003", title: "Hệ thống giám sát phòng học thông minh", author: "Lê Minh Công", department: "Điện - Điện tử", submittedAt: "14/06/2025", status: "Đã phê duyệt" },
  { id: "SK-004", title: "Mô hình học tập theo nhóm kết hợp trực tuyến", author: "Phạm Thu Dung", department: "Sư phạm", submittedAt: "15/06/2025", status: "Đã từ chối" },
  { id: "SK-005", title: "Nâng cao kỹ năng mềm cho sinh viên năm nhất", author: "Hoàng Văn Đức", department: "Quản trị KD", submittedAt: "17/06/2025", status: "Đang chờ" },
  { id: "SK-006", title: "Ứng dụng AR/VR trong đào tạo kỹ thuật", author: "Vũ Thị Lan", department: "Cơ khí", submittedAt: "18/06/2025", status: "Đã phê duyệt" },
  { id: "SK-007", title: "Thiết kế phòng lab thực hành tiết kiệm năng lượng", author: "Đặng Quốc Mạnh", department: "Điện - Điện tử", submittedAt: "20/06/2025", status: "Bản nháp" },
  { id: "SK-008", title: "Nền tảng chia sẻ tài liệu học tập nội bộ", author: "Ngô Thị Ngọc", department: "CNTT", submittedAt: "21/06/2025", status: "Đang chờ" },
  { id: "SK-009", title: "Phần mềm đánh giá năng lực giảng viên", author: "Bùi Anh Phát", department: "Quản lý GD", submittedAt: "22/06/2025", status: "Đã phê duyệt" },
  { id: "SK-010", title: "Mô hình mentorship kết nối cựu sinh viên", author: "Trương Thị Quyên", department: "Quản trị KD", submittedAt: "23/06/2025", status: "Bản nháp" },
  { id: "SK-011", title: "Tối ưu hóa lịch giảng dạy bằng thuật toán", author: "Lý Văn Sơn", department: "Toán học", submittedAt: "24/06/2025", status: "Đã phê duyệt" },
  { id: "SK-012", title: "Chương trình trao đổi sinh viên quốc tế mở rộng", author: "Mai Thị Thảo", department: "Ngoại ngữ", submittedAt: "25/06/2025", status: "Đang chờ" },
  { id: "SK-013", title: "Xây dựng thư viện số đa phương tiện", author: "Phan Minh Tuấn", department: "Thư viện", submittedAt: "26/06/2025", status: "Đã phê duyệt" },
  { id: "SK-014", title: "Hệ thống phản hồi ý kiến sinh viên real-time", author: "Cao Thị Uyên", department: "CNTT", submittedAt: "27/06/2025", status: "Đã từ chối" },
  { id: "SK-015", title: "Ứng dụng IoT quản lý thiết bị phòng học", author: "Trần Hữu Vinh", department: "Điện - Điện tử", submittedAt: "28/06/2025", status: "Đang chờ" },
  { id: "SK-016", title: "Phát triển kỹ năng khởi nghiệp cho sinh viên", author: "Đinh Thị Xuân", department: "Quản trị KD", submittedAt: "29/06/2025", status: "Đã phê duyệt" },
  { id: "SK-017", title: "Mô hình đánh giá sáng tạo trong học tập", author: "Hồ Văn Yên", department: "Sư phạm", submittedAt: "30/06/2025", status: "Bản nháp" },
  { id: "SK-018", title: "Cơ sở dữ liệu quản lý nghiên cứu khoa học", author: "Nguyễn Thị Zoe", department: "Toán học", submittedAt: "01/07/2025", status: "Đang chờ" },
];

// ─── Status badge variant map ─────────────────────────────────────────────────

const STATUS_CLASSES: Record<StatusType, string> = {
  "Đã phê duyệt": "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
  "Đang chờ":     "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100",
  "Đã từ chối":   "bg-red-50 text-red-600 border-red-200 hover:bg-red-100",
  "Bản nháp":     "bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200",
};

const STATUS_DOTS: Record<StatusType, string> = {
  "Đã phê duyệt": "bg-emerald-500",
  "Đang chờ":     "bg-amber-400",
  "Đã từ chối":   "bg-red-500",
  "Bản nháp":     "bg-gray-400",
};

function StatusBadge({ status }: { status: StatusType }) {
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", STATUS_CLASSES[status])}>
      <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOTS[status])} />
      {status}
    </Badge>
  );
}

// ─── Pagination ───────────────────────────────────────────────────────────────

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (size: number) => void;
}

function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }: PaginationProps) {
  const totalPages = Math.ceil(total / pageSize);
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
    .reduce<(number | "...")[]>((acc, p, i, arr) => {
      if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push("...");
      acc.push(p);
      return acc;
    }, []);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-3.5">
      <div className="flex items-center gap-3 text-sm text-gray-500">
        <span>Hiển thị <strong className="text-gray-700">{from}–{to}</strong> / {total} bản ghi</span>
        <select
          id="page-size-select"
          value={pageSize}
          onChange={(e) => { onPageSizeChange(Number(e.target.value)); onPageChange(1); }}
          className="rounded-md border border-gray-200 bg-white px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-[#21409A]/30"
        >
          {[5, 10, 20].map((s) => <option key={s} value={s}>{s} / trang</option>)}
        </select>
      </div>

      <div className="flex items-center gap-1">
        <Button id="page-first" variant="ghost" size="icon" className="h-8 w-8 text-gray-500" onClick={() => onPageChange(1)} disabled={page === 1}>
          <ChevronsLeft className="h-4 w-4" />
        </Button>
        <Button id="page-prev" variant="ghost" size="icon" className="h-8 w-8 text-gray-500" onClick={() => onPageChange(page - 1)} disabled={page === 1}>
          <ChevronLeft className="h-4 w-4" />
        </Button>

        {pages.map((p, idx) =>
          p === "..." ? (
            <span key={`el-${idx}`} className="px-1 text-xs text-gray-400">…</span>
          ) : (
            <Button
              key={p}
              id={`page-num-${p}`}
              variant={page === p ? "default" : "ghost"}
              size="icon"
              className={cn(
                "h-8 w-8 text-xs",
                page === p
                  ? "bg-[#21409A] text-white hover:bg-[#1a3480]"
                  : "text-gray-600 hover:bg-gray-100"
              )}
              onClick={() => onPageChange(p as number)}
            >
              {p}
            </Button>
          )
        )}

        <Button id="page-next" variant="ghost" size="icon" className="h-8 w-8 text-gray-500" onClick={() => onPageChange(page + 1)} disabled={page === totalPages}>
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button id="page-last" variant="ghost" size="icon" className="h-8 w-8 text-gray-500" onClick={() => onPageChange(totalPages)} disabled={page === totalPages}>
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function InitiativesTable() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tất cả");

  const STATUS_OPTIONS = ["Tất cả", "Đã phê duyệt", "Đang chờ", "Đã từ chối", "Bản nháp"];

  const filtered = MOCK_INITIATIVES.filter((item) => {
    const matchSearch = [item.title, item.author, item.id]
      .some((f) => f.toLowerCase().includes(search.toLowerCase()));
    const matchStatus = statusFilter === "Tất cả" || item.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <Card className="border-gray-200 shadow-sm">
      {/* Toolbar */}
      <CardHeader className="border-b border-gray-100 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base text-gray-900">Danh sách sáng kiến</CardTitle>
            <CardDescription>{filtered.length} kết quả</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <Input
                id="initiative-search"
                type="search"
                placeholder="Tìm kiếm sáng kiến…"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="h-8 w-52 pl-8 text-xs focus-visible:ring-[#21409A]/30"
              />
            </div>
            {/* Status filter */}
            <div className="flex items-center gap-1">
              <Filter className="h-3.5 w-3.5 text-gray-400" />
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className="h-8 rounded-md border border-gray-200 bg-gray-50 pl-2 pr-6 text-xs focus:outline-none focus:ring-2 focus:ring-[#21409A]/30"
              >
                {STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
        </div>
      </CardHeader>

      {/* shadcn Table */}
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#F4F6FB] hover:bg-[#F4F6FB]">
              <TableHead className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-gray-500">Mã SK</TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-wider text-gray-500">Tiêu đề</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-gray-500">Tác giả</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-gray-500">Khoa / Phòng</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-gray-500">Ngày nộp</TableHead>
              <TableHead className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-gray-500">Trạng thái</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-sm text-gray-400">
                  Không tìm thấy kết quả phù hợp
                </TableCell>
              </TableRow>
            ) : (
              paginated.map((item, idx) => (
                <TableRow key={item.id} className={cn(idx % 2 !== 0 && "bg-gray-50/60")}>
                  <TableCell>
                    <span className="rounded bg-[#21409A]/8 px-2 py-0.5 font-mono text-xs font-medium text-[#21409A]">
                      {item.id}
                    </span>
                  </TableCell>
                  <TableCell>
                    <p className="line-clamp-2 max-w-xs font-medium text-gray-800 leading-snug">
                      {item.title}
                    </p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-gray-600">{item.author}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="whitespace-nowrap text-xs">{item.department}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-gray-500">{item.submittedAt}</TableCell>
                  <TableCell>
                    <StatusBadge status={item.status} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination */}
        <Pagination
          page={page}
          pageSize={pageSize}
          total={filtered.length}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </CardContent>
    </Card>
  );
}
