import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, Check, Medal, Pencil, Plus, Trash2, TrendingUp, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { SectionHeader } from "@/components/common/SectionHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { departmentApi } from "@/features/departments/api";
import {
  HISTORY_STATUS_LABEL, UNIT_HISTORY_SECTIONS, achievementApi, decisionText, formatDecisionDate,
  type HistoryItem, type HistoryKind, type HistoryStatus, type ReviewHistoryItem,
} from "@/features/evaluation/history";
import { getErrorMessage } from "@/lib/utils";

const KIND_LABEL: Record<HistoryKind, string> = { RATING: "Xếp loại", TITLE: "Danh hiệu", AWARD: "Khen thưởng" };
const ICONS: Record<HistoryKind, typeof Award> = { RATING: TrendingUp, TITLE: Medal, AWARD: Award };
const ADMIN_ROLES = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "ADMIN_TCHC"];
const LEADER_ROLES = ["TRUONG_KHOA", "TRUONG_DON_VI"];
const EMPTY = { academicYear: "", content: "", decisionNumber: "", decisionDate: "", issuingAuthority: "" };
const STATUS_STYLE: Record<HistoryStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
  VERIFIED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-800 ring-red-200",
};

function StatusBadge({ item }: { item: HistoryItem }) {
  const s = item.status ?? "PENDING";
  return (
    <span title={s === "REJECTED" && item.reviewNote ? `Lý do: ${item.reviewNote}` : undefined}
      className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${STATUS_STYLE[s]}`}>
      {item.source === "SYSTEM" ? "Hệ thống ghi nhận" : HISTORY_STATUS_LABEL[s]}
    </span>
  );
}

/**
 * Lịch sử thi đua đơn vị (PHASE-09 Giai đoạn 1b / 5).
 * - Phòng TC-HC xác thực / từ chối mọi lịch sử cá nhân (quyết định 2026-11-21); lãnh đạo đơn vị chỉ xem.
 * - Lãnh đạo / thư ký / QTV Khoa nhập lịch sử tập thể của đơn vị (Phòng TC-HC xác thực).
 */
/** TC-HC: xem hàng chờ xác thực của mọi đơn vị. */
const ALL = "ALL";

export default function UnitHistoryPage() {
  const { user } = useAuth();
  const roles = useMemo(() => (user?.roles ?? []).map((r) => r.name), [user]);
  const isAdmin = roles.some((r) => ADMIN_ROLES.includes(r));
  const canSeeStaffHistory = isAdmin || roles.some((r) => LEADER_ROLES.includes(r));

  const departments = useQuery({
    queryKey: ["departments", "all"],
    queryFn: async () => (await departmentApi.getAll({ size: 500 })).data.result.content ?? [],
  });
  const [departmentId, setDepartmentId] = useState("");
  useEffect(() => {
    if (departmentId || !departments.data) return;
    const own = departments.data.find((d) => d.departmentName === user?.departmentName);
    const initial = isAdmin ? ALL : own?.id;
    if (initial) setDepartmentId(initial); // eslint-disable-line react-hooks/set-state-in-effect
  }, [departments.data, departmentId, isAdmin, user?.departmentName]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <PageHeader breadcrumbs={[{ label: "Đơn vị" }, { label: "Lịch sử thi đua đơn vị" }]} title="Lịch sử thi đua đơn vị" />

      {isAdmin ? (
        <div className="max-w-sm">
          <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="dept-select">Đơn vị</label>
          <Select value={departmentId} onValueChange={setDepartmentId}>
            <SelectTrigger id="dept-select"><SelectValue placeholder="Chọn đơn vị" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tất cả đơn vị</SelectItem>
              {(departments.data ?? []).map((d) => <SelectItem key={d.id} value={d.id}>{d.departmentName}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <p className="text-sm text-slate-600">Đơn vị: <span className="font-semibold text-slate-900">{user?.departmentName ?? "—"}</span></p>
      )}

      {departments.isError && <p role="alert" className="text-sm text-red-700">Không tải được danh sách đơn vị.</p>}
      {!departmentId ? (
        !departments.isPending && <p className="text-sm text-slate-500">Tài khoản chưa được gán đơn vị.</p>
      ) : (
        <Tabs defaultValue={canSeeStaffHistory ? "review" : "unit"}>
          <TabsList>
            {canSeeStaffHistory && <TabsTrigger value="review">{isAdmin ? "Duyệt lịch sử cán bộ" : "Lịch sử cán bộ (TC-HC xác thực)"}</TabsTrigger>}
            <TabsTrigger value="unit">Lịch sử tập thể</TabsTrigger>
          </TabsList>
          {canSeeStaffHistory && (
            <TabsContent value="review" className="mt-4">
              <ReviewTab departmentId={isAdmin && departmentId !== ALL ? departmentId : undefined} readOnly={!isAdmin} />
            </TabsContent>
          )}
          <TabsContent value="unit" className="mt-4 space-y-6">
            <p className="text-xs text-slate-500">
              Lịch sử tập thể do lãnh đạo / thư ký đơn vị nhập; Phòng TC-HC xác thực. Dòng chưa xác thực vẫn được lưu và sử dụng.
            </p>
            {departmentId === ALL ? (
              <p className="text-sm text-slate-500">Chọn một đơn vị để xem và xác thực lịch sử tập thể.</p>
            ) : UNIT_HISTORY_SECTIONS.map((section) => (
              <UnitSection key={section.kind} section={section} departmentId={departmentId} />
            ))}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function ReviewTab({ departmentId, readOnly }: { departmentId?: string; readOnly?: boolean }) {
  const cache = useQueryClient();
  const [status, setStatus] = useState<HistoryStatus>("PENDING");
  const [rejecting, setRejecting] = useState<ReviewHistoryItem | null>(null);
  const [note, setNote] = useState("");
  const key = ["achievement-review", departmentId ?? "own", status];
  const rows = useQuery({ queryKey: key, queryFn: () => achievementApi.forReview(status, departmentId) });
  const refresh = () => cache.invalidateQueries({ queryKey: ["achievement-review"] });
  const verify = useMutation({
    mutationFn: achievementApi.verify,
    onSuccess: () => { toast.success("Đã xác thực."); refresh(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không xác thực được.")),
  });
  const reject = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => achievementApi.reject(id, note),
    onSuccess: () => { toast.success("Đã từ chối, cán bộ sẽ thấy lý do."); setRejecting(null); refresh(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không từ chối được.")),
  });

  return (
    <Card className="border border-slate-200 bg-white shadow-xs">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="text-sm text-slate-600">Lịch sử thi đua do cán bộ trong đơn vị tự khai, dùng để điền Báo cáo thành tích (mẫu số 6).</p>
          <div className="w-48">
            <Select value={status} onValueChange={(v) => setStatus(v as HistoryStatus)}>
              <SelectTrigger aria-label="Lọc theo trạng thái"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(["PENDING", "VERIFIED", "REJECTED"] as HistoryStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>{HISTORY_STATUS_LABEL[s]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead>Cán bộ</TableHead>
                <TableHead className="w-28">Năm học</TableHead>
                <TableHead className="w-28">Loại</TableHead>
                <TableHead>Nội dung</TableHead>
                <TableHead>Quyết định</TableHead>
                <TableHead className="w-36">Trạng thái</TableHead>
                {status === "PENDING" && !readOnly && <TableHead className="w-44 text-right">Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.isPending ? <TableRow><TableCell colSpan={7} className="py-6 text-center text-sm text-slate-500">Đang tải…</TableCell></TableRow>
                : rows.isError ? <TableRow><TableCell colSpan={7} className="py-6 text-center text-sm text-red-700">{getErrorMessage(rows.error, "Không tải được danh sách.")}</TableCell></TableRow>
                : rows.data.length === 0 ? <TableRow><TableCell colSpan={7} className="py-6 text-center text-sm text-slate-500">Không có dòng nào.</TableCell></TableRow>
                : rows.data.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.ownerName ?? "—"}</TableCell>
                    <TableCell className="text-[#21409A]">{r.academicYear}</TableCell>
                    <TableCell className="text-slate-600">{KIND_LABEL[r.kind]}</TableCell>
                    <TableCell>{r.content}</TableCell>
                    <TableCell className="text-xs text-slate-600">{decisionText(r) || "—"}</TableCell>
                    <TableCell><StatusBadge item={r} /></TableCell>
                    {status === "PENDING" && !readOnly && (
                      <TableCell className="whitespace-nowrap text-right">
                        <Button size="sm" variant="ghost" className="gap-1 text-emerald-700 hover:bg-emerald-50" disabled={verify.isPending}
                          onClick={() => r.id && verify.mutate(r.id)}>
                          <Check className="h-4 w-4" />Xác thực
                        </Button>
                        <Button size="sm" variant="ghost" className="gap-1 text-rose-700 hover:bg-rose-50"
                          onClick={() => { setRejecting(r); setNote(""); }}>
                          <X className="h-4 w-4" />Từ chối
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <Dialog open={!!rejecting} onOpenChange={(o) => { if (!o) setRejecting(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Từ chối dòng lịch sử</DialogTitle>
            <DialogDescription>{rejecting && `${rejecting.ownerName ?? ""} · ${rejecting.academicYear} · ${rejecting.content}`}</DialogDescription>
          </DialogHeader>
          <Textarea aria-label="Lý do từ chối" placeholder="Ví dụ: Không khớp quyết định gốc" value={note} maxLength={500}
            onChange={(e) => setNote(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRejecting(null)}>Hủy</Button>
            <Button className="bg-rose-700 text-white hover:bg-rose-800" disabled={!note.trim() || reject.isPending}
              onClick={() => rejecting?.id && reject.mutate({ id: rejecting.id, note: note.trim() })}>Từ chối</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function UnitSection({ section, departmentId }: { section: (typeof UNIT_HISTORY_SECTIONS)[number]; departmentId: string }) {
  const cache = useQueryClient();
  const [confirm, confirmDialog] = useConfirmDialog();
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const all = useQuery({ queryKey: ["unit-history", departmentId], queryFn: () => achievementApi.unitHistory(departmentId) });
  const rows = (all.data ?? []).filter((r) => r.kind === section.kind);
  const refresh = () => cache.invalidateQueries({ queryKey: ["unit-history", departmentId] });
  const listId = `unit-history-${section.kind}`;

  const save = async () => {
    setSaving(true);
    try {
      const item: HistoryItem = {
        kind: section.kind, academicYear: form.academicYear, content: form.content,
        decisionNumber: form.decisionNumber || null, decisionDate: form.decisionDate || null, issuingAuthority: form.issuingAuthority || null,
      };
      if (editing) await achievementApi.updateUnit(departmentId, editing, item); else await achievementApi.createUnit(departmentId, item);
      setForm(EMPTY); setEditing(null); refresh();
    } catch (e) { toast.error(getErrorMessage(e, "Không lưu được dòng lịch sử.")); }
    finally { setSaving(false); }
  };

  return (
    <Card className="border border-slate-200 bg-white shadow-xs">
      <CardContent className="space-y-3 p-4">
        <SectionHeader icon={ICONS[section.kind]} title={section.title} />
        <form className="grid gap-2 sm:grid-cols-[9rem_1fr_10rem] lg:grid-cols-[8rem_1fr_9rem_9.5rem_1fr_auto]" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <Input aria-label="Năm học" placeholder="2024-2025" value={form.academicYear} required pattern="\d{4}-\d{4}"
            onChange={(e) => setForm((f) => ({ ...f, academicYear: e.target.value }))} />
          <Input aria-label={section.contentLabel} placeholder={section.contentLabel} list={listId} value={form.content} required maxLength={500}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} />
          <datalist id={listId}>{section.suggestions.map((s) => <option key={s} value={s} />)}</datalist>
          <Input aria-label="Số quyết định" placeholder="Số quyết định" value={form.decisionNumber} maxLength={200}
            onChange={(e) => setForm((f) => ({ ...f, decisionNumber: e.target.value }))} />
          <Input aria-label="Ngày quyết định" type="date" value={form.decisionDate} max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setForm((f) => ({ ...f, decisionDate: e.target.value }))} />
          <Input aria-label="Cơ quan ban hành" placeholder="Cơ quan ban hành" value={form.issuingAuthority} maxLength={255}
            onChange={(e) => setForm((f) => ({ ...f, issuingAuthority: e.target.value }))} />
          <div className="flex gap-2">
            <Button type="submit" disabled={saving} className="bg-[#21409A] text-white hover:bg-[#1b347d]">
              {editing ? "Lưu" : <><Plus className="h-4 w-4" />Thêm</>}
            </Button>
            {editing && <Button type="button" variant="ghost" onClick={() => { setEditing(null); setForm(EMPTY); }}>Hủy</Button>}
          </div>
        </form>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead className="w-28">Năm học</TableHead>
                <TableHead>{section.contentLabel}</TableHead>
                <TableHead className="w-36">Số quyết định</TableHead>
                <TableHead className="w-28">Ngày QĐ</TableHead>
                <TableHead>Cơ quan ban hành</TableHead>
                <TableHead className="w-36">Trạng thái</TableHead>
                <TableHead className="w-24 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {all.isPending ? <TableRow><TableCell colSpan={7} className="py-6 text-center text-sm text-slate-500">Đang tải…</TableCell></TableRow>
                : all.isError ? <TableRow><TableCell colSpan={7} className="py-6 text-center text-sm text-red-700">{getErrorMessage(all.error, "Không tải được lịch sử.")}</TableCell></TableRow>
                : rows.length === 0 ? <TableRow><TableCell colSpan={7} className="py-6 text-center text-sm text-slate-500">Chưa có dữ liệu</TableCell></TableRow>
                : rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium text-[#21409A]">{row.academicYear}</TableCell>
                    <TableCell>{row.content}</TableCell>
                    <TableCell className="text-slate-600">{row.decisionNumber || "—"}</TableCell>
                    <TableCell className="text-slate-600">{formatDecisionDate(row.decisionDate) || "—"}</TableCell>
                    <TableCell className="text-slate-600">{row.issuingAuthority || "—"}</TableCell>
                    <TableCell><StatusBadge item={row} /></TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" aria-label={`Sửa ${row.academicYear}`} disabled={row.source === "SYSTEM"}
                        onClick={() => {
                          setEditing(row.id ?? null);
                          setForm({ academicYear: row.academicYear, content: row.content, decisionNumber: row.decisionNumber ?? "",
                            decisionDate: row.decisionDate ?? "", issuingAuthority: row.issuingAuthority ?? "" });
                        }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" aria-label={`Xóa ${row.academicYear}`}
                        disabled={row.source === "SYSTEM" || row.status === "VERIFIED"}
                        onClick={async () => {
                          if (!row.id || !(await confirm({ title: "Xóa dòng lịch sử?", description: `${row.academicYear} · ${row.content}`, confirmText: "Xóa" }))) return;
                          try { await achievementApi.removeUnit(departmentId, row.id); refresh(); }
                          catch (e) { toast.error(getErrorMessage(e, "Không xóa được.")); }
                        }}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
        {confirmDialog}
      </CardContent>
    </Card>
  );
}
