import { useState, useEffect } from "react";
import { UploadCloud, FileSpreadsheet, CheckCircle, AlertTriangle, AlertCircle, RefreshCw } from "lucide-react";
import { evaluationApi } from "@/features/evaluation/api";
import type { PeriodResponseDto, MonthlyRatingImportResultDto, MonthlyRatingResponseDto } from "@/services/evaluation.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils";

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
      .catch((err) => toast.error(err.message || "Lỗi tải đợt đánh giá"));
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
        toast.error("Vui lòng chỉ chọn file Excel (.xlsx, .xls) hoặc CSV");
        return;
      }
      setFile(selected);
      setImportResult(null);
    }
  };

  const handleImport = async () => {
    if (!file) {
      toast.error("Vui lòng chọn file Excel trước khi import");
      return;
    }
    if (!selectedPeriodId) {
      toast.error("Vui lòng chọn đợt đánh giá");
      return;
    }

    setUploading(true);
    try {
      const result = await evaluationApi.importMonthlyRatings(file, selectedPeriodId);
      setImportResult(result);
      if (result.errorCount === 0) {
        toast.success(`Import thành công trọn vẹn ${result.successCount} cán bộ!`);
      } else {
        toast.warning(`Import hoàn tất với ${result.successCount} thành công và ${result.errorCount} dòng lỗi.`);
      }
      loadRatings(selectedPeriodId);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Import thất bại"));
    } finally {
      setUploading(false);
    }
  };

  const renderGradeBadge = (grade: string) => {
    switch (grade) {
      case "A":
        return <Badge className="bg-blue-600 text-white font-bold">Loại A</Badge>;
      case "B":
        return <Badge className="bg-emerald-600 text-white font-bold">Loại B</Badge>;
      case "C":
        return <Badge className="bg-amber-600 text-white font-bold">Loại C</Badge>;
      case "D":
        return <Badge className="bg-red-600 text-white font-bold">Loại D</Badge>;
      case "NGHI_THAI_SAN":
        return <Badge variant="secondary" className="bg-pink-100 text-pink-700">Thai sản</Badge>;
      case "NGHI_OM":
        return <Badge variant="secondary" className="bg-orange-100 text-orange-700">Nghỉ ốm</Badge>;
      default:
        return <Badge variant="outline">{grade}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b pb-4">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <FileSpreadsheet className="h-6 w-6 text-[#21409A]" />
          Nạp Dữ liệu Xếp loại Hàng tháng từ Excel
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Hỗ trợ biểu mẫu Excel dạng ma trận 12 tháng hoặc danh sách theo dòng từ Phòng TC-HC.
        </p>
      </div>

      {/* Select Period & Upload Area */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left: Upload Box */}
        <Card className="md:col-span-1 border border-slate-200">
          <CardHeader>
            <CardTitle className="text-base text-slate-800">1. Chọn đợt & Tải file</CardTitle>
            <CardDescription>Chọn đợt đánh giá cần nạp dữ liệu</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Đợt đánh giá:</label>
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
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">File Excel dữ liệu tháng:</label>
              <div className="border-2 border-dashed border-slate-300 hover:border-[#21409A] rounded-xl p-4 text-center cursor-pointer transition-colors bg-slate-50/50">
                <input
                  type="file"
                  id="excelFile"
                  className="hidden"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileChange}
                />
                <label htmlFor="excelFile" className="cursor-pointer">
                  <UploadCloud className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                  <span className="text-xs font-medium text-slate-700 block">
                    {file ? file.name : "Nhấn để chọn hoặc kéo thả file Excel vào đây"}
                  </span>
                  <span className="text-[11px] text-slate-400 mt-1 block">.xlsx, .xls, .csv (tối đa 15MB)</span>
                </label>
              </div>
            </div>

            <Button
              onClick={handleImport}
              disabled={uploading || !file || !selectedPeriodId}
              className="w-full bg-[#21409A] hover:bg-[#1a347d] text-white flex items-center justify-center gap-1.5 shadow-sm"
            >
              {uploading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" /> Đang xử lý...
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4" /> Tiến hành Import
                </>
              )}
            </Button>

            <div className="pt-2 border-t border-slate-100">
              <a
                href="/templates/danh_gia_thang_chuan.xlsx"
                download="danh_gia_thang_chuan.xlsx"
                className="inline-flex items-center justify-center gap-1.5 w-full text-xs font-semibold text-[#21409A] bg-blue-50/80 hover:bg-blue-100/80 border border-blue-200 rounded-lg p-2.5 transition-colors text-center"
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#21409A]" />
                <span>Tải file mẫu chuẩn (Test trần 15% & Điểm C/D/Kỷ luật)</span>
              </a>
              <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed text-center">
                Đã cấu hình đủ 18 cán bộ viên chức: 13 LĐTT Khoa CNTT (trần 1 CSTĐCS), 1 dính C, 1 dính D, 1 kỷ luật, 1 thai sản.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Right: Import Result Summary */}
        <Card className="md:col-span-2 border border-slate-200">
          <CardHeader>
            <CardTitle className="text-base text-slate-800">2. Kết quả đối soát & Nhật ký nạp</CardTitle>
            <CardDescription>Báo cáo tính hợp lệ của từng dòng dữ liệu</CardDescription>
          </CardHeader>
          <CardContent>
            {!importResult ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                Chưa có dữ liệu lượt import mới. Vui lòng chọn file và nhấn "Tiến hành Import".
              </div>
            ) : (
              <div className="space-y-4">
                {/* Stats Cards */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-center">
                    <span className="text-xs text-slate-500 block">Tổng số dòng</span>
                    <span className="text-xl font-bold text-slate-800">{importResult.totalRows}</span>
                  </div>
                  <div className="bg-emerald-50 p-3.5 rounded-lg border border-emerald-200 text-center">
                    <span className="text-xs text-emerald-600 block flex items-center justify-center gap-1">
                      <CheckCircle className="h-3.5 w-3.5" /> Thành công
                    </span>
                    <span className="text-xl font-bold text-emerald-700">{importResult.successCount}</span>
                  </div>
                  <div className="bg-red-50 p-3.5 rounded-lg border border-red-200 text-center">
                    <span className="text-xs text-red-600 block flex items-center justify-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5" /> Lỗi dòng
                    </span>
                    <span className="text-xl font-bold text-red-700">{importResult.errorCount}</span>
                  </div>
                </div>

                {/* Error Table if any */}
                {importResult.errors.length > 0 && (
                  <div className="border border-red-200 rounded-lg overflow-hidden">
                    <div className="bg-red-100/70 px-3 py-2 text-xs font-bold text-red-800 flex items-center gap-1.5">
                      <AlertCircle className="h-4 w-4" /> Danh sách dòng không thể nạp ({importResult.errors.length})
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-red-100 text-slate-600">
                          <tr>
                            <th className="py-2 px-3">Dòng</th>
                            <th className="py-2 px-3">Mã cán bộ</th>
                            <th className="py-2 px-3">Lý do từ chối</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {importResult.errors.map((err, idx) => (
                            <tr key={idx} className="hover:bg-red-50/40">
                              <td className="py-2 px-3 font-semibold text-slate-700">{err.rowNumber}</td>
                              <td className="py-2 px-3 font-mono text-red-700">{err.personalId}</td>
                              <td className="py-2 px-3 text-slate-600">{err.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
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
          <div>
            <CardTitle className="text-base text-slate-800 font-semibold">Dữ liệu xếp loại tháng hiện có trong đợt</CardTitle>
            <CardDescription>Danh sách các bản ghi điểm tháng đã được nạp vào hệ thống</CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadRatings(selectedPeriodId)}
            className="text-xs flex items-center gap-1 text-slate-600"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Tải lại
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {loadingRatings ? (
            <div className="py-8 text-center text-sm text-slate-500">Đang tải dữ liệu...</div>
          ) : ratings.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-400">Chưa có bản ghi xếp loại tháng nào trong đợt này.</div>
          ) : (
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-semibold sticky top-0 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Mã CB</th>
                    <th className="py-2.5 px-3">Họ và tên</th>
                    <th className="py-2.5 px-3">Tháng / Năm</th>
                    <th className="py-2.5 px-3">Xếp loại</th>
                    <th className="py-2.5 px-3">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ratings.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-medium text-[#21409A]">{r.personalId}</td>
                      <td className="py-2 px-3 font-medium text-slate-800">{r.fullName}</td>
                      <td className="py-2 px-3 text-slate-600">
                        Tháng {r.month}/{r.year}
                      </td>
                      <td className="py-2 px-3">{renderGradeBadge(r.rating)}</td>
                      <td className="py-2 px-3 text-slate-500">{r.note || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
