import { useState, useMemo, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import * as XLSX from "xlsx";
import {
  FileText,
  ArrowLeft,
  Download,
  Plus,
  Trash2,
  Sparkles,
  CheckCircle,
  FileDown,
  Loader2,
  Edit3,
  Table as TableIcon,
  Hash,
  Calendar,
  Type,
  PenTool,
  ChevronRight,
  Info,
  Check,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { formTemplateApi } from "@/features/formTemplates/api";
import type { TemplateFieldResponse } from "@/services/templateField.types";
import { toast } from "sonner";

// ── Types ─────────────────────────────────────────────────────────────────────

interface TableColumnDef {
  key: string;
  label: string;
  dataType?: string;
  fieldId?: string;
}

interface FormTableGroup {
  tableIndex: number;
  userTableNumber: number;
  tableName: string;
  columns: TableColumnDef[];
}

// ── Wide Multi-Row Table Component for Dedicated Page ─────────────────────────

interface WideTableSectionProps {
  tableGroup: FormTableGroup;
  rows: Record<string, string>[];
  onChange: (newRows: Record<string, string>[]) => void;
}

function WideTableSection({ tableGroup, rows, onChange }: WideTableSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const columns = tableGroup.columns;

  const currentRows = useMemo<Record<string, string>[]>(() => {
    if (rows && rows.length > 0) return rows;
    return [columns.reduce<Record<string, string>>((acc, col) => ({ ...acc, [col.key]: "" }), {})];
  }, [rows, columns]);

  const handleCellChange = (rowIndex: number, colKey: string, cellVal: string) => {
    const updated = [...currentRows];
    updated[rowIndex] = { ...updated[rowIndex], [colKey]: cellVal };
    onChange(updated);
  };

  const handleAddRow = () => {
    const newRow = columns.reduce<Record<string, string>>((acc, col) => ({ ...acc, [col.key]: "" }), {});
    const updated = [...currentRows, newRow];
    onChange(updated);
  };

  const handleRemoveRow = (rowIndex: number) => {
    if (currentRows.length <= 1) {
      toast.info("Bảng cần có ít nhất 1 dòng dữ liệu");
      return;
    }
    const updated = currentRows.filter((_, i) => i !== rowIndex);
    onChange(updated);
  };

  const handleClearAllRows = () => {
    const singleEmptyRow = [columns.reduce<Record<string, string>>((acc, col) => ({ ...acc, [col.key]: "" }), {})];
    onChange(singleEmptyRow);
    toast.info(`Đã làm trống dữ liệu ${tableGroup.tableName}`);
  };

  // Export template Excel file for user to fill
  const handleDownloadExcelTemplate = () => {
    try {
      const headers = columns.map((c) => `${c.label} [${c.key}]`);
      const sample1 = columns.map((c) => {
        if (c.dataType === "NUMBER") return "1000";
        if (c.dataType === "DATE") return "2026-10-22";
        return `Dữ liệu mẫu 1 (${c.label})`;
      });
      const sample2 = columns.map((c) => {
        if (c.dataType === "NUMBER") return "2000";
        if (c.dataType === "DATE") return "2026-10-23";
        return `Dữ liệu mẫu 2 (${c.label})`;
      });

      const wsData = [headers, sample1, sample2];
      const ws = XLSX.utils.aoa_to_sheet(wsData);
      ws["!cols"] = columns.map((c) => ({
        wch: Math.max(c.label.length + c.key.length + 8, 24),
      }));

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, `Bang_${tableGroup.userTableNumber}`);

      const fileName = `Mau_Nhap_Excel_Bang_${tableGroup.userTableNumber}.xlsx`;
      XLSX.writeFile(wb, fileName);
      toast.success(`Đã tải file Excel mẫu: ${fileName}`);
    } catch (err: any) {
      toast.error("Không thể tạo file Excel mẫu: " + err.message);
    }
  };

  // Import rows directly from user's Excel or CSV file (Auto-expands row count!)
  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        if (!rawJson || rawJson.length < 2) {
          toast.error("File Excel cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu");
          return;
        }

        const excelHeaders: any[] = rawJson[0] || [];
        const dataRows = rawJson.slice(1);

        // Map column indices by matching label or key, otherwise positional fallback
        const colMapping: number[] = columns.map((col, cIdx) => {
          const normKey = col.key.toLowerCase().trim();
          const normLabel = col.label.toLowerCase().trim();

          // 1. Exact match on label or key
          let foundIdx = excelHeaders.findIndex((h) => {
            const str = String(h || "").toLowerCase().trim();
            return str === normLabel || str === normKey;
          });

          // 2. Contains [key] or key or label
          if (foundIdx < 0) {
            foundIdx = excelHeaders.findIndex((h) => {
              const str = String(h || "").toLowerCase().trim();
              return str.includes(`[${normKey}]`) || str.includes(normKey) || str.includes(normLabel);
            });
          }

          // 3. Positional fallback (column 0 -> 0, 1 -> 1...)
          return foundIdx >= 0 ? foundIdx : cIdx;
        });

        const newRows: Record<string, string>[] = [];
        for (const row of dataRows) {
          if (!row || row.every((c) => c === undefined || c === null || String(c).trim() === "")) {
            continue;
          }
          const rowObj: Record<string, string> = {};
          columns.forEach((col, idx) => {
            const mappedIdx = colMapping[idx];
            const cellVal = mappedIdx < row.length ? row[mappedIdx] : "";
            rowObj[col.key] = cellVal != null ? String(cellVal).trim() : "";
          });
          newRows.push(rowObj);
        }

        if (newRows.length === 0) {
          toast.warning("Không tìm thấy dòng dữ liệu nào trong file Excel");
          return;
        }

        // Automatically expand the table rows to match all imported rows!
        onChange(newRows);
        toast.success(
          `Đã nạp thành công ${newRows.length} dòng vào ${tableGroup.tableName} từ file Excel!`
        );
      } catch (err: any) {
        toast.error("Lỗi khi đọc file Excel: " + err.message);
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <Card className="border border-purple-200/90 shadow-sm overflow-hidden bg-white">
      <CardHeader className="bg-gradient-to-r from-purple-50/80 via-white to-purple-50/40 border-b border-purple-100 py-4 px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-purple-600 text-white shadow-2xs">
              <TableIcon className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base sm:text-lg font-bold text-purple-950 flex items-center gap-2">
                <span>{tableGroup.tableName}</span>
                <Badge variant="outline" className="bg-purple-100 text-purple-800 border-purple-200 font-medium">
                  {currentRows.length} dòng × {columns.length} cột
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs text-purple-800/80 mt-0.5">
                Các cột tương ứng với các biến đã cấu hình trong mẫu. Bạn có thể nhập tay hoặc import trực tiếp từ Excel.
              </CardDescription>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx, .xls, .csv"
              onChange={handleImportExcel}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadExcelTemplate}
              className="h-8 text-xs font-semibold text-purple-800 bg-white border-purple-300 hover:bg-purple-50 gap-1.5 shadow-2xs cursor-pointer"
              title="Tải file Excel mẫu gồm tiêu đề các cột để nhập liệu"
            >
              <Download className="h-3.5 w-3.5 text-purple-600" />
              Tải mẫu Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 text-xs font-semibold text-emerald-800 bg-emerald-50/80 border-emerald-300 hover:bg-emerald-100 gap-1.5 shadow-2xs cursor-pointer"
              title="Nhập các dòng dữ liệu trực tiếp từ file Excel (tự động tăng dòng)"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              Nhập từ Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddRow}
              className="h-8 text-xs font-semibold text-indigo-800 bg-indigo-50/80 border-indigo-300 hover:bg-indigo-100 gap-1.5 shadow-2xs cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-indigo-600" />
              Thêm dòng
            </Button>
            {currentRows.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearAllRows}
                className="h-8 text-xs text-gray-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                title="Làm trống bảng"
              >
                Xóa hết
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Full-width Responsive Table Grid */}
        <div className="overflow-x-auto w-full custom-scrollbar">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-purple-100/60 border-b border-purple-200 text-left font-bold text-purple-950">
                <th className="py-3 px-3 w-12 text-center border-r border-purple-200/80 text-xs font-bold text-purple-900 bg-purple-100/80 sticky left-0 z-10">
                  STT
                </th>
                {columns.map((col) => (
                  <th key={col.key} className="py-3 px-4 border-r border-purple-200/80 last:border-r-0 min-w-[180px]">
                    <div className="font-bold text-gray-900 text-xs">{col.label}</div>
                    <div className="font-mono text-[10px] text-purple-700 font-semibold mt-0.5">[{col.key}]</div>
                  </th>
                ))}
                <th className="py-3 px-3 w-14 text-center text-xs font-bold text-purple-900">
                  Xóa
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-100">
              {currentRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-purple-50/40 transition-colors">
                  <td className="py-2.5 px-3 text-center font-mono font-bold text-xs text-purple-700 bg-purple-50/30 border-r border-purple-100 sticky left-0 z-10">
                    {rIdx + 1}
                  </td>
                  {columns.map((col) => (
                    <td key={col.key} className="py-2 px-3 border-r border-purple-100 last:border-r-0">
                      <Input
                        value={row[col.key] || ""}
                        onChange={(e) => handleCellChange(rIdx, col.key, e.target.value)}
                        placeholder={`Nhập ${col.label}...`}
                        className="h-8.5 text-xs bg-white border-gray-200 focus-visible:ring-purple-400 focus-visible:border-purple-400 rounded-md shadow-2xs"
                      />
                    </td>
                  ))}
                  <td className="py-2 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(rIdx)}
                      className="p-1.5 rounded-md text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Xóa dòng này"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Table Footer Banner */}
        <div className="bg-purple-50/40 border-t border-purple-100 px-6 py-2.5 flex items-center justify-between text-xs text-purple-800">
          <div className="flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-purple-600 shrink-0" />
            <span>
              <strong>Tự động tăng dòng:</strong> Bạn có thể tải file mẫu Excel về điền sẵn hàng chục hoặc hàng trăm dòng dữ liệu, sau đó bấm <strong>"Nhập từ Excel"</strong> để hệ thống tự động mở rộng số dòng tương ứng.
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleAddRow}
            className="h-6 text-xs font-semibold text-purple-900 hover:bg-purple-100 gap-1 cursor-pointer shrink-0"
          >
            <Plus className="h-3 w-3" />
            Thêm dòng tiếp theo
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main Page Component ───────────────────────────────────────────────────────

export default function TemplateTestFormPage() {
  const { id: templateId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [formData, setFormData] = useState<Record<string, string>>({});
  const [tableRowsMap, setTableRowsMap] = useState<Record<number, Record<string, string>[]>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedDocxUrl, setGeneratedDocxUrl] = useState<string | null>(null);
  const [generatedPdfUrl, setGeneratedPdfUrl] = useState<string | null>(null);

  // Fetch fields configured on this template
  const { data: runFields = [], isLoading: isLoadingFields } = useQuery({
    queryKey: ["run-fields", templateId],
    queryFn: () => formTemplateApi.getRunFields(templateId!).then((r) => r.data.result || []),
    enabled: !!templateId,
  });

  // Fetch template detail
  const { data: templateDetail, isLoading: isLoadingDetail } = useQuery({
    queryKey: ["template", templateId],
    queryFn: () => formTemplateApi.getById(templateId!).then((r) => r.data.result),
    enabled: !!templateId,
  });

  const displayName = templateDetail?.name || "Biểu mẫu";

  // Group fields into Normal Fields and Multi-Row Table Groups
  const { normalFields, tableGroups } = useMemo(() => {
    const normal: TemplateFieldResponse[] = [];
    const tableMap = new Map<number, TemplateFieldResponse[]>();

    runFields.forEach((field: TemplateFieldResponse) => {
      if (typeof field.tableIndex === "number" && field.tableIndex >= 0) {
        if (!tableMap.has(field.tableIndex)) {
          tableMap.set(field.tableIndex, []);
        }
        tableMap.get(field.tableIndex)!.push(field);
      } else if (field.dataType === "TABLE") {
        const fakeIdx = field.tableIndex ?? 999;
        if (!tableMap.has(fakeIdx)) {
          tableMap.set(fakeIdx, []);
        }
        tableMap.get(fakeIdx)!.push(field);
      } else {
        normal.push(field);
      }
    });

    const sortedIndices = Array.from(tableMap.keys()).sort((a, b) => a - b);
    const groups: FormTableGroup[] = sortedIndices.map((tIdx, idx) => {
      const userNum = idx + 1;
      const fields = tableMap.get(tIdx)!;

      let cols: TableColumnDef[] = [];
      if (fields.length === 1 && fields[0].dataType === "TABLE" && fields[0].tableColumns) {
        try {
          const parsed = JSON.parse(fields[0].tableColumns);
          if (Array.isArray(parsed) && parsed.length > 0) {
            cols = parsed.map((c: any, cIdx: number) => ({
              key: c.key || `cot_${cIdx + 1}`,
              label: c.label || `Cột ${cIdx + 1}`,
              dataType: "TEXT",
              fieldId: `${fields[0].id}_col_${cIdx}`,
            }));
          }
        } catch {}
      } else {
        cols = fields.map((f, fIdx) => ({
          key: f.fieldKey,
          label: f.label || `Cột ${userNum}.${fIdx + 1}`,
          dataType: f.dataType || "TEXT",
          fieldId: f.id,
        }));
        cols.sort((a, b) => {
          const mA = a.key.match(/_(\d+)$/);
          const mB = b.key.match(/_(\d+)$/);
          if (mA && mB) return parseInt(mA[1], 10) - parseInt(mB[1], 10);
          return a.key.localeCompare(b.key);
        });
      }

      return {
        tableIndex: tIdx,
        userTableNumber: userNum,
        tableName: `Bảng ${userNum}`,
        columns: cols,
      };
    });

    return { normalFields: normal, tableGroups: groups };
  }, [runFields]);

  // Pre-fill user profile fields once when loaded
  useEffect(() => {
    if (runFields.length > 0 && Object.keys(formData).length === 0) {
      const initial: Record<string, string> = {};
      runFields.forEach((f: TemplateFieldResponse) => {
        const key = f.fieldKey.toLowerCase();
        if (key.includes("ten") || key.includes("name") || key.includes("tac_gia") || key.includes("giang_vien")) {
          if (user?.fullName) initial[f.fieldKey] = user.fullName;
        } else if (key.includes("email") && user?.email) {
          initial[f.fieldKey] = user.email;
        } else if ((key.includes("khoa") || key.includes("don_vi")) && user?.departmentName) {
          initial[f.fieldKey] = user.departmentName;
        } else if ((key.includes("sdt") || key.includes("dien_thoai")) && user?.phoneNumber) {
          initial[f.fieldKey] = user.phoneNumber;
        } else if ((key.includes("ma_so") || key.includes("personal_id")) && user?.personalId) {
          initial[f.fieldKey] = user.personalId;
        } else if (f.dataType === "DATE" || key.includes("ngay")) {
          initial[f.fieldKey] = format(new Date(), "yyyy-MM-dd");
        }
      });
      if (Object.keys(initial).length > 0) {
        setFormData(initial);
      }
    }
  }, [runFields, user]);

  // Quick Autofill sample values for both scalar fields and multi-row tables
  const handleQuickAutofill = () => {
    const sample: Record<string, string> = {};
    const sampleTables: Record<number, Record<string, string>[]> = {};

    // 1. Populate multi-row sample data for each table
    tableGroups.forEach((tg) => {
      const r1: Record<string, string> = {};
      const r2: Record<string, string> = {};
      const r3: Record<string, string> = {};
      tg.columns.forEach((c) => {
        r1[c.key] = `Dữ liệu mẫu dòng 1 (${c.label})`;
        r2[c.key] = `Dữ liệu mẫu dòng 2 (${c.label})`;
        r3[c.key] = `Dữ liệu mẫu dòng 3 (${c.label})`;
      });
      sampleTables[tg.tableIndex] = [r1, r2, r3];
    });
    setTableRowsMap((prev) => ({ ...prev, ...sampleTables }));

    // 2. Populate normal fields
    normalFields.forEach((f: TemplateFieldResponse) => {
      const key = f.fieldKey.toLowerCase();

      if (f.dataType === "DATE" || key.includes("ngay") || key.includes("date")) {
        sample[f.fieldKey] = format(new Date(), "yyyy-MM-dd");
      } else if (f.dataType === "NUMBER" || key.includes("tien") || key.includes("so") || key.includes("nam")) {
        sample[f.fieldKey] = key.includes("nam") ? String(new Date().getFullYear()) : "50000000";
      } else if (f.dataType === "IMAGE" || key.includes("chu_ky") || key.includes("sign")) {
        sample[f.fieldKey] =
          "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='120' viewBox='0 0 240 120'><path d='M20,80 Q50,20 90,60 T160,50 T220,70' fill='none' stroke='%2321409A' stroke-width='4'/><text x='30' y='105' font-family='serif' font-size='14' font-style='italic' fill='%231e3a8a'>" +
          (user?.fullName || "Nguyễn Văn A") +
          " (Đã ký điện tử)</text></svg>";
      } else if (key.includes("ten") || key.includes("name") || key.includes("tac_gia") || key.includes("giang_vien") || key.includes("chu_nhiem")) {
        sample[f.fieldKey] = user?.fullName || "TS. Nguyễn Văn A";
      } else if (key.includes("khoa") || key.includes("don_vi") || key.includes("phong")) {
        sample[f.fieldKey] = user?.departmentName || "Khoa Công nghệ Thông tin";
      } else if (key.includes("email")) {
        sample[f.fieldKey] = user?.email || "user@iuh.edu.vn";
      } else if (key.includes("sdt") || key.includes("dien_thoai") || key.includes("phone")) {
        sample[f.fieldKey] = user?.phoneNumber || "0912345678";
      } else if (key.includes("ma_so") || key.includes("personal_id") || key.includes("mssv") || key.includes("msgv")) {
        sample[f.fieldKey] = user?.personalId || "GV01234";
      } else if (key.includes("nam_hoc")) {
        sample[f.fieldKey] = `${new Date().getFullYear()} - ${new Date().getFullYear() + 1}`;
      } else if (key.includes("sang_kien") || key.includes("de_tai")) {
        sample[f.fieldKey] = "Ứng dụng chuyển đổi số và tự động hóa trong quản lý đề tài nghiên cứu khoa học cấp trường";
      } else {
        sample[f.fieldKey] = f.label ? `Dữ liệu mẫu cho ${f.label}` : "Nội dung văn bản thử nghiệm";
      }
    });

    setFormData((prev) => ({ ...prev, ...sample }));
    toast.success(`Đã tự động nạp dữ liệu thông minh cho các trường và ${tableGroups.length} bảng dữ liệu!`);
  };

  // Generate Document
  const handleGenerate = async () => {
    if (!templateId) return;
    setIsGenerating(true);
    try {
      const payload: Record<string, any> = { ...formData };

      // Append multi-row table data under various keys for backend compatibility
      tableGroups.forEach((tg) => {
        const rows = tableRowsMap[tg.tableIndex] || [
          tg.columns.reduce((acc, col) => ({ ...acc, [col.key]: "" }), {}),
        ];
        payload[`table_${tg.tableIndex}`] = rows;
        payload[`bang_${tg.userTableNumber}`] = rows;
        payload[`table_${tg.userTableNumber}`] = rows;

        // Scalar fallback: first row's value for each column
        tg.columns.forEach((col) => {
          if (!payload[col.key]) {
            payload[col.key] = rows[0]?.[col.key] || "";
          }
        });

        // Legacy or single TABLE type
        const tf = runFields.find((f) => f.tableIndex === tg.tableIndex && f.dataType === "TABLE");
        if (tf) {
          payload[tf.fieldKey] = JSON.stringify(rows);
        }
      });

      const res = await formTemplateApi.generateV2(templateId, payload);
      const result = res.data?.result;
      if (result?.docxPresignedUrl) {
        setGeneratedDocxUrl(result.docxPresignedUrl);
      }
      if (result?.pdfPresignedUrl) {
        setGeneratedPdfUrl(result.pdfPresignedUrl);
      }
      toast.success("Tạo tài liệu thử nghiệm thành công! Đang tải file về máy...");
      if (result?.docxPresignedUrl) {
        const link = document.createElement("a");
        link.href = result.docxPresignedUrl;
        link.setAttribute("download", `ket_qua_${templateDetail?.originalFileName || "document.docx"}`);
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Không thể tạo tài liệu thử nghiệm");
    } finally {
      setIsGenerating(false);
    }
  };

  if (isLoadingFields || isLoadingDetail) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-gray-500">
        <Loader2 className="h-10 w-10 animate-spin text-[#21409A] mb-3" />
        <p className="text-sm font-medium">Đang tải cấu hình biểu mẫu và danh sách biến...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* ── Top Navigation & Breadcrumbs ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <button
              type="button"
              onClick={() => navigate("/innovation-rounds?tab=templates")}
              className="hover:text-[#21409A] transition-colors"
            >
              Mẫu biểu mẫu
            </button>
            <ChevronRight className="h-3 w-3" />
            <span className="text-gray-700 font-medium truncate max-w-xs">{displayName}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-[#21409A] font-semibold">Điền & Thử nghiệm Form</span>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate(-1)}
              className="h-8 w-8 text-gray-600 border-gray-300 hover:bg-gray-100 rounded-lg cursor-pointer"
              title="Quay lại"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2.5">
                <FileText className="h-6 w-6 text-[#21409A]" />
                <span>Thử nghiệm Form: {displayName}</span>
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Trang nhập liệu toàn màn hình • Tự động sinh từ {runFields.length} biến cấu hình • Hỗ trợ bảng dữ liệu lớn & Import Excel
                {user?.fullName && (
                  <span className="ml-2 font-medium text-teal-700">
                    (Áp dụng thông tin: {user.fullName})
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Primary Actions Header */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/templates/${templateId}/visual-editor`)}
            className="h-9 px-3 text-xs font-semibold text-gray-700 border-gray-300 hover:bg-gray-100 gap-1.5 shadow-2xs cursor-pointer"
            title="Quay lại trình soạn thảo trực quan Microsoft Word"
          >
            <Edit3 className="h-3.5 w-3.5 text-blue-600" />
            Soạn thảo mẫu
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleQuickAutofill}
            disabled={runFields.length === 0}
            className="h-9 px-3.5 text-xs font-semibold text-[#21409A] border-blue-200 hover:bg-blue-50 gap-1.5 shadow-2xs cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-amber-500" />
            Nạp dữ liệu mẫu nhanh
          </Button>

          <Button
            size="sm"
            onClick={handleGenerate}
            disabled={isGenerating || runFields.length === 0}
            className="h-9 px-4 text-xs font-bold text-white bg-gradient-to-r from-[#21409A] to-indigo-700 hover:from-[#1b347d] hover:to-indigo-800 gap-2 shadow-md cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin text-white" />
            ) : (
              <FileDown className="h-4 w-4 text-white" />
            )}
            Tạo & Xuất tài liệu
          </Button>
        </div>
      </div>

      {/* ── Success Result Banner (when doc is generated) ── */}
      {(generatedDocxUrl || generatedPdfUrl) && (
        <Card className="border-2 border-emerald-400 bg-emerald-50/80 shadow-md overflow-hidden">
          <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-base">
                <CheckCircle className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>Tài liệu đã được xuất thành công từ biểu mẫu và dữ liệu bạn đã nhập!</span>
              </div>
              <p className="text-xs text-emerald-800">
                Hệ thống đã tự động thay thế toàn bộ biến và nhân bản các dòng bảng tương ứng. Tải file về máy để kiểm tra:
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              {generatedDocxUrl && (
                <Button
                  size="sm"
                  onClick={() => window.open(generatedDocxUrl, "_blank")}
                  className="bg-[#21409A] hover:bg-[#1b347d] text-white text-xs h-9 px-3.5 gap-2 font-semibold shadow-sm cursor-pointer"
                >
                  <FileDown className="h-4 w-4" />
                  Tải file Word (.docx)
                </Button>
              )}
              {generatedPdfUrl && (
                <Button
                  size="sm"
                  onClick={() => window.open(generatedPdfUrl, "_blank")}
                  className="bg-rose-600 hover:bg-rose-700 text-white text-xs h-9 px-3.5 gap-2 font-semibold shadow-sm cursor-pointer"
                >
                  <FileDown className="h-4 w-4" />
                  Tải file PDF (.pdf)
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {runFields.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-2 border-gray-300 bg-white">
          <FileText className="h-12 w-12 mx-auto text-gray-400 mb-3" />
          <h3 className="text-base font-bold text-gray-800">Chưa có biến nào được cấu hình</h3>
          <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
            Biểu mẫu này chưa có biến dữ liệu nào. Vui lòng mở "Soạn thảo mẫu" để chèn biến hoặc chèn bảng trước khi điền form thử nghiệm.
          </p>
          <Button
            onClick={() => navigate(`/templates/${templateId}/visual-editor`)}
            className="mt-4 bg-[#21409A] hover:bg-[#21409A]/90 text-white text-xs cursor-pointer"
          >
            Mở trình soạn thảo mẫu
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* ── Section 1: Normal Scalar Fields ── */}
          {normalFields.length > 0 && (
            <Card className="border border-gray-200 shadow-xs bg-white">
              <CardHeader className="py-4 px-6 border-b border-gray-100 bg-slate-50/60">
                <CardTitle className="text-base font-bold text-gray-900 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Type className="h-4 w-4 text-[#21409A]" />
                    Thông tin cơ bản ({normalFields.length} trường)
                  </span>
                  <Badge variant="outline" className="text-xs bg-white font-normal text-gray-600">
                    Điền các biến văn bản, số, ngày tháng, chữ ký
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {normalFields.map((field) => {
                    const val = formData[field.fieldKey] || "";

                    return (
                      <div
                        key={field.id}
                        className="p-4 rounded-xl border border-gray-200/90 bg-white hover:border-blue-200 hover:shadow-xs transition-all space-y-2.5"
                      >
                        <Label className="text-xs font-bold text-gray-800 flex items-center justify-between flex-wrap gap-1">
                          <span className="flex items-center gap-1.5 truncate">
                            {field.dataType === "NUMBER" && <Hash className="h-3.5 w-3.5 text-amber-600 shrink-0" />}
                            {field.dataType === "DATE" && <Calendar className="h-3.5 w-3.5 text-green-600 shrink-0" />}
                            {field.dataType === "TEXT" && <Type className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                            {field.dataType === "IMAGE" && <PenTool className="h-3.5 w-3.5 text-rose-600 shrink-0" />}
                            <span className="truncate">{field.label}</span>
                          </span>
                          <span className="font-mono text-[10px] text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded font-semibold shrink-0">
                            [{field.fieldKey}]
                          </span>
                        </Label>

                        {field.dataType === "DATE" ? (
                          <Input
                            type="date"
                            value={val}
                            onChange={(e) => setFormData({ ...formData, [field.fieldKey]: e.target.value })}
                            className="bg-white text-xs h-9"
                          />
                        ) : field.dataType === "NUMBER" ? (
                          <Input
                            type="number"
                            placeholder="Nhập số..."
                            value={val}
                            onChange={(e) => setFormData({ ...formData, [field.fieldKey]: e.target.value })}
                            className="bg-white text-xs h-9 font-mono"
                          />
                        ) : field.dataType === "IMAGE" ? (
                          <div className="rounded-lg border border-rose-200 bg-rose-50/30 p-3 space-y-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-600 font-medium">Chữ ký số (tỉ lệ 3×4 cm)</span>
                              {val ? (
                                <span className="text-emerald-600 font-semibold text-[11px] flex items-center gap-1">
                                  <Check className="h-3 w-3" /> Đã nạp chữ ký
                                </span>
                              ) : (
                                <span className="text-amber-600 text-[11px]">Chưa có ảnh</span>
                              )}
                            </div>
                            {val && (
                              <div className="flex items-center justify-center p-2 bg-white rounded border border-gray-200">
                                <img
                                  src={val}
                                  alt="Signature Preview"
                                  className="max-h-20 object-contain border border-dashed border-rose-300 p-1 rounded bg-gray-50"
                                />
                              </div>
                            )}
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="text-xs h-7.5 bg-white border-rose-200 hover:bg-rose-50 text-rose-800 cursor-pointer"
                                onClick={() => {
                                  const input = document.createElement("input");
                                  input.type = "file";
                                  input.accept = "image/*";
                                  input.onchange = (e: any) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      const reader = new FileReader();
                                      reader.onload = (re) => {
                                        setFormData({ ...formData, [field.fieldKey]: re.target?.result as string });
                                        toast.success("Đã nạp ảnh chữ ký");
                                      };
                                      reader.readAsDataURL(file);
                                    }
                                  };
                                  input.click();
                                }}
                              >
                                Tải ảnh lên
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-xs h-7.5 text-gray-500 hover:text-gray-800 cursor-pointer"
                                onClick={() => {
                                  setFormData({
                                    ...formData,
                                    [field.fieldKey]:
                                      "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='120' viewBox='0 0 240 120'><path d='M20,80 Q50,20 90,60 T160,50 T220,70' fill='none' stroke='%2321409A' stroke-width='4'/><text x='30' y='105' font-family='serif' font-size='14' font-style='italic' fill='%231e3a8a'>" +
                                      (user?.fullName || "Chữ ký mẫu") +
                                      "</text></svg>",
                                  });
                                  toast.info("Đã dùng chữ ký mẫu");
                                }}
                              >
                                Dùng chữ ký mẫu
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <Input
                            placeholder={`Nhập ${field.label}...`}
                            value={val}
                            onChange={(e) => setFormData({ ...formData, [field.fieldKey]: e.target.value })}
                            className="bg-white text-xs h-9"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── Section 2: Full-Width Multi-Row Tables with Excel Import/Export ── */}
          {tableGroups.map((tg) => {
            const currentRows = tableRowsMap[tg.tableIndex] || [
              tg.columns.reduce<Record<string, string>>((acc, col) => ({ ...acc, [col.key]: "" }), {}),
            ];
            return (
              <WideTableSection
                key={tg.tableIndex}
                tableGroup={tg}
                rows={currentRows}
                onChange={(newRows) =>
                  setTableRowsMap((prev) => ({ ...prev, [tg.tableIndex]: newRows }))
                }
              />
            );
          })}

          {/* ── Bottom Sticky-like Action Footer ── */}
          <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-gray-600 flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                Sẵn sàng tạo tài liệu: <strong>{normalFields.length}</strong> trường đơn lẻ và{" "}
                <strong>{tableGroups.length}</strong> bảng dữ liệu động.
              </span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleQuickAutofill}
                className="h-9 px-4 text-xs font-semibold text-[#21409A] border-blue-200 hover:bg-blue-50 cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-amber-500 mr-1.5" />
                Nạp dữ liệu mẫu
              </Button>

              <Button
                size="sm"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="h-9 px-5 text-xs font-bold text-white bg-gradient-to-r from-[#21409A] to-indigo-700 hover:from-[#1b347d] hover:to-indigo-800 gap-2 shadow-md cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                ) : (
                  <FileDown className="h-4 w-4 text-white" />
                )}
                Tạo & Xuất tài liệu (.docx / .pdf)
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
