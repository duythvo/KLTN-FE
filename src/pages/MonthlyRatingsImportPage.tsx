import { useState, useEffect } from "react";
import { UploadCloud, FileSpreadsheet, CheckCircle, AlertTriangle, AlertCircle, RefreshCw } from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, MonthlyRatingImportResultDto, MonthlyRatingResponseDto } from "@/services/evaluation.types";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";
import { EVALUATION_ADMIN_MESSAGES as MSG } from "@/constants/messages-evaluation-admin";

export default function MonthlyRatingsImportPage() {
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState<MonthlyRatingImportResultDto | null>(null);

  // Ratings Data List
  const [ratings, setRatings] = useState<MonthlyRatingResponseDto[]>([]);
  const [loadingRatings, setLoadingRatings] = useState(false);

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        setPeriods(data);
        const active = data.find((p) => p.status === "OPEN") || data[0];
        if (active) {
          setSelectedPeriodId(active.id);
        }
      })
      .catch((err) => toast.error(getErrorMessage(err, MSG.loadPeriodsFailed)));
  }, []);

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

  useEffect(() => {
    if (selectedPeriodId) {
      loadRatings(selectedPeriodId);
    }
  }, [selectedPeriodId]);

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

  const handleImport = async () => {
    if (!file) {
      toast.error(MSG.ratingFileRequired);
      return;
    }
    if (!selectedPeriodId) {
      toast.error(MSG.periodRequired);
      return;
    }

    setUploading(true);
    try {
      const result = await evaluationApi.importMonthlyRatings(file, selectedPeriodId);
      setImportResult(result);
      if (result.errorCount === 0) {
        toast.success(MSG.importRatingsSuccess(result.successCount));
      } else {
        toast.warning(MSG.importRatingsPartial(result.successCount, result.errorCount));
      }
      loadRatings(selectedPeriodId);
    } catch (err: unknown) {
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
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Xếp loại hàng tháng" }]}
        title="Nhập xếp loại hàng tháng"
      />

      {/* Select Period & Upload Area */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left: Upload Box */}
        <Card className="md:col-span-1 border border-slate-200 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-slate-900">Tải file xếp loại</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Đợt đánh giá</label>
              <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
                <SelectTrigger>
                  <SelectValue placeholder="Chọn đợt đánh giá" />
                </SelectTrigger>
                <SelectContent>
                  {periods.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.academicYear} - {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
              onClick={handleImport}
              disabled={uploading || !file || !selectedPeriodId}
              className="w-full bg-[#21409A] hover:bg-[#1a347d] text-white gap-1.5 shadow-xs"
            >
              {uploading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" /> Đang xử lý...
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4" /> Nhập dữ liệu
                </>
              )}
            </Button>

            <div className="pt-2 border-t border-slate-100">
              <a
                href="/templates/danh_gia_thang_chuan.xlsx"
                download="danh_gia_thang_chuan.xlsx"
                className="inline-flex items-center justify-center gap-1.5 w-full text-xs font-semibold text-[#21409A] bg-white hover:bg-slate-50 border border-slate-200 rounded-lg p-2.5 transition-colors"
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                Tải file mẫu
              </a>
            </div>
          </CardContent>
        </Card>

        {/* Right: Import Result Summary */}
        <Card className="md:col-span-2 border border-slate-200 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-slate-900">Kết quả nhập</CardTitle>
          </CardHeader>
          <CardContent>
            {!importResult ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                Chưa có lượt nhập nào. Chọn file và nhấn "Nhập dữ liệu".
              </div>
            ) : (
              <div className="space-y-4">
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
                          <TableHead>Mã cán bộ</TableHead>
                          <TableHead>Lý do</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {importResult.errors.map((err, idx) => (
                          <TableRow key={idx}>
                            <TableCell className="text-xs font-semibold text-slate-700">{err.rowNumber}</TableCell>
                            <TableCell className="text-xs font-mono text-red-600">{err.personalId}</TableCell>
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

      {/* Ratings Data Table */}
      <Card className="border border-slate-200 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base font-semibold text-slate-900">Dữ liệu xếp loại trong đợt</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadRatings(selectedPeriodId)}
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
    </div>
  );
}
