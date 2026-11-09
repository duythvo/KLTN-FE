import { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  FileJson,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Copy,
  Check,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { AuditLogDto } from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DataTable,
  DataTableToolbar,
  type DataTableColumn,
} from "@/components/common/DataTable";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(15);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [actionFilter, setActionFilter] = useState<string>("ALL");
  const [actorSearch, setActorSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await evaluationApi.getAuditLogs({
        actionType: actionFilter === "ALL" ? undefined : actionFilter,
        actorId: actorSearch.trim() || undefined,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        page,
        size: pageSize,
      });
      setLogs(res?.content || []);
      setTotalElements(res?.totalElements || 0);
      setTotalPages(res?.totalPages || 0);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể tải nhật ký kiểm toán"));
    } finally {
      setLoading(false);
    }
  }, [actionFilter, actorSearch, statusFilter, page, pageSize]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleResetFilters = () => {
    setActorSearch("");
    setActionFilter("ALL");
    setStatusFilter("ALL");
    setPage(0);
  };

  const handleCopyJson = () => {
    if (!selectedLog?.detailsJson) return;
    navigator.clipboard.writeText(selectedLog.detailsJson);
    setCopied(true);
    toast.success("Đã sao chép chi tiết JSON");
    setTimeout(() => setCopied(false), 2000);
  };

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case "IMPORT_MONTHLY_RATINGS":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "SUBMIT_EMULATION_DOSSIER":
        return "bg-purple-100 text-purple-800 border-purple-200";
      case "CREATE_PERIOD":
      case "UPDATE_PERIOD_STATUS":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      case "COUNCIL_APPRAISAL":
      case "COUNCIL_DECISION":
        return "bg-amber-100 text-amber-800 border-amber-200";
      case "VIEW_SENSITIVE_PII":
        return "bg-red-100 text-red-800 border-red-200";
      default:
        return "bg-slate-100 text-slate-800 border-slate-200";
    }
  };

  const formatJson = (raw?: string) => {
    if (!raw) return "{}";
    try {
      const parsed = JSON.parse(raw);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return raw;
    }
  };

  const columns: DataTableColumn<AuditLogDto>[] = [
    {
      id: "createdAt",
      header: "Thời gian",
      width: "160px",
      cell: (log) => (
        <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
          {log.createdAt ? new Date(log.createdAt).toLocaleString("vi-VN") : "—"}
        </span>
      ),
    },
    {
      id: "actorId",
      header: "Tài khoản (Actor)",
      width: "180px",
      cell: (log) => (
        <div className="flex items-center gap-1.5 font-medium text-slate-900">
          <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span className="truncate">{log.actorId}</span>
        </div>
      ),
    },
    {
      id: "actorRole",
      header: "Vai trò",
      width: "140px",
      cell: (log) => (
        <Badge variant="outline" className="text-xs font-medium text-slate-600">
          {log.actorRole || "—"}
        </Badge>
      ),
    },
    {
      id: "actionType",
      header: "Hành động",
      width: "200px",
      cell: (log) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border ${getActionBadgeColor(
            log.actionType
          )}`}
        >
          {log.actionType}
        </span>
      ),
    },
    {
      id: "targetEntity",
      header: "Tài nguyên tác động",
      cell: (log) => (
        <span
          className="text-xs font-mono text-slate-600 truncate max-w-[220px] block"
          title={`${log.targetEntityType}:${log.targetEntityId}`}
        >
          {log.targetEntityType
            ? `${log.targetEntityType}:${log.targetEntityId?.substring(0, 10)}...`
            : "—"}
        </span>
      ),
    },
    {
      id: "status",
      header: "Trạng thái",
      align: "center",
      width: "120px",
      cell: (log) =>
        log.status === "SUCCESS" ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
            <CheckCircle2 className="h-3 w-3" />
            SUCCESS
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
            <XCircle className="h-3 w-3" />
            FAILED
          </span>
        ),
    },
    {
      id: "actions",
      header: "Chi tiết",
      align: "right",
      width: "110px",
      cell: (log) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setSelectedLog(log)}
          className="h-8 text-xs gap-1 text-[#21409A] hover:bg-blue-50"
        >
          <Eye className="h-3.5 w-3.5" />
          Xem JSON
        </Button>
      ),
    },
  ];

  const isFiltered =
    Boolean(actorSearch.trim()) ||
    actionFilter !== "ALL" ||
    statusFilter !== "ALL";

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-blue-100 text-[#21409A] rounded-lg">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Nhật ký kiểm toán
            </h1>
          </div>
        </div>
      </div>

      {/* Unified DataTable */}
      <DataTable
        columns={columns}
        data={logs}
        keyExtractor={(item) => item.id}
        isLoading={loading}
        loadingText="Đang tải danh sách nhật ký kiểm toán..."
        emptyIcon={Clock}
        emptyTitle="Không tìm thấy bản ghi nhật ký kiểm toán"
        emptyDescription="Không có dữ liệu phù hợp với điều kiện tìm kiếm và bộ lọc hiện tại."
        toolbar={
          <DataTableToolbar
            searchPlaceholder="Tìm theo mã tài khoản (Actor ID)..."
            searchValue={actorSearch}
            onSearchChange={(val) => {
              setActorSearch(val);
              setPage(0);
            }}
            filters={
              <>
                <Select
                  value={actionFilter}
                  onValueChange={(val) => {
                    setActionFilter(val);
                    setPage(0);
                  }}
                >
                  <SelectTrigger className="h-9 w-[190px] text-xs bg-slate-50/50">
                    <SelectValue placeholder="Chọn hành động" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Tất cả hành động</SelectItem>
                    <SelectItem value="IMPORT_MONTHLY_RATINGS">IMPORT_MONTHLY_RATINGS</SelectItem>
                    <SelectItem value="SUBMIT_EMULATION_DOSSIER">SUBMIT_EMULATION_DOSSIER</SelectItem>
                    <SelectItem value="CREATE_PERIOD">CREATE_PERIOD</SelectItem>
                    <SelectItem value="UPDATE_PERIOD_STATUS">UPDATE_PERIOD_STATUS</SelectItem>
                    <SelectItem value="COUNCIL_APPRAISAL">COUNCIL_APPRAISAL</SelectItem>
                    <SelectItem value="COUNCIL_DECISION">COUNCIL_DECISION</SelectItem>
                    <SelectItem value="VIEW_SENSITIVE_PII">VIEW_SENSITIVE_PII</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={statusFilter}
                  onValueChange={(val) => {
                    setStatusFilter(val);
                    setPage(0);
                  }}
                >
                  <SelectTrigger className="h-9 w-[130px] text-xs bg-slate-50/50">
                    <SelectValue placeholder="Trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                    <SelectItem value="SUCCESS">SUCCESS</SelectItem>
                    <SelectItem value="FAILED">FAILED</SelectItem>
                  </SelectContent>
                </Select>
              </>
            }
            isFiltered={isFiltered}
            onResetFilters={handleResetFilters}
            onRefresh={fetchLogs}
            isRefreshing={loading}
          />
        }
        pagination={{
          page,
          pageSize,
          totalElements,
          totalPages,
          onPageChange: setPage,
          onPageSizeChange: (newPageSize) => {
            setPageSize(newPageSize);
            setPage(0);
          },
        }}
      />

      {/* JSON Details Dialog Modal */}
      <Dialog open={!!selectedLog} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base text-slate-900">
              <FileJson className="h-5 w-5 text-[#21409A]" />
              Chi tiết nhật ký kiểm toán
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              ID: {selectedLog?.id} | Hành động: {selectedLog?.actionType}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-400">Actor:</span>{" "}
                <span className="font-semibold text-slate-700">{selectedLog?.actorId}</span>
              </div>
              <div>
                <span className="text-slate-400">Role:</span>{" "}
                <span className="font-semibold text-slate-700">{selectedLog?.actorRole || "—"}</span>
              </div>
              <div>
                <span className="text-slate-400">Target:</span>{" "}
                <span className="font-semibold text-slate-700 truncate block">
                  {selectedLog?.targetEntityType}:{selectedLog?.targetEntityId}
                </span>
              </div>
              <div>
                <span className="text-slate-400">IP Address:</span>{" "}
                <span className="font-semibold text-slate-700">{selectedLog?.ipAddress || "127.0.0.1"}</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between pb-1">
                <span className="text-xs font-semibold text-slate-700">Dữ liệu chi tiết (JSON):</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleCopyJson}
                  className="h-6 text-xs gap-1 text-slate-500 hover:text-slate-900"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Đã chép" : "Sao chép"}
                </Button>
              </div>
              <pre className="p-3 bg-slate-900 text-emerald-400 rounded-lg text-xs font-mono overflow-x-auto max-h-60 border border-slate-800">
                {formatJson(selectedLog?.detailsJson)}
              </pre>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
