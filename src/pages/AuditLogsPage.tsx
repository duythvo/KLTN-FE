import { useState, useEffect, useMemo } from "react";
import {
  ShieldCheck,
  RefreshCw,
  FileJson,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  AlertTriangle,
  Copy,
  Check,
} from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { AuditLogDto } from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/common/PageHeader";
import {
  DataTableCard,
  DataTableToolbar,
  DataTable,
  TableViewButton,
  type ColumnDef,
} from "@/components/common";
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
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionFilter, setActionFilter] = useState<string>("ALL");
  const [actorSearch, setActorSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await evaluationApi.getAuditLogs({
        actionType: actionFilter === "ALL" ? undefined : actionFilter,
        actorId: actorSearch.trim() || undefined,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        page: 0,
        size: 50,
      });
      setLogs(res?.content || []);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không thể tải nhật ký kiểm toán"));
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (term: string) => {
    setActorSearch(term);
  };

  useEffect(() => {
    fetchLogs();
  }, [actionFilter, statusFilter, actorSearch]);

  const handleResetFilters = () => {
    setActorSearch("");
    setActionFilter("ALL");
    setStatusFilter("ALL");
  };

  const hasActiveFilters = Boolean(
    actorSearch || actionFilter !== "ALL" || statusFilter !== "ALL"
  );

  const handleCopyJson = () => {
    if (!selectedLog?.detailsJson) return;
    navigator.clipboard.writeText(selectedLog.detailsJson);
    setCopied(true);
    toast.success(COMMON_UI_MESSAGES.auditDetailCopied);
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

  const columns: ColumnDef<AuditLogDto>[] = useMemo(
    () => [
      {
        header: "Thời gian",
        className: "whitespace-nowrap text-xs text-slate-500 font-mono w-44",
        cell: (log) =>
          log.createdAt ? new Date(log.createdAt).toISOString() : "—",
      },
      {
        header: "Tài khoản (Actor)",
        className: "min-w-[160px]",
        cell: (log) => (
          <div className="flex items-center gap-1.5 font-medium text-slate-900">
            <User className="h-3.5 w-3.5 text-slate-400" />
            <span>{log.actorId}</span>
          </div>
        ),
      },
      {
        header: "Vai trò",
        className: "w-36",
        cell: (log) => (
          <Badge variant="outline" className="text-xs font-medium text-slate-600">
            {log.actorRole || "—"}
          </Badge>
        ),
      },
      {
        header: "Hành động",
        className: "w-48",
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
        header: "Tài nguyên tác động",
        className: "text-xs font-mono text-slate-600 truncate max-w-[200px]",
        cell: (log) => (
          <span title={`${log.targetEntityType}:${log.targetEntityId}`}>
            {log.targetEntityType
              ? `${log.targetEntityType}:${log.targetEntityId?.substring(0, 8)}...`
              : "—"}
          </span>
        ),
      },
      {
        header: "Trạng thái",
        className: "w-28 text-left whitespace-nowrap",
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
        header: "Chi tiết",
        className: "w-24 text-center pr-3",
        cell: (log) => (
          <div className="flex justify-center" onClick={(e) => e.stopPropagation()}>
            <TableViewButton
              title="Xem chi tiết JSON"
              onClick={() => setSelectedLog(log)}
            />
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        breadcrumbs={[
          { label: "Quản trị Hệ thống" },
          { label: "Nhật ký kiểm toán" },
        ]}
        title="Nhật ký kiểm toán hệ thống"
        actions={
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchLogs}
            disabled={loading}
            className="h-8 text-xs text-slate-600 hover:text-[#21409A] gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[#21409A]" : ""}`} />
            Làm mới
          </Button>
        }
      />

      {/* Security notice alert banner */}
      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-amber-900">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
        <div className="text-xs sm:text-sm">
          <span className="font-semibold">Tuân thủ an toàn & bảo mật thông tin:</span>{" "}
          Nhật ký hệ thống được bảo vệ và tuyệt đối không hiển thị mật khẩu, số định danh CCCD hoặc dữ liệu PII dạng rõ.
        </div>
      </div>

      {/* ── DataTable Card ── */}
      <DataTableCard
        title="Nhật ký kiểm toán"
        icon={ShieldCheck}
        totalCount={logs.length}
      >
        <DataTableToolbar
          searchPlaceholder="Tìm theo mã tài khoản / Actor (vd: admin, 010003002)..."
          searchValue={actorSearch}
          onSearch={handleSearch}
          onReset={handleResetFilters}
          hasActiveFilters={hasActiveFilters}
          filters={
            <>
              {/* Hành động */}
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="h-9 w-48 text-xs bg-white">
                  <SelectValue placeholder="Chọn hành động" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">Tất cả hành động</SelectItem>
                  <SelectItem value="IMPORT_MONTHLY_RATINGS" className="text-xs">IMPORT_MONTHLY_RATINGS (Nạp Excel)</SelectItem>
                  <SelectItem value="SUBMIT_EMULATION_DOSSIER" className="text-xs">SUBMIT_EMULATION_DOSSIER (Nộp hồ sơ)</SelectItem>
                  <SelectItem value="CREATE_PERIOD" className="text-xs">CREATE_PERIOD (Tạo đợt)</SelectItem>
                  <SelectItem value="UPDATE_PERIOD_STATUS" className="text-xs">UPDATE_PERIOD_STATUS (Đổi trạng thái)</SelectItem>
                  <SelectItem value="COUNCIL_APPRAISAL" className="text-xs">COUNCIL_APPRAISAL (Thẩm định)</SelectItem>
                  <SelectItem value="COUNCIL_DECISION" className="text-xs">COUNCIL_DECISION (Quyết định)</SelectItem>
                  <SelectItem value="VIEW_SENSITIVE_PII" className="text-xs">VIEW_SENSITIVE_PII</SelectItem>
                </SelectContent>
              </Select>

              {/* Trạng thái */}
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-32 text-xs bg-white">
                  <SelectValue placeholder="Trạng thái" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">Tất cả</SelectItem>
                  <SelectItem value="SUCCESS" className="text-xs">SUCCESS</SelectItem>
                  <SelectItem value="FAILED" className="text-xs">FAILED</SelectItem>
                </SelectContent>
              </Select>
            </>
          }
        />

        <DataTable
          columns={columns}
          data={logs}
          keyExtractor={(log) => log.id}
          isLoading={loading}
          emptyMessage="Không tìm thấy bản ghi nhật ký kiểm toán nào"
          emptyIcon={Clock}
        />
      </DataTableCard>

      {/* JSON Details Dialog Modal */}
      <Dialog open={!!selectedLog} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base text-slate-900">
              <FileJson className="h-5 w-5 text-[#21409A]" />
              Chi tiết nhật ký kiểm toán (Audit Metadata)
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
                <span className="font-semibold text-slate-700">{selectedLog?.targetEntityType}:{selectedLog?.targetEntityId}</span>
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
