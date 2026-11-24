import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, Eye } from "lucide-react";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { evaluationApi } from "@/features/evaluation/api";

const UNIT_STATUS: Record<string, string> = {
  SUBMITTED: "Đã nộp",
  PENDING_COUNCIL_EXCEPTION: "Đã nộp (chờ xét ngoại lệ)",
  COUNCIL_APPROVED: "Nhà trường đã duyệt",
};
const PERSONAL_STATUS: Record<string, string> = {
  SUBMITTED: "Đã nộp",
  PARTY_REVIEWED: "Chi bộ đã nhận xét",
  UNIT_APPROVED: "Đơn vị đã duyệt",
  UNIT_REVIEWED: "Đơn vị đã đánh giá",
  FINAL_APPROVED: "Trường đã phê duyệt",
};
const day = (d?: string | null) => (d ? new Date(d).toLocaleDateString("vi-VN") : "—");
const FILE_LABEL: Record<string, string> = { MAU_0102: "Mẫu 01/02", MAU_06: "Mẫu 6" };

/** Tải file đã lưu trong bộ hồ sơ (tên gốc, bỏ tiền tố uuid_ của kho). */
async function downloadStored(key: string) {
  try {
    saveAs(await evaluationApi.getDossierScan(key), (key.split("/").pop() ?? "ho_so.docx").replace(/^[0-9a-f-]{36}_/, ""));
  } catch (e) {
    toast.error(getErrorMessage(e, "Không tải được file."));
  }
}

/** Hồ sơ đã nộp qua các đợt: trưởng đơn vị — đơn vị mình; TC-HC — mọi đơn vị; ai cũng xem hồ sơ cá nhân của mình. */
export default function SubmittedDossiersPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const roles = (user?.roles ?? []).map((r) => r.name);
  const isSchool = roles.some((r) => ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "ADMIN_TCHC"].includes(r));
  const canSeeUnits = isSchool || roles.some((r) => r === "TRUONG_KHOA" || r === "TRUONG_DON_VI");

  const units = useQuery({ queryKey: ["submitted-dossiers", "units"], queryFn: evaluationApi.getSubmittedUnitDossiers, enabled: canSeeUnits });
  const mine = useQuery({ queryKey: ["submitted-dossiers", "mine"], queryFn: evaluationApi.getMySubmittedDossiers });

  const [q, setQ] = useState("");
  const [year, setYear] = useState("");
  const years = useMemo(() => [...new Set((units.data ?? []).map((u) => u.academicYear))], [units.data]);
  const shownUnits = (units.data ?? []).filter((u) =>
    (!year || u.academicYear === year) && u.departmentName.toLowerCase().includes(q.trim().toLowerCase()));
  const showMine = !canSeeUnits || !isSchool || (mine.data?.length ?? 0) > 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <PageHeader title="Hồ sơ đã nộp" breadcrumbs={[{ label: "Đánh giá & thi đua", href: "/evaluation/workflow" }, { label: "Hồ sơ đã nộp" }]} />

      {canSeeUnits && (
        <Card className="shadow-xs">
          <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">Hồ sơ đơn vị</CardTitle>
            <div className="flex flex-wrap gap-2">
              {isSchool && (
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm đơn vị" aria-label="Tìm đơn vị"
                  className="h-9 w-48 rounded-md border border-slate-300 px-2 text-sm" />
              )}
              <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Lọc theo năm học"
                className="h-9 rounded-md border border-slate-300 px-2 text-sm">
                <option value="">Tất cả năm học</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <Table className="text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead>Năm học</TableHead>
                  <TableHead>Đợt</TableHead>
                  <TableHead>Đơn vị</TableHead>
                  <TableHead>Ngày nộp</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Hồ sơ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shownUnits.map((u) => (
                  <TableRow key={`${u.periodId}-${u.departmentId}`}>
                    <TableCell>{u.academicYear}</TableCell>
                    <TableCell>{u.periodName}</TableCell>
                    <TableCell className="font-medium text-slate-900">{u.departmentName}</TableCell>
                    <TableCell>{day(u.submittedAt)}</TableCell>
                    <TableCell>{UNIT_STATUS[u.status] ?? u.status}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => navigate(`/evaluation/submitted-dossiers/unit?periodId=${u.periodId}&departmentId=${u.departmentId}`)}>
                        <Eye className="h-4 w-4" />Xem hồ sơ
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {shownUnits.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="py-6 text-center text-slate-500">
                    {units.isLoading ? "Đang tải…" : units.isError ? "Không tải được danh sách." : "Chưa có hồ sơ đơn vị đã nộp."}
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {showMine && (
        <Card className="shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-3"><CardTitle className="text-base">Hồ sơ cá nhân của tôi</CardTitle></CardHeader>
          <CardContent className="pt-4">
            <Table className="text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead>Năm học</TableHead>
                  <TableHead>Đợt</TableHead>
                  <TableHead>Ngày nộp</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Hồ sơ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(mine.data ?? []).map((m) => (
                  <TableRow key={m.evaluationId}>
                    <TableCell>{m.academicYear}</TableCell>
                    <TableCell>{m.periodName}</TableCell>
                    <TableCell>{day(m.submittedAt)}</TableCell>
                    <TableCell>{PERSONAL_STATUS[m.status] ?? m.status}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {/* bản đã lưu lúc đơn vị nộp — không đổi theo mẫu / dữ liệu mới */}
                        {Object.entries(m.files ?? {}).map(([k, key]) => (
                          <Button key={k} size="sm" variant="outline" onClick={() => void downloadStored(key)}>
                            <Download className="h-4 w-4" />{FILE_LABEL[k] ?? k}
                          </Button>
                        ))}
                        <Button size="sm" variant="outline" onClick={() => navigate(`/evaluation/my-dossier?periodId=${m.periodId}`)}>
                          <Eye className="h-4 w-4" />Xem hồ sơ
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {(mine.data?.length ?? 0) === 0 && (
                  <TableRow><TableCell colSpan={5} className="py-6 text-center text-slate-500">
                    {mine.isLoading ? "Đang tải…" : mine.isError ? "Không tải được danh sách." : "Chưa có hồ sơ cá nhân đã nộp."}
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
