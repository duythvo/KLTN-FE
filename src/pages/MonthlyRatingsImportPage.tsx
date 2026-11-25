import { PageLoading } from "@/components/common/PageLoading";
import { useState, useEffect } from "react";
import { UploadCloud, FileSpreadsheet, CheckCircle, AlertTriangle, AlertCircle, RefreshCw, Eye, Send, Undo2, Info } from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type {
  MonthlyRatingImportResultDto, MonthlyRatingResponseDto, MonthlyRatingBatchDto, MonthlyRatingBatchStatus,
} from "@/services/evaluation.types";
import { useAuth } from "@/context/AuthContext";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { useActivePeriod } from "@/features/evaluation/useActivePeriod";
import { UNIT_DIRECT_RATINGS } from "@/features/evaluation/schoolMode";
import { useQuery } from "@tanstack/react-query";
import { departmentApi } from "@/features/departments/api";

/** Mã lỗi 3018: danh sách bình xét đã chốt — TC-HC phải xác nhận rõ ràng mới thay đổi điểm tháng. */
const RATINGS_AFTER_LIST_FROZEN = 3018;
const isAfterFreezeConflict = (err: unknown) =>
  (err as { response?: { data?: { code?: number } } })?.response?.data?.code === RATINGS_AFTER_LIST_FROZEN;
const errorText = (err: unknown) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "";
import { EVALUATION_ADMIN_MESSAGES as MSG } from "@/constants/messages-evaluation-admin";

const SCHOOL_ROLES = ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "ADMIN_TCHC"];
const BATCH_STATUS: Record<MonthlyRatingBatchStatus, { label: string; variant: "secondary" | "success" | "destructive" | "outline" }> = {
  DRAFT: { label: UNIT_DIRECT_RATINGS ? "Nháp – chưa xác nhận" : "Nháp – chưa gửi", variant: "outline" },
  SUBMITTED: { label: "Chờ TC-HC duyệt", variant: "secondary" },
  PUBLISHED: { label: "Đã ban hành", variant: "success" },
  REJECTED: { label: "Bị trả lại", variant: "destructive" },
  WITHDRAWN: { label: "Đã thay thế", variant: "outline" },
};
const fmtTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("vi-VN") : "—");
const ACADEMIC_MONTHS = [8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7];
/** Ô sửa của TC-HC: chỉ A–D hoặc để trống (= tháng không được đánh giá, ban hành ghi Không xếp loại). */
const CELL_GRADES: { value: string; label: string }[] = [
  { value: "", label: "—" }, { value: "A", label: "A" }, { value: "B", label: "B" }, { value: "C", label: "C" }, { value: "D", label: "D" },
];
const GRADE_SHORT: Record<string, string> = { NGHI_THAI_SAN: "TS", NGHI_OM: "Ốm", KHONG_XEP_LOAI: "KXL" };

/**
 * Nạp điểm xếp loại tháng (PHASE-09 Giai đoạn 2 + 5).
 * Thư ký / QTV Khoa: nạp cho đơn vị mình → lô chờ TC-HC duyệt. Phòng TC-HC: nạp toàn trường (ban hành ngay),
 * xem trước và ban hành / trả lại lô của các khoa. Bảng dưới cùng chỉ gồm điểm đã ban hành.
 */
const DISCIPLINE_LABEL: Record<string, string> = { REPRIMAND: "Khiển trách", WARNING: "Cảnh cáo", DEMOTION: "Cách chức", DISMISSAL: "Buộc thôi việc" };

export default function MonthlyRatingsImportPage() {
  const [confirm, confirmDialog] = useConfirmDialog();
  const { user } = useAuth();
  const isSchool = (user?.roles ?? []).some((r) => SCHOOL_ROLES.includes(r.name));
  const { ratingPeriod: activePeriod, loading: loadingPeriod } = useActivePeriod();
  const [batches, setBatches] = useState<MonthlyRatingBatchDto[]>([]);
  const [viewing, setViewing] = useState<MonthlyRatingBatchDto | null>(null);
  const [rejecting, setRejecting] = useState<MonthlyRatingBatchDto | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [acting, setActing] = useState(false);
  const selectedPeriodId = activePeriod?.id ?? "";
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState<MonthlyRatingImportResultDto | null>(null);

  // Ratings Data List
  const [ratings, setRatings] = useState<MonthlyRatingResponseDto[]>([]);
  const [loadingRatings, setLoadingRatings] = useState(false);

  const loadRatings = async (periodId: string) => {
    if (!periodId) return;
    setLoadingRatings(true);
    try {
      const data = await evaluationApi.getMonthlyRatings(periodId);
      setRatings(data);
    } catch {
      // Bỏ qua lỗi nếu chưa có dữ liệu
    } finally {
      setLoadingRatings(false);
    }
  };

  const loadBatches = async (periodId: string) => {
    if (!periodId) return;
    try {
      setBatches(await evaluationApi.listMonthlyRatingBatches(periodId));
    } catch (err) {
      toast.error(getErrorMessage(err, "Không tải được danh sách lô nạp điểm."));
    }
  };

  // TC-HC: tiến độ từng đơn vị (đã ban hành / chờ duyệt / chưa gửi); đơn vị chưa gửi sau hạn thì TC-HC nạp thay.
  const departments = useQuery({
    queryKey: ["departments-all"],
    queryFn: async () => (await departmentApi.getAll({ size: 1000 })).data.result.content,
    enabled: isSchool,
  });
  const unitProgress = (departments.data ?? []).filter((d) => (d.userCount ?? 1) > 0).map((d) => {
    // đã ban hành = khoa đã có điểm chính thức (khoa tự gửi hay TC-HC nạp thay đều tính)
    const own = batches.filter((b) => b.departmentId === d.id);
    const state = ratings.some((r) => r.departmentId === d.id) ? "PUBLISHED"
      : own.some((b) => b.status === "SUBMITTED") ? "SUBMITTED" : "NONE";
    return { id: d.id, name: d.departmentName, state };
  });
  const notSent = unitProgress.filter((u) => u.state === "NONE");
  const ratingDeadlinePassed = !!activePeriod?.ratingDeadline && new Date(activePeriod.ratingDeadline) <= new Date();

  // TC-HC: lô "đã thay thế" chỉ là lịch sử nạp lại của khoa, không cần xử lý; lô chờ duyệt lên đầu.
  const shownBatches = isSchool
    ? batches.filter((b) => b.status !== "WITHDRAWN").sort((a, b) => Number(b.status === "SUBMITTED") - Number(a.status === "SUBMITTED"))
    : batches;

  const refreshAll = () => {
    loadRatings(selectedPeriodId);
    loadBatches(selectedPeriodId);
  };

  useEffect(() => {
    if (selectedPeriodId) {
      loadRatings(selectedPeriodId);
      loadBatches(selectedPeriodId);
    }
  }, [selectedPeriodId]);

  const openBatch = async (b: MonthlyRatingBatchDto) => {
    try {
      setViewing(await evaluationApi.getMonthlyRatingBatch(b.id));
    } catch (err) {
      toast.error(getErrorMessage(err, "Không tải được chi tiết lô."));
    }
  };

  /** Danh sách bình xét đã chốt: hỏi TC-HC xác nhận; true = đồng ý thay đổi điểm. */
  const confirmAfterFreeze = (err: unknown) =>
    confirm({
      title: "Danh sách bình xét đã chốt",
      description: `${errorText(err)} Vẫn tiếp tục thay đổi điểm tháng?`,
      confirmText: "Vẫn tiếp tục",
      destructive: true,
    });

  const publish = async (b: MonthlyRatingBatchDto, allowAfterFreeze = false) => {
    setActing(true);
    try {
      await evaluationApi.publishMonthlyRatingBatch(b.id, allowAfterFreeze);
      toast.success(`Đã ban hành ${b.itemCount} điểm tháng của ${b.departmentName}. Cán bộ sẽ nhận thông báo.`);
      setViewing(null);
      refreshAll();
    } catch (err) {
      if (!allowAfterFreeze && isAfterFreezeConflict(err)) {
        setActing(false);
        if (await confirmAfterFreeze(err)) await publish(b, true);
        return;
      }
      toast.error(getErrorMessage(err, "Không ban hành được lô."));
    } finally {
      setActing(false);
    }
  };

  const draftBatch = !isSchool ? batches.find((b) => b.status === "DRAFT") : undefined;
  const isUnitHead = (user?.roles ?? []).some((r) => r.name === "TRUONG_KHOA" || r.name === "TRUONG_DON_VI");
  /** Lô nháp thuộc người nạp đầu tiên: người khác chỉ xem (Trưởng khoa có thể tiếp quản). */
  const ownsBatch = (b?: MonthlyRatingBatchDto | null) => !!b && b.submittedBy === user?.personalId;
  const draftLocked = !!draftBatch && !ownsBatch(draftBatch);

  const takeOver = async (b: MonthlyRatingBatchDto) => {
    if (!(await confirm({
      title: "Tiếp quản lô nháp?",
      description: `Lô nháp do ${b.submittedByName ?? b.submittedBy} nạp sẽ chuyển sang bạn; người đó nhận thông báo và không còn sửa / gửi được.`,
      confirmText: "Tiếp quản",
    }))) return;
    setActing(true);
    try {
      setViewing(await evaluationApi.takeOverMonthlyRatingBatch(b.id));
      toast.success("Đã tiếp quản lô nháp.");
      void loadBatches(selectedPeriodId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Không tiếp quản được lô."));
    } finally {
      setActing(false);
    }
  };

  /** Gửi lô nháp: có tháng để trống thì hỏi MỘT lần cho cả lô ("đây là chủ đích") rồi gửi. */
  const submitDraft = async () => {
    if (!viewing) return;
    const blank = viewing.unconfirmedCount ?? 0;
    // tên viên chức có tháng để trống (không liệt kê tháng; nhiều thì rút gọn)
    const blankNames = (viewing.missing ?? []).filter((m) => !m.confirmed).map((m) => m.fullName);
    const shownNames = blankNames.slice(0, 10).join(", ") + (blankNames.length > 10 ? ` và ${blankNames.length - 10} người khác` : "");
    if (!(await confirm(UNIT_DIRECT_RATINGS ? {
      title: blank > 0 ? "Có viên chức có tháng không được xếp loại" : "Ban hành điểm tháng?",
      description: (blank > 0 ? `Viên chức có tháng để trống: ${shownNames}. Các tháng trống sẽ ghi "Không xếp loại". ` : "")
        + "Bạn có chắc muốn ban hành không? Đã ban hành thì không sửa được nữa.",
      confirmText: "Ban hành",
    } : blank > 0 ? {
      title: "Có tháng để trống — gửi cho Phòng TC-HC?",
      description: `Có ${blank} người có tháng để trống; các tháng này sẽ ghi "Không xếp loại" (tháng không được đánh giá). `
        + "Xác nhận đây là chủ đích, không phải nhập thiếu? Nếu thiếu dữ liệu, hãy huỷ, sửa file và nạp lại. "
        + "Sau khi gửi không sửa được, trừ khi Phòng TC-HC trả về.",
      confirmText: "Xác nhận & gửi",
    } : {
      title: "Gửi danh sách xếp loại cho Phòng TC-HC?",
      description: "Sau khi gửi bạn không sửa hoặc nạp lại được, trừ khi Phòng TC-HC trả về.",
      confirmText: "Gửi TC-HC",
    }))) return;
    setActing(true);
    try {
      if (blank > 0) await evaluationApi.confirmMonthlyRatingMissing(viewing.id, [], true);
      await evaluationApi.submitMonthlyRatingBatch(viewing.id);
      toast.success(UNIT_DIRECT_RATINGS ? "Đã ban hành điểm tháng." : "Đã gửi danh sách xếp loại, chờ Phòng TC-HC duyệt.");
      setViewing(null);
      refreshAll();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, UNIT_DIRECT_RATINGS ? "Không ban hành được." : "Không gửi được lô."));
    } finally {
      setActing(false);
    }
  };

  // TC-HC sửa tuỳ ý trước khi ban hành (lô chờ duyệt, hoặc lô nháp quá hạn); đã ban hành thì khoá
  const cellEditable = isSchool && (viewing?.status === "SUBMITTED" || (viewing?.status === "DRAFT" && ratingDeadlinePassed));
  const people = (() => {
    const map = new Map<string, { userId: string; personalId: string; fullName: string }>();
    for (const r of viewing?.items ?? []) map.set(r.userId, { userId: r.userId, personalId: r.personalId, fullName: r.fullName });
    for (const m of viewing?.missing ?? []) map.set(m.userId, { userId: m.userId, personalId: m.personalId, fullName: m.fullName });
    return [...map.values()].sort((a, b) => a.fullName.localeCompare(b.fullName, "vi"));
  })();
  const editCell = async (userId: string, month: number, rating: string) => {
    if (!viewing) return;
    const old = viewing.items?.find((r) => r.userId === userId && r.month === month);
    setActing(true);
    try {
      setViewing(await evaluationApi.editMonthlyRatingBatchCell(viewing.id, {
        userId, month, rating,
        // giữ kỷ luật của tháng khi chỉ đổi xếp loại; để trống tháng thì bỏ kỷ luật
        disciplineLevel: rating ? old?.disciplineLevel : null, disciplineDecision: rating ? old?.disciplineDecision : null,
      }));
    } catch (err) {
      toast.error(getErrorMessage(err, "Không sửa được ô điểm."));
    } finally {
      setActing(false);
    }
  };

  /** Kỷ luật của một cán bộ trong lô: một mức, gắn với một tháng có xếp loại. */
  const editDiscipline = async (userId: string, month: number, disciplineLevel: string, disciplineDecision?: string) => {
    if (!viewing) return;
    setActing(true);
    try {
      setViewing(await evaluationApi.editMonthlyRatingBatchDiscipline(viewing.id, { userId, month, disciplineLevel, disciplineDecision }));
    } catch (err) {
      toast.error(getErrorMessage(err, "Không sửa được kỷ luật."));
    } finally {
      setActing(false);
    }
  };

  const reject = async () => {
    if (!rejecting || !rejectReason.trim()) return;
    setActing(true);
    try {
      await evaluationApi.rejectMonthlyRatingBatch(rejecting.id, rejectReason.trim());
      toast.success("Đã trả lại lô. Người nạp sẽ nhận thông báo kèm lý do.");
      setRejecting(null);
      setRejectReason("");
      setViewing(null);
      refreshAll();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không trả lại được lô."));
    } finally {
      setActing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      const ext = selected.name.split(".").pop()?.toLowerCase();
      if (ext !== "xlsx" && ext !== "xls" && ext !== "csv") {
        toast.error(MSG.invalidRatingFile);
        return;
      }
      setFile(selected);
      setImportResult(null);
    }
  };

  const handleImport = async (allowAfterFreeze = false, allowBlank = false) => {
    if (!file) {
      toast.error(MSG.ratingFileRequired);
      return;
    }
    if (!selectedPeriodId) {
      toast.error(MSG.periodRequired);
      return;
    }

    if (isSchool && !allowAfterFreeze && !allowBlank && !(await confirm({
      title: "Nạp và ban hành ngay?",
      description: "Điểm do Phòng TC-HC nạp có hiệu lực ngay (không qua bước duyệt) và cán bộ sẽ nhận thông báo.",
      confirmText: "Nạp và ban hành",
    }))) return;

    setUploading(true);
    try {
      const result = await evaluationApi.importMonthlyRatings(file, selectedPeriodId, allowAfterFreeze, allowBlank);
      // ô xếp loại để trống: hỏi trước, đồng ý thì nạp lại cùng tệp
      if (result.needsBlankConfirm) {
        setUploading(false);
        const names = result.blankStaff ?? [];
        if (await confirm({
          title: "Có viên chức đang thiếu điểm",
          description: (
            <div className="space-y-2">
              <p>{names.length} viên chức có ô xếp loại để trống trong file:</p>
              <ul className="max-h-48 list-disc space-y-0.5 overflow-y-auto pl-5 font-medium text-slate-900">
                {names.map((n) => <li key={n}>{n}</li>)}
              </ul>
              <p><strong>Sửa file:</strong> bổ sung điểm còn thiếu rồi chọn lại file để nạp.</p>
              <p><strong>Vẫn nạp:</strong> các tháng để trống được ghi là "Không xếp loại".</p>
            </div>
          ),
          cancelText: "Sửa file",
          confirmText: "Vẫn nạp",
          destructive: false,
        })) await handleImport(allowAfterFreeze, true);
        else toast.info("Bổ sung điểm còn thiếu trong file rồi chọn lại file để nạp.");
        return;
      }
      setImportResult(result);
      if (!result.batchId) {
        toast.error(result.message || MSG.importRatingsFailed);
      } else if (result.errorCount === 0) {
        toast.success(result.message || MSG.importRatingsSuccess(result.successCount));
      } else {
        toast.warning(MSG.importRatingsPartial(result.successCount, result.errorCount));
      }
      refreshAll();
      // đơn vị: mở ngay lô nháp để kiểm tra, xác nhận tháng trống rồi gửi
      if (!isSchool && result.batchId && result.batchStatus === "DRAFT") {
        void evaluationApi.getMonthlyRatingBatch(result.batchId).then(setViewing).catch(() => undefined);
      }
    } catch (err: unknown) {
      if (!allowAfterFreeze && isAfterFreezeConflict(err)) {
        setUploading(false);
        if (await confirmAfterFreeze(err)) await handleImport(true, allowBlank);
        return;
      }
      toast.error(getErrorMessage(err, MSG.importRatingsFailed));
    } finally {
      setUploading(false);
    }
  };

  const renderGradeBadge = (grade: string) => {
    switch (grade) {
      case "A":
        return <Badge variant="success">Loại A</Badge>;
      case "B":
        return <Badge variant="default">Loại B</Badge>;
      case "C":
        return <Badge variant="secondary">Loại C</Badge>;
      case "D":
        return <Badge variant="destructive">Loại D</Badge>;
      case "NGHI_THAI_SAN":
        return <Badge variant="outline">Thai sản</Badge>;
      case "NGHI_OM":
        return <Badge variant="outline">Nghỉ ốm</Badge>;
      default:
        return <Badge variant="outline">{grade}</Badge>;
    }
  };

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Xếp loại hàng tháng" }]}
        title={isSchool ? "Duyệt và ban hành xếp loại tháng" : UNIT_DIRECT_RATINGS ? "Nạp xếp loại tháng" : "Gửi xếp loại tháng để TC-HC duyệt"}
      />

      {!isSchool && (
        <ol className="flex flex-wrap items-center gap-2 text-xs text-slate-600" aria-label="Quy trình nạp điểm tháng">
          {(UNIT_DIRECT_RATINGS ? ["1. Tải file mẫu, điền điểm", "2. Nạp file → bản nháp, xem lại (nạp lại thì bản nháp cũ được thay thế)", "3. Ban hành — có hiệu lực, không sửa được nữa"]
            : ["1. Tải file mẫu, điền điểm", "2. Nạp file (lưu nháp), kiểm tra & xác nhận tháng trống", "3. Gửi TC-HC duyệt",
            "4. TC-HC ban hành (hoặc trả lại kèm lý do)"]).map((step, i) => (
            <li key={step} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden className="text-slate-300">→</span>}
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1">{step}</span>
            </li>
          ))}
        </ol>
      )}

      {draftBatch && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {draftLocked
              ? <>Danh sách xếp loại đang <strong>lưu nháp</strong> do <strong>{draftBatch.submittedByName ?? draftBatch.submittedBy}</strong> nạp — chỉ người đó được nạp lại và gửi.</>
              : <>Danh sách xếp loại đang <strong>lưu nháp</strong> — {UNIT_DIRECT_RATINGS ? "xem lại rồi bấm Ban hành." : "cần kiểm tra lại và gửi cho Phòng TC-HC."}</>}
          </span>
          <span className="flex gap-2">
            {draftLocked && isUnitHead && (
              <Button size="sm" variant="outline" disabled={acting} onClick={() => void takeOver(draftBatch)}>Tiếp quản lô</Button>
            )}
            <Button size="sm" className="gap-1 bg-[#21409A] text-white hover:bg-[#1b347d]" onClick={() => openBatch(draftBatch)}>
              <Eye className="h-4 w-4" />{draftLocked ? "Xem" : UNIT_DIRECT_RATINGS ? "Xem lại & ban hành" : "Kiểm tra & gửi"}
            </Button>
          </span>
        </div>
      )}

      {/* Select Period & Upload Area */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left: Upload Box */}
        <Card className="md:col-span-1 border border-slate-200 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-semibold">{isSchool ? "Nạp trực tiếp (ban hành ngay)" : UNIT_DIRECT_RATINGS ? "Nạp file xếp loại" : "Gửi file xếp loại"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Đợt đánh giá đang diễn ra</label>
              {loadingPeriod ? (
                <PageLoading />
              ) : activePeriod ? (
                <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800">
                  {activePeriod.academicYear} — {activePeriod.name}
                </p>
              ) : (
                <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">Chưa có đợt đánh giá nào đang mở.</p>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">File Excel</label>
              <div className="border border-dashed border-slate-300 hover:border-[#21409A] rounded-lg p-4 text-center cursor-pointer transition-colors bg-slate-50">
                <input
                  type="file"
                  id="excelFile"
                  className="hidden"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileChange}
                />
                <label htmlFor="excelFile" className="cursor-pointer">
                  <UploadCloud className="h-5 w-5 text-slate-400 mx-auto mb-2" />
                  <span className="text-xs font-medium text-slate-700 block break-all">
                    {file ? file.name : "Chọn file Excel"}
                  </span>
                  <span className="text-xs text-slate-500 mt-1 block">.xlsx, .xls, .csv (tối đa 15MB)</span>
                </label>
              </div>
            </div>

            <Button
              onClick={() => void handleImport()}
              disabled={uploading || !file || !selectedPeriodId || draftLocked}
              className="w-full bg-[#21409A] hover:bg-[#1b347d] text-white gap-1.5 shadow-xs"
            >
              {uploading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" /> Đang xử lý...
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4" /> {isSchool ? "Nạp và ban hành" : "Nạp file (lưu nháp)"}
                </>
              )}
            </Button>

            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => evaluationApi.downloadMonthlyRatingTemplate()
                  .catch((e) => toast.error(getErrorMessage(e, "Không tải được file mẫu.")))}
                className="inline-flex items-center justify-center gap-1.5 w-full text-xs font-semibold text-[#21409A] bg-white hover:bg-slate-50 border border-slate-200 rounded-lg p-2.5 transition-colors"
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                Tải file mẫu
              </button>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                File đã điền sẵn danh sách cán bộ {isSchool ? "toàn trường" : "của đơn vị"} — chọn A/B/C/D ở 12 cột tháng (T8 → T7);
                <strong> ô để trống = tháng không được đánh giá</strong>. 3 cột <strong>Kỷ luật / Tháng kỷ luật / Số QĐ</strong> để trống nếu không bị kỷ luật.
                Nạp lại thì file mới thay toàn bộ điểm của những người có trong file.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Right: Import Result Summary */}
        <Card className="md:col-span-2 border border-slate-200 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Kết quả nhập</CardTitle>
          </CardHeader>
          <CardContent>
            {!importResult ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                Chưa có lượt nạp nào. Chọn file và nhấn "{isSchool ? "Nạp và ban hành" : "Nạp file (lưu nháp)"}".
              </div>
            ) : (
              <div className="space-y-4">
                {importResult.message && (
                  <p role="status" className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                    importResult.batchId ? "border-blue-200 bg-blue-50 text-[#21409A]" : "border-red-200 bg-red-50 text-red-700"}`}>
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />{importResult.message}
                  </p>
                )}
                {/* Stats */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-center">
                    <span className="text-xs text-slate-500 block">Tổng số dòng</span>
                    <span className="text-xl font-bold text-slate-900">{importResult.totalRows}</span>
                  </div>
                  <div className="bg-emerald-50 p-3.5 rounded-lg border border-emerald-200 text-center">
                    <span className="text-xs text-emerald-700 flex items-center justify-center gap-1">
                      <CheckCircle className="h-4 w-4" /> Thành công
                    </span>
                    <span className="text-xl font-bold text-emerald-700">{importResult.successCount}</span>
                  </div>
                  <div className="bg-red-50 p-3.5 rounded-lg border border-red-200 text-center">
                    <span className="text-xs text-red-600 flex items-center justify-center gap-1">
                      <AlertTriangle className="h-4 w-4" /> Lỗi
                    </span>
                    <span className="text-xl font-bold text-red-600">{importResult.errorCount}</span>
                  </div>
                </div>

                {/* Error Table if any */}
                {importResult.errors.length > 0 && (
                  <div className="border border-red-200 rounded-lg overflow-hidden">
                    <div className="bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 flex items-center gap-1.5 border-b border-red-200">
                      <AlertCircle className="h-4 w-4" /> Dòng lỗi ({importResult.errors.length})
                    </div>
                    <Table containerClassName="max-h-48">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Dòng</TableHead>
                          <TableHead>Viên chức</TableHead>
                          <TableHead>Lý do</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {importResult.errors.map((err, idx) => (
                          <TableRow key={idx}>
                            <TableCell className="text-xs font-semibold text-slate-700">{err.rowNumber}</TableCell>
                            <TableCell className="text-xs font-medium text-red-600">{err.fullName || err.personalId}</TableCell>
                            <TableCell className="text-xs text-slate-600">{err.reason}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {isSchool && unitProgress.length > 0 && (
        <Card className="border border-slate-200 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Tiến độ nạp điểm các đơn vị</CardTitle>
            <p className="text-xs text-slate-500">
              Đã ban hành <b className="text-emerald-700">{unitProgress.filter((u) => u.state === "PUBLISHED").length}/{unitProgress.length}</b> đơn vị
              · Chờ duyệt <b>{unitProgress.filter((u) => u.state === "SUBMITTED").length}</b>
              · Chưa gửi <b className="text-amber-700">{notSent.length}</b>
              {!UNIT_DIRECT_RATINGS && activePeriod?.ratingDeadline && <> · Hạn nạp điểm của khoa: hết ngày {new Date(activePeriod.ratingDeadline).toLocaleDateString("vi-VN")}</>}
            </p>
          </CardHeader>
          {notSent.length > 0 && (
            <CardContent className="space-y-2 pt-0">
              <div className="flex flex-wrap gap-1.5">
                {notSent.map((u) => <Badge key={u.id} variant="outline" className="text-xs">{u.name}</Badge>)}
              </div>
              {ratingDeadlinePassed && (
                <p role="status" className="text-xs text-amber-800">
                  Đã quá hạn nạp điểm của khoa — các đơn vị trên không gửi được nữa. Phòng TC-HC nạp thay bằng "Nạp và ban hành".
                </p>
              )}
            </CardContent>
          )}
        </Card>
      )}

      {/* Lô nạp điểm: Thư ký nạp → TC-HC ban hành / trả lại */}
      <Card className="border border-slate-200 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">
            {isSchool ? "Lô nạp điểm của các đơn vị" : "Lô nạp điểm của đơn vị"}
          </CardTitle>
          <p className="text-xs text-slate-500">
            {isSchool
              ? "Lô do Thư ký Khoa gửi chỉ có hiệu lực sau khi Phòng TC-HC ban hành."
              : UNIT_DIRECT_RATINGS ? "Nạp file tạo bản nháp để xem lại; nạp lại thì bản nháp cũ ghi \"Đã thay thế\". Bấm Ban hành thì điểm có hiệu lực và không sửa được nữa (người chưa có điểm vẫn nạp bổ sung được)."
              : "Nạp file tạo lô nháp; kiểm tra, xác nhận tháng trống rồi gửi. Đã gửi thì không sửa được, trừ khi Phòng TC-HC trả về. Điểm chỉ có hiệu lực sau khi được ban hành."}
          </p>
        </CardHeader>
        <CardContent className="p-0">
          {shownBatches.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">Chưa có lô nạp điểm nào trong đợt này.</div>
          ) : (
            <Table containerClassName="max-h-80">
              <TableHeader className="sticky top-0">
                <TableRow>
                  <TableHead>Đơn vị</TableHead>
                  <TableHead>Tệp</TableHead>
                  <TableHead className="text-right">Điểm / Cán bộ</TableHead>
                  <TableHead>Nạp lúc</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shownBatches.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium">{b.departmentName}</TableCell>
                    <TableCell className="max-w-48 truncate text-xs text-slate-600" title={b.sourceFileName ?? undefined}>{b.sourceFileName || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{b.itemCount} / {b.staffCount}</TableCell>
                    <TableCell className="text-xs text-slate-600">{fmtTime(b.submittedAt)}<br />{b.submittedByName ?? b.submittedBy}</TableCell>
                    <TableCell>
                      <Badge variant={BATCH_STATUS[b.status].variant}>{BATCH_STATUS[b.status].label}</Badge>
                      {b.status === "REJECTED" && b.rejectReason && <p className="mt-1 text-xs text-rose-700">Lý do: {b.rejectReason}</p>}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Button variant="ghost" size="sm" className="gap-1 text-xs" onClick={() => openBatch(b)}>
                        <Eye className="h-4 w-4" />Xem
                      </Button>
                      {isSchool && (b.status === "SUBMITTED" || (b.status === "DRAFT" && ratingDeadlinePassed)) && (
                        <Button size="sm" className="gap-1 bg-[#21409A] text-xs text-white hover:bg-[#1b347d]" disabled={acting} onClick={() => publish(b)}>
                          <Send className="h-4 w-4" />Ban hành
                        </Button>
                      )}
                      {isSchool && b.status === "SUBMITTED" && !ratingDeadlinePassed && (
                        <Button variant="ghost" size="sm" className="gap-1 text-xs text-rose-700 hover:bg-rose-50" disabled={acting}
                          onClick={() => { setRejecting(b); setRejectReason(""); }}>
                          <Undo2 className="h-4 w-4" />Trả lại
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Xem trước điểm trong lô */}
      <Dialog open={!!viewing} onOpenChange={(o) => { if (!o) setViewing(null); }}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Lô điểm tháng — {viewing?.departmentName}</DialogTitle>
            <DialogDescription>
              {viewing && `${viewing.itemCount} điểm của ${viewing.staffCount} cán bộ · ${BATCH_STATUS[viewing.status].label} · nạp ${fmtTime(viewing.submittedAt)}`}
            </DialogDescription>
          </DialogHeader>
          {(viewing?.notInFile?.length ?? 0) > 0 && (
            <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <strong>Lưu ý:</strong> {viewing!.notInFile!.length} cán bộ của đơn vị không có trong file: {viewing!.notInFile!.join("; ")}.
            </p>
          )}
          {(viewing?.missing?.length ?? 0) > 0 && (
            <section aria-label="Tháng để trống" className="space-y-2 rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-800">
                  Tháng để trống ({viewing!.missing!.length} người)
                </p>
              </div>
              {viewing?.status === "DRAFT" && !isSchool && (
                <p className="text-xs text-slate-600">
                  Kiểm tra lại: nếu là <strong>thiếu dữ liệu</strong> thì sửa file và nạp lại. Khi {UNIT_DIRECT_RATINGS ? "ban hành" : "gửi"}, hệ thống hỏi xác nhận
                  một lần cho cả lô rằng các tháng này <strong>không được đánh giá</strong> (ghi "Không xếp loại").
                </p>
              )}
              <Table containerClassName="max-h-56">
                <TableHeader className="sticky top-0">
                  <TableRow>
                    <TableHead>Cán bộ</TableHead>
                    <TableHead>Tháng để trống</TableHead>
                    <TableHead className="text-right">Xác nhận</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewing!.missing!.map((m) => (
                    <TableRow key={m.userId}>
                      <TableCell className="text-xs"><span className="font-mono text-[#21409A]">{m.personalId}</span> — {m.fullName}</TableCell>
                      <TableCell className="text-xs">{m.months.length === 12 ? "Cả 12 tháng" : m.months.map((x) => `T${x}`).join(", ")}</TableCell>
                      <TableCell className="text-right text-xs">
                        {m.confirmed ? (
                          <span className="inline-flex flex-wrap items-center justify-end gap-2 text-emerald-700">
                            <CheckCircle className="h-4 w-4" />Không được đánh giá
                            <span className="text-slate-500">({m.confirmedBy}, {fmtTime(m.confirmedAt)})</span>
                          </span>
                        ) : <span className="text-slate-500">Chưa xác nhận</span>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </section>
          )}
          {cellEditable ? (
            <section aria-label="Sửa điểm trong lô" className="space-y-2">
              <p className="text-xs text-slate-600">
                Phòng TC-HC sửa được xếp loại (A–D, hoặc "—" = tháng không được đánh giá, ban hành ghi Không xếp loại) và kỷ luật trước khi ban hành.
                <strong> Đã ban hành thì không sửa được nữa.</strong>
              </p>
              <Table containerClassName="max-h-96">
                <TableHeader className="sticky top-0">
                  <TableRow>
                    <TableHead>Cán bộ</TableHead>
                    {ACADEMIC_MONTHS.map((m) => <TableHead key={m} className="px-1 text-center">T{m}</TableHead>)}
                    <TableHead className="min-w-64">Kỷ luật (mức · tháng · số QĐ)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {people.map((p) => (
                    <TableRow key={p.userId}>
                      <TableCell className="whitespace-nowrap text-xs"><span className="font-mono text-[#21409A]">{p.personalId}</span> — {p.fullName}</TableCell>
                      {ACADEMIC_MONTHS.map((m) => {
                        const cell = viewing?.items?.find((r) => r.userId === p.userId && r.month === m);
                        return (
                          <TableCell key={m} className="px-1 text-center">
                            <select aria-label={`${p.fullName} tháng ${m}`} disabled={acting} value={cell?.rating ?? ""}
                              title={cell?.disciplineLevel ? `Kỷ luật: ${DISCIPLINE_LABEL[cell.disciplineLevel]}` : undefined}
                              onChange={(e) => void editCell(p.userId, m, e.target.value)}
                              className={`h-7 rounded border px-0.5 text-xs ${cell?.disciplineLevel ? "border-red-400 bg-red-50" : "border-slate-300 bg-white"}`}>
                              {CELL_GRADES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                              {cell && !CELL_GRADES.some((g) => g.value === cell.rating) && (
                                <option value={cell.rating}>{GRADE_SHORT[cell.rating] ?? cell.rating}</option>
                              )}
                            </select>
                          </TableCell>
                        );
                      })}
                      {(() => {
                        const own = (viewing?.items ?? []).filter((r) => r.userId === p.userId);
                        const d = own.find((r) => r.disciplineLevel);
                        const firstMonth = own[0]?.month;
                        return (
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <select aria-label={`Mức kỷ luật của ${p.fullName}`} disabled={acting || own.length === 0}
                                value={d?.disciplineLevel ?? ""}
                                onChange={(e) => void editDiscipline(p.userId, d?.month ?? firstMonth, e.target.value, d?.disciplineDecision ?? "")}
                                className="h-7 rounded border border-slate-300 bg-white px-0.5 text-xs">
                                <option value="">Không</option>
                                {Object.entries(DISCIPLINE_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                              </select>
                              {d && (
                                <>
                                  <select aria-label={`Tháng kỷ luật của ${p.fullName}`} disabled={acting} value={d.month}
                                    onChange={(e) => void editDiscipline(p.userId, Number(e.target.value), d.disciplineLevel!, d.disciplineDecision ?? "")}
                                    className="h-7 rounded border border-slate-300 bg-white px-0.5 text-xs">
                                    {own.map((r) => <option key={r.month} value={r.month}>T{r.month}</option>)}
                                  </select>
                                  <input aria-label={`Số quyết định kỷ luật của ${p.fullName}`} disabled={acting}
                                    defaultValue={d.disciplineDecision ?? ""} key={`${d.month}-${d.disciplineDecision}`} placeholder="Số QĐ"
                                    onBlur={(e) => { if (e.target.value !== (d.disciplineDecision ?? "")) void editDiscipline(p.userId, d.month, d.disciplineLevel!, e.target.value); }}
                                    className="h-7 w-24 rounded border border-slate-300 px-1 text-xs" />
                                </>
                              )}
                            </div>
                          </TableCell>
                        );
                      })()}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </section>
          ) : (
          <Table containerClassName="max-h-96">
            <TableHeader className="sticky top-0">
              <TableRow>
                <TableHead>Mã CB</TableHead>
                <TableHead>Họ và tên</TableHead>
                <TableHead>Tháng / Năm</TableHead>
                <TableHead>Xếp loại</TableHead>
                <TableHead>Kỷ luật</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(viewing?.items ?? []).map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs text-[#21409A]">{r.personalId}</TableCell>
                  <TableCell>{r.fullName}</TableCell>
                  <TableCell className="text-slate-600">Tháng {r.month}/{r.year}</TableCell>
                  <TableCell>{renderGradeBadge(r.rating)}</TableCell>
                  <TableCell>
                    {r.disciplineLevel ? (
                      <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700">
                        {DISCIPLINE_LABEL[r.disciplineLevel]}{r.disciplineDecision ? ` · QĐ ${r.disciplineDecision}` : ""}
                      </span>
                    ) : <span className="text-slate-400">-</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          )}
          {!isSchool && viewing?.status === "DRAFT" && (
            <DialogFooter className="items-center gap-2">
              {ownsBatch(viewing) ? (
                <Button className="gap-1 bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={acting} onClick={() => void submitDraft()}>
                  <Send className="h-4 w-4" />{UNIT_DIRECT_RATINGS ? "Ban hành" : "Gửi TC-HC"}
                </Button>
              ) : (
                <>
                  <span className="text-xs text-slate-600">Lô do {viewing.submittedByName ?? viewing.submittedBy} nạp — bạn chỉ xem.</span>
                  {isUnitHead && <Button variant="outline" disabled={acting} onClick={() => void takeOver(viewing)}>Tiếp quản lô</Button>}
                </>
              )}
            </DialogFooter>
          )}
          {isSchool && (viewing?.status === "SUBMITTED" || (viewing?.status === "DRAFT" && ratingDeadlinePassed)) && (
            <DialogFooter className="items-center gap-2">
              {viewing.status === "DRAFT" && (
                <span className="text-xs text-amber-800">Lô nháp khoa chưa gửi kịp hạn — ban hành là Phòng TC-HC xác nhận thay (tháng trống ghi "Không xếp loại").</span>
              )}
              {viewing.status === "SUBMITTED" && !ratingDeadlinePassed && (
                <Button variant="ghost" className="text-rose-700 hover:bg-rose-50" disabled={acting}
                  onClick={() => { setRejecting(viewing); setRejectReason(""); }}>
                  <Undo2 className="h-4 w-4" />Trả lại
                </Button>
              )}
              <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={acting} onClick={() => publish(viewing)}>
                <Send className="h-4 w-4" />Ban hành
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* Trả lại lô (bắt buộc lý do) */}
      <Dialog open={!!rejecting} onOpenChange={(o) => { if (!o) setRejecting(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Trả lại lô điểm — {rejecting?.departmentName}</DialogTitle>
            <DialogDescription>Người nạp sẽ nhận thông báo kèm lý do để sửa tệp và nạp lại.</DialogDescription>
          </DialogHeader>
          <Textarea aria-label="Lý do trả lại" placeholder="Ví dụ: Sai điểm tháng 3 của cán bộ CB012" value={rejectReason}
            maxLength={500} onChange={(e) => setRejectReason(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRejecting(null)}>Hủy</Button>
            <Button className="bg-rose-700 text-white hover:bg-rose-800" disabled={acting || !rejectReason.trim()} onClick={reject}>
              Trả lại
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ratings Data Table (điểm đã ban hành) */}
      <Card className="border border-slate-200 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base font-semibold">Điểm xếp loại đã ban hành trong đợt</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={refreshAll}
            className="text-xs gap-1 text-slate-600"
          >
            <RefreshCw className="h-4 w-4" /> Tải lại
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {loadingRatings ? (
            <div className="py-8 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
          ) : ratings.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">Chưa có dữ liệu xếp loại tháng trong đợt này.</div>
          ) : (
            <Table containerClassName="max-h-96">
              <TableHeader className="sticky top-0">
                <TableRow>
                  <TableHead>Mã CB</TableHead>
                  <TableHead>Họ và tên</TableHead>
                  <TableHead>Tháng / Năm</TableHead>
                  <TableHead>Xếp loại</TableHead>
                  <TableHead>Ghi chú</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ratings.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs font-medium text-[#21409A]">{r.personalId}</TableCell>
                    <TableCell className="font-medium">{r.fullName}</TableCell>
                    <TableCell className="text-slate-600">
                      Tháng {r.month}/{r.year}
                    </TableCell>
                    <TableCell>{renderGradeBadge(r.rating)}</TableCell>
                    <TableCell className="text-slate-500">{r.note || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {confirmDialog}
    </div>
  );
}
