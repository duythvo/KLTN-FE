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
  CheckCircle,
  FileDown,
  Loader2,
  Edit3,
  Hash,
  Calendar,
  Type,
  Image as ImageIcon,
  ChevronRight,
  Check,
  FileSpreadsheet,
  Upload,
  Paperclip,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { formTemplateApi } from "@/features/formTemplates/api";
import { generateSampleSignatureBlob } from "@/features/formTemplates/utils/signatureUtils";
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
  normalFields?: TemplateFieldResponse[];
  formData?: Record<string, string>;
  onScalarImport?: (scalarData: Record<string, string>) => void;
}

function WideTableSection({ tableGroup, rows, onChange, normalFields, formData, onScalarImport }: WideTableSectionProps) {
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
      const wb = XLSX.utils.book_new();

      // If normalFields exist, add Thong_Tin_Chung sheet so scalar fields (like khoa_vien) are also exported!
      if (normalFields && normalFields.length > 0) {
        const scalarCols = normalFields.filter((f) => f.dataType !== "IMAGE");
        const sHeaders = scalarCols.map((c) => `${c.label || c.fieldKey} [${c.fieldKey}]`);
        const sRow = scalarCols.map((c) => formData?.[c.fieldKey] || `Dữ liệu mẫu cho ${c.label || c.fieldKey}`);
        const wsScalar = XLSX.utils.aoa_to_sheet([sHeaders, sRow]);
        wsScalar["!cols"] = scalarCols.map((c) => ({
          wch: Math.max((c.label || "").length + c.fieldKey.length + 8, 26),
        }));
        XLSX.utils.book_append_sheet(wb, wsScalar, "Thong_Tin_Chung");
      }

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
        // 1. If Thong_Tin_Chung sheet exists, import scalar fields
        if (onScalarImport && normalFields && normalFields.length > 0) {
          const generalSheet = workbook.SheetNames.find(
            (s) => s.toLowerCase().includes("thong_tin") || s.toLowerCase().includes("chung")
          );
          if (generalSheet && workbook.Sheets[generalSheet]) {
            const sJson: any[][] = XLSX.utils.sheet_to_json(workbook.Sheets[generalSheet], { header: 1 });
            if (sJson && sJson.length >= 2) {
              const sHeaders: any[] = sJson[0] || [];
              const sRow: any[] = sJson[1] || [];
              const scalarData: Record<string, string> = {};
              normalFields.forEach((f) => {
                const k = f.fieldKey.toLowerCase().trim();
                const l = (f.label || "").toLowerCase().trim();
                const hIdx = sHeaders.findIndex((h) => {
                  const s = String(h || "").toLowerCase().trim();
                  return s.includes(`[${k}]`) || s === k || s === l;
                });
                if (hIdx >= 0 && hIdx < sRow.length && sRow[hIdx] != null && String(sRow[hIdx]).trim() !== "") {
                  scalarData[f.fieldKey] = String(sRow[hIdx]).trim();
                }
              });
              if (Object.keys(scalarData).length > 0) {
                onScalarImport(scalarData);
              }
            }
          }
        }

        // 2. Locate table sheet
        const tableSheetName =
          workbook.SheetNames.find(
            (name) =>
              name.toLowerCase().includes(`bang_${tableGroup.userTableNumber}`) ||
              name.toLowerCase().includes(`bang ${tableGroup.userTableNumber}`) ||
              name.toLowerCase().includes(`table_${tableGroup.userTableNumber}`)
          ) ||
          (workbook.SheetNames.length > 1 && workbook.SheetNames[0].toLowerCase().includes("thong_tin")
            ? workbook.SheetNames[1]
            : workbook.SheetNames[0]);

        const worksheet = workbook.Sheets[tableSheetName];
        const rawJson: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        if (!rawJson || rawJson.length < 2) {
          toast.error("File Excel cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu");
          return;
        }

        const excelHeaders: any[] = rawJson[0] || [];
        const dataRows = rawJson.slice(1);

        // Also check if any header in this sheet matches a scalar field
        if (onScalarImport && normalFields && normalFields.length > 0 && dataRows.length > 0) {
          const firstRow = dataRows[0];
          const scalarData: Record<string, string> = {};
          normalFields.forEach((f) => {
            const k = f.fieldKey.toLowerCase().trim();
            const l = (f.label || "").toLowerCase().trim();
            const hIdx = excelHeaders.findIndex((h) => {
              const s = String(h || "").toLowerCase().trim();
              return s.includes(`[${k}]`) || s === k || s === l;
            });
            if (hIdx >= 0 && hIdx < firstRow.length && firstRow[hIdx] != null && String(firstRow[hIdx]).trim() !== "") {
              scalarData[f.fieldKey] = String(firstRow[hIdx]).trim();
            }
          });
          if (Object.keys(scalarData).length > 0) {
            onScalarImport(scalarData);
          }
        }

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
    <Card className="border border-slate-200 bg-white shadow-2xs rounded-xl overflow-hidden">
      <CardHeader className="bg-slate-50/80 border-b border-slate-200 py-3.5 px-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <span>{tableGroup.tableName}</span>
              <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 text-xs font-normal">
                {currentRows.length} dòng × {columns.length} cột
              </Badge>
            </CardTitle>
          </div>

          {/* Action buttons - no wrap, no button text breaking */}
          <div className="flex items-center gap-2 shrink-0 flex-nowrap">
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
              className="h-8 text-xs font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-50 gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
              title="Tải file Excel mẫu gồm tiêu đề các cột để nhập liệu"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              Tải mẫu Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 text-xs font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-50 gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
              title="Nhập các dòng dữ liệu trực tiếp từ file Excel"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              Nhập từ Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddRow}
              className="h-8 text-xs font-medium text-[#21409A] bg-blue-50/60 border-blue-200 hover:bg-blue-100/70 gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 text-[#21409A]" />
              Thêm dòng
            </Button>
            {currentRows.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearAllRows}
                className="h-8 text-xs text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer whitespace-nowrap shrink-0"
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
              <tr className="bg-slate-50 border-b border-slate-200 text-left font-semibold text-slate-700">
                <th className="py-2.5 px-3 w-12 text-center border-r border-slate-200 text-xs font-semibold text-slate-600 bg-slate-50 sticky left-0 z-10">
                  STT
                </th>
                {columns.map((col) => (
                  <th key={col.key} className="py-2.5 px-4 border-r border-slate-200 last:border-r-0 min-w-[180px]">
                    <div className="font-semibold text-slate-800 text-xs">{col.label}</div>
                    <div className="font-mono text-[11px] text-slate-400 font-normal mt-0.5">[{col.key}]</div>
                  </th>
                ))}
                <th className="py-2.5 px-3 w-14 text-center text-xs font-semibold text-slate-600">
                  Xóa
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-2 px-3 text-center font-mono font-medium text-xs text-slate-500 bg-slate-50/40 border-r border-slate-200 sticky left-0 z-10">
                    {rIdx + 1}
                  </td>
                  {columns.map((col) => (
                    <td key={col.key} className="py-2 px-3 border-r border-slate-100 last:border-r-0">
                      <Input
                        value={row[col.key] || ""}
                        onChange={(e) => handleCellChange(rIdx, col.key, e.target.value)}
                        placeholder={`Nhập ${col.label}...`}
                        className="h-8 text-xs bg-white border-slate-200 focus-visible:ring-1 focus-visible:ring-[#21409A] focus-visible:border-[#21409A] rounded-md shadow-2xs"
                      />
                    </td>
                  ))}
                  <td className="py-2 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(rIdx)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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

        {/* Minimal Footer */}
        <div className="bg-slate-50/50 border-t border-slate-200 px-5 py-2 flex items-center justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleAddRow}
            className="h-7 text-xs font-medium text-[#21409A] hover:bg-blue-50 gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="h-3 w-3" />
            Thêm dòng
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
  const [imagePreviews, setImagePreviews] = useState<Record<string, string>>({});
  const [uploadingFieldKey, setUploadingFieldKey] = useState<string | null>(null);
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
      // Biến chữ ký / ảnh luôn là trường độc lập, không bao giờ thuộc nhóm bảng lặp dòng
      if (field.dataType === "IMAGE") {
        normal.push(field);
        return;
      }
      let isLayoutField = false;
      if (field.tableColumns) {
        try {
          const cfg = JSON.parse(field.tableColumns);
          if (cfg.isLayoutTable === true || cfg.isScalar === true) isLayoutField = true;
        } catch {}
      }
      // Table 0 (administrative header / letterhead) or signature tables are ALWAYS layout tables for scalar variables
      if (field.tableIndex === 0) {
        isLayoutField = true;
      }
      const fLabel = (field.label || "").toLowerCase();
      const fKey = (field.fieldKey || "").toLowerCase();
      if (
        fLabel.includes("người báo cáo") || fLabel.includes("trưởng đơn vị") ||
        fLabel.includes("hiệu trưởng") || fLabel.includes("ban giám hiệu") ||
        fLabel.includes("thủ trưởng") || fLabel.includes("chủ tịch") ||
        fLabel.includes("khoa/viện") || fLabel.includes("nơi nhận") ||
        fKey.includes("truong_don_vi") || fKey.includes("nguoi_bao_cao") ||
        fKey.includes("hieu_truong") || fKey.includes("khoa_vien")
      ) {
        isLayoutField = true;
      }
      if (isLayoutField) {
        normal.push(field);
        return;
      }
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
          initial[f.fieldKey] = user?.fullName || "TS. Nguyễn Văn Toàn Quyền";
        } else if (key.includes("email")) {
          initial[f.fieldKey] = user?.email || "user@iuh.edu.vn";
        } else if (key.includes("khoa") || key.includes("don_vi")) {
          initial[f.fieldKey] = user?.departmentName || "Khoa Công nghệ Thông tin";
        } else if (key.includes("kinh_gui")) {
          initial[f.fieldKey] = "Hội đồng Sáng kiến Trường Đại học Công nghiệp TP.HCM";
        } else if (key.includes("sang_kien") || key.includes("de_tai")) {
          initial[f.fieldKey] = "Ứng dụng chuyển đổi số và tự động hóa trong quản lý đề tài nghiên cứu khoa học cấp trường";
        } else if (key.includes("sdt") || key.includes("dien_thoai")) {
          initial[f.fieldKey] = user?.phoneNumber || "0912345678";
        } else if ((key.includes("ma_so") || key.includes("personal_id")) && user?.personalId) {
          initial[f.fieldKey] = user.personalId;
        } else if (f.dataType === "IMAGE") {
          if (f.tableColumns) {
            try {
              const c = JSON.parse(f.tableColumns);
              if (c.imageKey || c.imageUrl) {
                initial[f.fieldKey] = c.imageKey || c.imageUrl;
              }
            } catch {}
          }
        }
      });
      if (Object.keys(initial).length > 0) {
        setFormData((prev) => ({ ...initial, ...prev }));
      }
      // Also pre-populate image previews from template
      const initPreviews: Record<string, string> = {};
      runFields.forEach((f: TemplateFieldResponse) => {
        if (f.dataType === "IMAGE" && f.tableColumns) {
          try {
            const c = JSON.parse(f.tableColumns);
            if (c.imageUrl) initPreviews[f.fieldKey] = c.imageUrl;
          } catch {}
        }
      });
      if (Object.keys(initPreviews).length > 0) {
        setImagePreviews((prev) => ({ ...initPreviews, ...prev }));
      }
    }
  }, [runFields, user]);

  // Full-form Excel Export (General Information sheet + all Table sheets)
  const handleExportFullExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      // 1. Sheet Thông Tin Chung
      if (normalFields.length > 0) {
        const scalarCols = normalFields.filter((f) => f.dataType !== "IMAGE");
        const sHeaders = scalarCols.map((f) => `${f.label || f.fieldKey} [${f.fieldKey}]`);
        const sRow = scalarCols.map((f) => formData[f.fieldKey] || `Dữ liệu mẫu cho ${f.label || f.fieldKey}`);
        const wsScalar = XLSX.utils.aoa_to_sheet([sHeaders, sRow]);
        wsScalar["!cols"] = scalarCols.map((c) => ({
          wch: Math.max((c.label || "").length + c.fieldKey.length + 8, 26),
        }));
        XLSX.utils.book_append_sheet(wb, wsScalar, "Thong_Tin_Chung");
      }

      // 2. Sheets for each table
      tableGroups.forEach((tg) => {
        const rows = tableRowsMap[tg.tableIndex] || [
          tg.columns.reduce<Record<string, string>>((acc, col) => ({ ...acc, [col.key]: "" }), {}),
        ];
        const headers = tg.columns.map((c) => `${c.label} [${c.key}]`);
        const dataRows = rows.map((r) => tg.columns.map((c) => r[c.key] || ""));
        const wsData = [headers, ...(dataRows.length > 0 ? dataRows : [tg.columns.map((c) => `Dữ liệu mẫu (${c.label})`)])];
        const ws = XLSX.utils.aoa_to_sheet(wsData);
        ws["!cols"] = tg.columns.map((c) => ({
          wch: Math.max(c.label.length + c.key.length + 8, 24),
        }));
        XLSX.utils.book_append_sheet(wb, ws, `Bang_${tg.userTableNumber}`);
      });

      const fileName = `Du_Lieu_Bieu_Mau_${displayName.replace(/[^a-zA-Z0-9_\u00C0-\u024F\u1EA0-\u1EF9]/g, "_")}.xlsx`;
      XLSX.writeFile(wb, fileName);
      toast.success(`Đã tải file Excel đầy đủ: ${fileName}`);
    } catch (err: any) {
      toast.error("Không thể tạo file Excel: " + err.message);
    }
  };

  // Full-form Excel Import
  const fullFileInputRef = useRef<HTMLInputElement>(null);
  const handleImportFullExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });

        let scalarCount = 0;
        let tablesCount = 0;
        const newFormData: Record<string, string> = { ...formData };
        const newTableRowsMap: Record<number, Record<string, string>[]> = { ...tableRowsMap };

        // 1. Process Thong_Tin_Chung sheet
        const generalSheetName = workbook.SheetNames.find(
          (name) => name.toLowerCase().includes("thong_tin") || name.toLowerCase().includes("chung") || name.toLowerCase().includes("general")
        );
        if (generalSheetName) {
          const ws = workbook.Sheets[generalSheetName];
          const raw: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });
          if (raw && raw.length >= 2) {
            const headers: any[] = raw[0] || [];
            const row: any[] = raw[1] || [];
            normalFields.forEach((f) => {
              const k = f.fieldKey.toLowerCase().trim();
              const l = (f.label || "").toLowerCase().trim();
              const hIdx = headers.findIndex((h) => {
                const s = String(h || "").toLowerCase().trim();
                return s.includes(`[${k}]`) || s === k || s === l;
              });
              if (hIdx >= 0 && hIdx < row.length && row[hIdx] != null && String(row[hIdx]).trim() !== "") {
                newFormData[f.fieldKey] = String(row[hIdx]).trim();
                scalarCount++;
              }
            });
          }
        }

        // 2. Process table sheets
        tableGroups.forEach((tg) => {
          const sheetName = workbook.SheetNames.find(
            (name) =>
              name.toLowerCase().includes(`bang_${tg.userTableNumber}`) ||
              name.toLowerCase().includes(`bang ${tg.userTableNumber}`) ||
              name.toLowerCase().includes(`table_${tg.userTableNumber}`) ||
              name.toLowerCase().includes(`bảng ${tg.userTableNumber}`)
          ) || workbook.SheetNames[tg.userTableNumber];

          if (sheetName && workbook.Sheets[sheetName]) {
            const ws = workbook.Sheets[sheetName];
            const raw: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });
            if (raw && raw.length >= 2) {
              const headers: any[] = raw[0] || [];
              const dataRows = raw.slice(1);
              const colMapping = tg.columns.map((col, cIdx) => {
                const normKey = col.key.toLowerCase().trim();
                const normLabel = col.label.toLowerCase().trim();
                let foundIdx = headers.findIndex((h) => {
                  const str = String(h || "").toLowerCase().trim();
                  return str === normLabel || str === normKey;
                });
                if (foundIdx < 0) {
                  foundIdx = headers.findIndex((h) => {
                    const str = String(h || "").toLowerCase().trim();
                    return str.includes(`[${normKey}]`) || str.includes(normKey) || str.includes(normLabel);
                  });
                }
                return foundIdx >= 0 ? foundIdx : cIdx;
              });

              const newRows: Record<string, string>[] = [];
              for (const r of dataRows) {
                if (!r || r.every((c) => c === undefined || c === null || String(c).trim() === "")) continue;
                const rowObj: Record<string, string> = {};
                tg.columns.forEach((col, idx) => {
                  const mIdx = colMapping[idx];
                  const val = mIdx < r.length ? r[mIdx] : "";
                  rowObj[col.key] = val != null ? String(val).trim() : "";
                });
                newRows.push(rowObj);
              }
              if (newRows.length > 0) {
                newTableRowsMap[tg.tableIndex] = newRows;
                tablesCount++;
              }
            }
          }
        });

        // Fallback for single sheet file
        if (scalarCount === 0 && workbook.SheetNames.length > 0) {
          const ws = workbook.Sheets[workbook.SheetNames[0]];
          const raw: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });
          if (raw && raw.length >= 2) {
            const headers: any[] = raw[0] || [];
            const row: any[] = raw[1] || [];
            normalFields.forEach((f) => {
              const k = f.fieldKey.toLowerCase().trim();
              const l = (f.label || "").toLowerCase().trim();
              const hIdx = headers.findIndex((h) => {
                const s = String(h || "").toLowerCase().trim();
                return s.includes(`[${k}]`) || s === k || s === l;
              });
              if (hIdx >= 0 && hIdx < row.length && row[hIdx] != null && String(row[hIdx]).trim() !== "") {
                newFormData[f.fieldKey] = String(row[hIdx]).trim();
                scalarCount++;
              }
            });
          }
        }

        setFormData(newFormData);
        setTableRowsMap(newTableRowsMap);
        toast.success(`Đã nạp thành công thông tin chung và dữ liệu bảng từ file Excel!`);
      } catch (err: any) {
        toast.error("Lỗi khi đọc file Excel: " + err.message);
      } finally {
        if (fullFileInputRef.current) fullFileInputRef.current.value = "";
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Quick Autofill sample values for both scalar fields and multi-row tables
  const handleQuickAutofill = async () => {
    const sample: Record<string, string> = {};
    const sampleTables: Record<number, Record<string, string>[]> = {};
    const newPreviews: Record<string, string> = { ...imagePreviews };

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

    // 2. Upload sample signature to MinIO once if there are IMAGE fields
    let uploadedSignatureKey: string | null = null;
    let uploadedSignatureUrl: string | null = null;
    const hasImageField = normalFields.some((f) => f.dataType === "IMAGE" || f.fieldKey.toLowerCase().includes("chu_ky"));
    if (hasImageField) {
      try {
        const blob = await generateSampleSignatureBlob(user?.fullName || "TS. Nguyễn Văn A");
        const file = new File([blob], "chu_ky_mau.png", { type: "image/png" });
        const res = await formTemplateApi.uploadImage(file);
        uploadedSignatureKey = res.data?.result?.fileKey || null;
        uploadedSignatureUrl = res.data?.result?.url || URL.createObjectURL(blob);
      } catch (e) {
        console.warn("Failed to upload sample signature to MinIO", e);
      }
    }

    // 3. Populate normal fields
    normalFields.forEach((f: TemplateFieldResponse) => {
      const key = f.fieldKey.toLowerCase();

      if (f.dataType === "DATE" || key.includes("ngay") || key.includes("date")) {
        sample[f.fieldKey] = format(new Date(), "yyyy-MM-dd");
      } else if (f.dataType === "NUMBER" || key.includes("tien") || key.includes("so") || key.includes("nam")) {
        sample[f.fieldKey] = key.includes("nam") ? String(new Date().getFullYear()) : "50000000";
      } else if (f.dataType === "IMAGE" || key.includes("chu_ky") || key.includes("sign")) {
        let existingKey: string | null = null;
        let existingUrl: string | null = null;
        if (f.tableColumns) {
          try {
            const c = JSON.parse(f.tableColumns);
            if (c.imageKey) existingKey = c.imageKey;
            if (c.imageUrl) existingUrl = c.imageUrl;
          } catch {}
        }
        if (existingKey || existingUrl) {
          sample[f.fieldKey] = existingKey || existingUrl!;
          if (existingUrl) newPreviews[f.fieldKey] = existingUrl;
        } else if (uploadedSignatureKey) {
          sample[f.fieldKey] = uploadedSignatureKey;
          if (uploadedSignatureUrl) {
            newPreviews[f.fieldKey] = uploadedSignatureUrl;
          }
        }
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

    setImagePreviews(newPreviews);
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
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
                <span>Thử nghiệm: {displayName}</span>
              </h1>
            </div>
          </div>
        </div>

        {/* Primary Actions Header - no wrap, no AI sparkles */}
        <div className="flex items-center gap-2 shrink-0 flex-nowrap">
          <input
            ref={fullFileInputRef}
            type="file"
            accept=".xlsx, .xls, .csv"
            onChange={handleImportFullExcel}
            className="hidden"
          />

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/templates/${templateId}/visual-editor`)}
            className="h-9 px-3 text-xs font-medium text-slate-700 border-slate-300 hover:bg-slate-50 gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            title="Quay lại trình soạn thảo"
          >
            <Edit3 className="h-3.5 w-3.5 text-slate-500" />
            Soạn thảo mẫu
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportFullExcel}
            disabled={runFields.length === 0}
            className="h-9 px-3 text-xs font-medium text-slate-700 border-slate-300 hover:bg-slate-50 gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            title="Tải toàn bộ biểu mẫu thành file Excel gồm thông tin chung và các bảng"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Tải mẫu Excel
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fullFileInputRef.current?.click()}
            disabled={runFields.length === 0}
            className="h-9 px-3 text-xs font-medium text-slate-700 border-slate-300 hover:bg-slate-50 gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            title="Nạp toàn bộ dữ liệu (cả thông tin chung và bảng) từ file Excel"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Nhập từ Excel
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleQuickAutofill}
            disabled={runFields.length === 0}
            className="h-9 px-3.5 text-xs font-medium text-slate-700 border-slate-300 hover:bg-slate-50 gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="h-3.5 w-3.5 text-slate-500" />
            Nạp dữ liệu mẫu
          </Button>

          <Button
            size="sm"
            onClick={handleGenerate}
            disabled={isGenerating || runFields.length === 0}
            className="h-9 px-4 text-xs font-semibold text-white bg-[#21409A] hover:bg-[#1b347d] gap-2 shadow-xs cursor-pointer whitespace-nowrap shrink-0"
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
            <Card className="border border-slate-200 shadow-2xs bg-white rounded-xl">
              <CardHeader className="py-3 px-5 border-b border-slate-100 bg-slate-50/70">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Thông tin cơ bản ({normalFields.length} trường)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {normalFields.map((field) => {
                    const val = formData[field.fieldKey] || "";

                    return (
                      <div
                        key={field.id}
                        className="p-3 rounded-lg border border-slate-200 bg-white hover:border-slate-300 transition-all space-y-2"
                      >
                        <Label className="text-xs font-semibold text-slate-800 flex items-center justify-between gap-1.5">
                          <span className="flex items-center gap-1.5 truncate">
                            {field.dataType === "NUMBER" && <Hash className="h-3.5 w-3.5 text-amber-600 shrink-0" />}
                            {field.dataType === "DATE" && <Calendar className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                            {field.dataType === "TEXT" && <Type className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                            {field.dataType === "IMAGE" && <ImageIcon className="h-3.5 w-3.5 text-blue-700 shrink-0" />}
                            <span className="truncate">{field.label}</span>
                            {field.dataType === "IMAGE" && field.tableColumns && (() => {
                              try {
                                const dims = JSON.parse(field.tableColumns);
                                if (dims.width && dims.height) {
                                  return (
                                    <span className="text-[10px] font-mono text-slate-400 font-normal shrink-0">
                                      ({dims.width}×{dims.height}px)
                                    </span>
                                  );
                                }
                              } catch {}
                              return null;
                            })()}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded font-medium shrink-0">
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
                          <div className="space-y-1.5">
                            {val ? (
                              <div className="h-9 px-2 rounded-md border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  {(() => {
                                    const previewUrl =
                                      imagePreviews[field.fieldKey] ||
                                      (val?.startsWith("http") || val?.startsWith("data:") ? val : undefined);
                                    return previewUrl ? (
                                      <img
                                        src={previewUrl}
                                        alt={field.label}
                                        className="h-7 w-12 object-contain rounded border border-slate-200 bg-white shrink-0 p-0.5"
                                      />
                                    ) : (
                                      <ImageIcon className="h-4 w-4 text-emerald-600 shrink-0" />
                                    );
                                  })()}
                                  <div className="min-w-0">
                                    <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                                      <Check className="h-3 w-3 shrink-0" /> Đã chọn ảnh
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={uploadingFieldKey === field.fieldKey}
                                    className="h-6.5 px-2 text-[11px] font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-50 cursor-pointer shadow-2xs"
                                    onClick={() => {
                                      const input = document.createElement("input");
                                      input.type = "file";
                                      input.accept = "image/*";
                                      input.onchange = async (e: any) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                          setUploadingFieldKey(field.fieldKey);
                                          const toastId = toast.loading("Đang tải ảnh lên Object Storage (MinIO)...");
                                          try {
                                            const res = await formTemplateApi.uploadImage(file);
                                            const fileKey = res.data?.result?.fileKey;
                                            const url = res.data?.result?.url;
                                            if (fileKey) {
                                              setFormData((prev) => ({ ...prev, [field.fieldKey]: fileKey }));
                                              setImagePreviews((prev) => ({ ...prev, [field.fieldKey]: url || URL.createObjectURL(file) }));
                                              toast.success("Đã tải ảnh lên Object Storage thành công!", { id: toastId });
                                            }
                                          } catch (err: any) {
                                            toast.error("Lỗi khi tải ảnh: " + (err?.response?.data?.message || err?.message || "Không thể tải ảnh"), { id: toastId });
                                          } finally {
                                            setUploadingFieldKey(null);
                                          }
                                        }
                                      };
                                      input.click();
                                    }}
                                  >
                                    Đổi
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-6.5 px-1.5 text-[11px] text-red-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                    onClick={() => {
                                      const next = { ...formData };
                                      delete next[field.fieldKey];
                                      setFormData(next);
                                      const nextPreviews = { ...imagePreviews };
                                      delete nextPreviews[field.fieldKey];
                                      setImagePreviews(nextPreviews);
                                      toast.info("Đã xóa ảnh chữ ký");
                                    }}
                                    title="Xóa ảnh"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="h-9 px-2 rounded-md border border-dashed border-slate-300 bg-slate-50/70 flex items-center justify-between gap-2">
                                <span className="text-xs text-slate-400 truncate flex items-center gap-1.5">
                                  <ImageIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                  <span>Chưa chọn ảnh</span>
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={uploadingFieldKey === field.fieldKey}
                                    className="h-6.5 px-2 text-[11px] font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 cursor-pointer shadow-2xs gap-1"
                                    onClick={() => {
                                      const input = document.createElement("input");
                                      input.type = "file";
                                      input.accept = "image/*";
                                      input.onchange = async (e: any) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                          setUploadingFieldKey(field.fieldKey);
                                          const toastId = toast.loading("Đang tải ảnh lên Object Storage (MinIO)...");
                                          try {
                                            const res = await formTemplateApi.uploadImage(file);
                                            const fileKey = res.data?.result?.fileKey;
                                            const url = res.data?.result?.url;
                                            if (fileKey) {
                                              setFormData((prev) => ({ ...prev, [field.fieldKey]: fileKey }));
                                              setImagePreviews((prev) => ({ ...prev, [field.fieldKey]: url || URL.createObjectURL(file) }));
                                              toast.success("Đã tải ảnh lên Object Storage thành công!", { id: toastId });
                                            }
                                          } catch (err: any) {
                                            toast.error("Lỗi khi tải ảnh: " + (err?.response?.data?.message || err?.message || "Không thể tải ảnh"), { id: toastId });
                                          } finally {
                                            setUploadingFieldKey(null);
                                          }
                                        }
                                      };
                                      input.click();
                                    }}
                                  >
                                    {uploadingFieldKey === field.fieldKey ? (
                                      <Loader2 className="h-3 w-3 animate-spin text-blue-600" />
                                    ) : (
                                      <Upload className="h-3 w-3 text-slate-500" />
                                    )}
                                    Tải ảnh
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    disabled={uploadingFieldKey === field.fieldKey}
                                    className="h-6.5 px-2 text-[11px] font-medium text-slate-600 hover:text-blue-900 hover:bg-blue-50 cursor-pointer"
                                    onClick={async () => {
                                      setUploadingFieldKey(field.fieldKey);
                                      const toastId = toast.loading("Đang tạo và lưu chữ ký mẫu lên Object Storage...");
                                      try {
                                        const blob = await generateSampleSignatureBlob(user?.fullName || "Chữ ký mẫu");
                                        const file = new File([blob], "chu_ky_mau.png", { type: "image/png" });
                                        const res = await formTemplateApi.uploadImage(file);
                                        const fileKey = res.data?.result?.fileKey;
                                        const url = res.data?.result?.url;
                                        if (fileKey) {
                                          setFormData((prev) => ({ ...prev, [field.fieldKey]: fileKey }));
                                          setImagePreviews((prev) => ({ ...prev, [field.fieldKey]: url || URL.createObjectURL(blob) }));
                                          toast.success("Đã lưu chữ ký mẫu lên Object Storage!", { id: toastId });
                                        }
                                      } catch (err: any) {
                                        toast.error("Lỗi tạo chữ ký: " + (err?.response?.data?.message || err?.message), { id: toastId });
                                      } finally {
                                        setUploadingFieldKey(null);
                                      }
                                    }}
                                    title="Tự sinh chữ ký điện tử mẫu"
                                  >
                                    Ký mẫu
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        ) : field.dataType === "FILE" ? (
                          <div className="space-y-1.5">
                            {(() => {
                              let parsedFileName = "";
                              if (val && typeof val === "string") {
                                if (val.startsWith("{")) {
                                  try {
                                    const parsed = JSON.parse(val);
                                    parsedFileName = parsed.fileName || "";
                                  } catch {}
                                }
                                if (!parsedFileName) {
                                  parsedFileName = val.split("/").pop() || val;
                                }
                              }
                              return val ? (
                                <div className="h-9 px-2 rounded-md border border-amber-200 bg-amber-50/70 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Paperclip className="h-4 w-4 text-amber-700 shrink-0" />
                                    <span className="text-xs font-medium text-amber-900 truncate" title={parsedFileName}>
                                      {parsedFileName}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      className="h-6.5 w-6.5 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                      onClick={() => setFormData({ ...formData, [field.fieldKey]: "" })}
                                      title="Xóa tệp đính kèm"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <div className="h-9 px-2 rounded-md border border-dashed border-amber-300 bg-amber-50/30 flex items-center justify-between gap-2">
                                  <span className="text-xs text-amber-700/70 truncate flex items-center gap-1.5">
                                    <Paperclip className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                    <span>Chưa chọn tệp đính kèm</span>
                                  </span>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={uploadingFieldKey === field.fieldKey}
                                    className="h-6.5 px-2 text-[11px] font-medium text-amber-900 bg-white border-amber-300 hover:bg-amber-50 cursor-pointer shadow-2xs gap-1"
                                    onClick={() => {
                                      const input = document.createElement("input");
                                      input.type = "file";
                                      input.accept = ".pdf,.docx,.doc,.xlsx,.xls,.zip,.rar,.png,.jpg";
                                      input.onchange = async (e: any) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                          setUploadingFieldKey(field.fieldKey);
                                          const toastId = toast.loading("Đang tải tệp đính kèm lên MinIO...");
                                          try {
                                            const res = await formTemplateApi.uploadFile(file);
                                            const result = res.data?.result;
                                            if (result) {
                                              setFormData((prev) => ({
                                                ...prev,
                                                [field.fieldKey]: JSON.stringify({
                                                  fileName: result.fileName,
                                                  fileUrl: result.fileUrl,
                                                  fileKey: result.fileKey,
                                                }),
                                              }));
                                              toast.success("Đã tải tệp đính kèm lên MinIO!", { id: toastId });
                                            }
                                          } catch (err: any) {
                                            toast.error("Lỗi tải tệp: " + (err?.response?.data?.message || err?.message), { id: toastId });
                                          } finally {
                                            setUploadingFieldKey(null);
                                          }
                                        }
                                      };
                                      input.click();
                                    }}
                                  >
                                    Chọn tệp
                                  </Button>
                                </div>
                              );
                            })()}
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
                normalFields={normalFields}
                formData={formData}
                onScalarImport={(scalarData) => setFormData((prev) => ({ ...prev, ...scalarData }))}
              />
            );
          })}

          {/* ── Bottom Action Footer ── */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              Tổng cộng <strong>{normalFields.length}</strong> trường và{" "}
              <strong>{tableGroups.length}</strong> bảng dữ liệu.
            </div>

            <div className="flex items-center gap-2.5 shrink-0 flex-nowrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleQuickAutofill}
                className="h-9 px-3.5 text-xs font-medium text-slate-700 border-slate-300 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                Nạp dữ liệu mẫu
              </Button>

              <Button
                size="sm"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="h-9 px-4 text-xs font-semibold text-white bg-[#21409A] hover:bg-[#1b347d] gap-2 shadow-xs cursor-pointer whitespace-nowrap shrink-0"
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
        </div>
      )}
    </div>
  );
}
