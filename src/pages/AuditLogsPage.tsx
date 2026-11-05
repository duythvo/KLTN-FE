import { useState, useEffect } from "react";
import {
  ShieldCheck,
  Search,
  RefreshCw,
  FileJson,
  Eye,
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
import { Input } from "@/components/ui/input";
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
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";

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

  useEffect(() => {
    fetchLogs();
  }, [actionFilter, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs();
  };

  const handleCopyJson = () => {
    if (!selectedLog?.detailsJson) return;
    navigator.clipboard.writeText(selectedLog.detailsJson);
    setCopied(true);
    toast.success("Đã sao chép chi tiết JSON vào clipboard");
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

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-100 text-[#21409A] rounded-lg">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Nhật ký kiểm toán hệ thống (Audit Logs)
              </h1>
              <p className="text-sm text-slate-500">
                Giám sát và truy vết các hành động quản trị, import dữ liệu và xét duyệt theo NĐ 13/2023/NĐ-CP
              </p>
            </div>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchLogs}
          disabled={loading}
          className="gap-2 self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </Button>
      </div>

      {/* Security notice alert banner */}
      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-amber-900">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
        <div className="text-xs sm:text-sm">
          <span className="font-semibold">Tuân thủ an toàn & bảo mật thông tin:</span>{" "}
          Nhật ký hệ thống được bảo vệ và tuyệt đối không hiển thị mật khẩu, số định danh CCCD hoặc dữ liệu PII dạng rõ.
          Mọi truy vấn và trích xuất dữ liệu đều được ghi lại.
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Tìm theo mã tài khoản / Actor (vd: admin, 010003002)..."
              value={actorSearch}
              onChange={(e) => setActorSearch(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Button type="submit" size="sm" variant="secondary" className="gap-1">
            Tìm
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Hành động:</span>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="h-9 w-[200px] text-xs">
                <SelectValue placeholder="Chọn hành động" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả hành động</SelectItem>
                <SelectItem value="IMPORT_MONTHLY_RATINGS">IMPORT_MONTHLY_RATINGS (Nạp Excel)</SelectItem>
                <SelectItem value="SUBMIT_EMULATION_DOSSIER">SUBMIT_EMULATION_DOSSIER (Nộp hồ sơ)</SelectItem>
                <SelectItem value="CREATE_PERIOD">CREATE_PERIOD (Tạo đợt)</SelectItem>
                <SelectItem value="UPDATE_PERIOD_STATUS">UPDATE_PERIOD_STATUS (Đổi trạng thái)</SelectItem>
                <SelectItem value="COUNCIL_APPRAISAL">COUNCIL_APPRAISAL (Thẩm định)</SelectItem>
                <SelectItem value="COUNCIL_DECISION">COUNCIL_DECISION (Quyết định)</SelectItem>
                <SelectItem value="VIEW_SENSITIVE_PII">VIEW_SENSITIVE_PII</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Trạng thái:</span>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-[130px] text-xs">
                <SelectValue placeholder="Trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả</SelectItem>
                <SelectItem value="SUCCESS">SUCCESS</SelectItem>
                <SelectItem value="FAILED">FAILED</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-700">
              <tr>
                <th className="py-3 px-4">Thời gian</th>
                <th className="py-3 px-4">Tài khoản (Actor)</th>
                <th className="py-3 px-4">Vai trò</th>
                <th className="py-3 px-4">Hành động</th>
                <th className="py-3 px-4">Tài nguyên tác động</th>
                <th className="py-3 px-4 text-center">Trạng thái</th>
                <th className="py-3 px-4 text-center">Chi tiết (JSON)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-[#21409A]" />
                    Đang tải danh sách nhật ký kiểm toán...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Clock className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                    Không tìm thấy bản ghi nhật ký kiểm toán nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500 font-mono">
                      {log.createdAt ? new Date(log.createdAt).toISOString() : "—"}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-slate-400" />
                      <span>{log.actorId}</span>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="text-xs font-medium text-slate-600">
                        {log.actorRole || "—"}
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border ${getActionBadgeColor(
                          log.actionType
                        )}`}
                      >
                        {log.actionType}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-600 truncate max-w-[200px]" title={`${log.targetEntityType}:${log.targetEntityId}`}>
                      {log.targetEntityType ? `${log.targetEntityType}:${log.targetEntityId?.substring(0, 8)}...` : "—"}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {log.status === "SUCCESS" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="h-3 w-3" />
                          SUCCESS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                          <XCircle className="h-3 w-3" />
                          FAILED
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedLog(log)}
                        className="h-7 text-xs gap-1 text-[#21409A] hover:bg-blue-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Xem JSON
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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
