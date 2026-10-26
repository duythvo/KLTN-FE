import React, { useState, useEffect, useMemo, useRef } from "react";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import * as XLSX from "xlsx";
import { useAuth } from "@/context/AuthContext";
import { formTemplateApi } from "@/features/formTemplates/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  FileDown,
  Sparkles,
  Loader2,
  CheckCircle,
  Hash,
  Calendar,
  Type,
  Table as TableIcon,
  PenTool,
  RotateCcw,
  Plus,
  Trash2,
  Download,
  Upload,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import type { TemplateFieldResponse } from "@/services/templateField.types";

// ── Interactive Multi-Row Table Input Component with Excel Download & Import ─────────────

export interface TableColumnDef {
  key: string;
  label: string;
  dataType?: string;
  fieldId?: string;
}

export interface FormTableGroup {
  tableIndex: number;
  userTableNumber: number;
  tableName: string;
  columns: TableColumnDef[];
}

interface MultiRowTableInputProps {
  tableGroup: FormTableGroup;
  rows: Record<string, string>[];
  onChange: (newRows: Record<string, string>[]) => void;
}

function MultiRowTableInput({ tableGroup, rows, onChange }: MultiRowTableInputProps) {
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
    const newRow = columns.reduce((acc, col) => ({ ...acc, [col.key]: "" }), {});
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

  // Export template Excel file for user to fill
  const handleDownloadExcelTemplate = () => {
    try {
      // Header line: Label [key]
      const headers = columns.map((c) => `${c.label} [${c.key}]`);
      const sample1 = columns.map((c) => {
        if (c.dataType === "NUMBER") return "1000";
        if (c.dataType === "DATE") return "2026-10-22";
        return `Dữ liệu mẫu dòng 1 (${c.label})`;
      });
      const sample2 = columns.map((c) => {
        if (c.dataType === "NUMBER") return "2000";
        if (c.dataType === "DATE") return "2026-10-23";
        return `Dữ liệu mẫu dòng 2 (${c.label})`;
      });

      const wsData = [headers, sample1, sample2];
      const ws = XLSX.utils.aoa_to_sheet(wsData);
      ws["!cols"] = columns.map((c) => ({
        wch: Math.max(c.label.length + c.key.length + 8, 22),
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

  // Import rows directly from user's Excel or CSV file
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

          // 3. Fallback to column position (0 -> 0, 1 -> 1...)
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
    <div className="rounded-xl border border-purple-200 bg-purple-50/30 p-3.5 space-y-3">
      {/* Table Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-200/80 pb-2.5">
        <div className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
          <TableIcon className="h-4 w-4 text-purple-600" />
          <span>
            {tableGroup.tableName} ({currentRows.length} dòng × {columns.length} cột)
          </span>
        </div>

        <div className="flex items-center gap-1.5">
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
            className="h-7 text-[11px] font-semibold text-purple-800 bg-white border-purple-200 hover:bg-purple-100/80 gap-1 cursor-pointer shadow-2xs"
            title="Tải file Excel mẫu gồm tiêu đề các cột để nhập liệu"
          >
            <Download className="h-3 w-3" />
            Tải mẫu Excel
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="h-7 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border-emerald-300 hover:bg-emerald-100 gap-1 cursor-pointer shadow-2xs"
            title="Nhập các dòng dữ liệu trực tiếp từ file Excel"
          >
            <Upload className="h-3 w-3" />
            Nhập từ Excel
          </Button>
        </div>
      </div>

      {/* Interactive Table Grid */}
      <div className="border border-purple-200 rounded-lg overflow-x-auto bg-white shadow-2xs">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-purple-100/70 border-b border-purple-200 text-left font-bold text-purple-950">
              <th className="p-2 w-10 text-center border-r border-purple-200 text-[11px]">#</th>
              {columns.map((col) => (
                <th key={col.key} className="p-2 border-r border-purple-200 last:border-r-0 min-w-[130px]">
                  <div className="font-semibold text-gray-900">{col.label}</div>
                  <div className="font-mono text-[10px] text-purple-700 font-normal">[{col.key}]</div>
                </th>
              ))}
              <th className="p-2 w-10 text-center">Xóa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-purple-100">
            {currentRows.map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-purple-50/40 transition-colors">
                <td className="p-2 text-center font-mono font-bold text-[11px] text-purple-700 bg-purple-50/40 border-r border-purple-100">
                  {rIdx + 1}
                </td>
                {columns.map((col) => (
                  <td key={col.key} className="p-1.5 border-r border-purple-100 last:border-r-0">
                    <Input
                      value={row[col.key] || ""}
                      onChange={(e) => handleCellChange(rIdx, col.key, e.target.value)}
                      placeholder={`Nhập ${col.label}...`}
                      className="h-7.5 text-xs bg-white border-gray-200 focus-visible:ring-purple-400"
                    />
                  </td>
                ))}
                <td className="p-1 text-center">
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(rIdx)}
                    className="p-1 rounded text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Xóa dòng này"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Table Footer Controls */}
      <div className="flex items-center justify-between pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAddRow}
          className="h-7 text-xs font-semibold text-purple-800 bg-white border-purple-300 hover:bg-purple-100 gap-1 shadow-2xs cursor-pointer"
        >
          <Plus className="h-3 w-3" />
          Thêm dòng
        </Button>
        <span className="text-[10px] text-purple-700">
          Nhập file Excel sẽ tự động tăng số dòng tương ứng theo số lượng dữ liệu.
        </span>
      </div>
    </div>
  );
}

// ── Main Test Form Dialog Component ──────────────────────────────────────────

interface TemplateTestFormDialogProps {
  templateId: string;
  templateName?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function TemplateTestFormDialog({
  templateId,
  templateName,
  isOpen,
  onClose,
}: TemplateTestFormDialogProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [tableRowsMap, setTableRowsMap] = useState<Record<number, Record<string, string>[]>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedDocxUrl, setGeneratedDocxUrl] = useState<string | null>(null);
  const [generatedPdfUrl, setGeneratedPdfUrl] = useState<string | null>(null);

  // Fetch fields configured on this template
  const { data: runFields = [], isLoading: isLoadingFields } = useQuery({
    queryKey: ["run-fields", templateId],
    queryFn: () => formTemplateApi.getRunFields(templateId).then((r) => r.data.result || []),
    enabled: !!templateId && isOpen,
  });

  const { data: templateDetail } = useQuery({
    queryKey: ["template", templateId],
    queryFn: () => formTemplateApi.getById(templateId).then((r) => r.data.result),
    enabled: !!templateId && isOpen && !templateName,
  });

  const displayName = templateName || templateDetail?.name || "Biểu mẫu";

  // Group non-table fields and table groups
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

    // Sort table indices ascending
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

  // Reset results when dialog opens/closes
  useEffect(() => {
    if (isOpen) {
      setGeneratedDocxUrl(null);
      setGeneratedPdfUrl(null);
    }
  }, [isOpen]);

  // Automatically pre-fill smart user profile fields when dialog opens and fields are loaded
  useEffect(() => {
    if (isOpen && runFields.length > 0 && Object.keys(formData).length === 0) {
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
  }, [isOpen, runFields, user]);

  // Autofill sample data intelligently based on logged-in user profile, field keys & data types
  const handleQuickAutofill = () => {
    const sample: Record<string, string> = {};
    const sampleTables: Record<number, Record<string, string>[]> = {};

    // 1. Populate multi-row sample data for each table
    tableGroups.forEach((tg) => {
      const r1: Record<string, string> = {};
      const r2: Record<string, string> = {};
      tg.columns.forEach((c) => {
        r1[c.key] = `Dữ liệu mẫu 1 (${c.label})`;
        r2[c.key] = `Dữ liệu mẫu 2 (${c.label})`;
      });
      sampleTables[tg.tableIndex] = [r1, r2];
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
        // High quality standard digital signature placeholder SVG data URI (3x4 cm ratio)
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
    toast.success(`Đã tự động nạp dữ liệu thông minh cho các trường và bảng dữ liệu!`);
  };

  const handleGenerate = async () => {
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

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden shadow-2xl">
        <DialogHeader className="p-5 border-b shrink-0 bg-white sticky top-0 z-10">
          <div className="flex items-center justify-between gap-2 pr-6">
            <DialogTitle className="text-base sm:text-lg font-bold text-[#21409A] flex items-center gap-2">
              <FileText className="h-5 w-5 shrink-0 text-[#21409A]" />
              <span className="truncate">Thử nghiệm Form & Xuất tài liệu</span>
            </DialogTitle>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  navigate(`/templates/${templateId}/test-form`);
                }}
                className="text-xs h-7.5 text-indigo-700 border-indigo-200 hover:bg-indigo-50 font-semibold gap-1 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                title="Chuyển sang trang toàn màn hình rộng rãi để thao tác dễ dàng hơn"
              >
                <ExternalLink className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                Mở trang đầy đủ
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleQuickAutofill}
                disabled={runFields.length === 0}
                className="text-xs h-7.5 text-[#21409A] border-blue-200 hover:bg-blue-50 font-semibold gap-1 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                Nạp dữ liệu mẫu nhanh
              </Button>
            </div>
          </div>
          <DialogDescription className="text-xs text-gray-500 mt-1">
            Mẫu: <strong className="text-gray-800">{displayName}</strong> • Form tự động sinh từ {runFields.length} biến đã cấu hình
            {user?.fullName && (
              <span className="ml-2 text-teal-700 font-medium">
                (Đang áp dụng thông tin của {user.fullName})
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 p-5 overflow-y-auto flex-1 min-h-0 bg-slate-50/50">
          {isLoadingFields ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <Loader2 className="h-7 w-7 animate-spin text-[#21409A] mb-2" />
              <p className="text-xs font-medium">Đang tải danh sách các trường biến...</p>
            </div>
          ) : runFields.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-xl border border-dashed border-gray-300">
              <FileText className="h-8 w-8 mx-auto text-gray-400 mb-2" />
              <p className="text-xs font-bold text-gray-700">Chưa có biến nào được cấu hình</p>
              <p className="text-[11px] text-gray-500 mt-1">
                Hãy mở "Cấu hình biến" để đánh dấu các trường dữ liệu trên mẫu trước khi thử nghiệm.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 1. Normal Scalar Fields */}
              {normalFields.map((field: TemplateFieldResponse) => {
                const val = formData[field.fieldKey] || "";

                return (
                  <div key={field.id} className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-2xs space-y-2">
                    <Label className="text-xs font-bold text-gray-800 flex items-center justify-between flex-wrap gap-1">
                      <span className="flex items-center gap-1.5">
                        {field.dataType === "NUMBER" && <Hash className="h-3.5 w-3.5 text-amber-600" />}
                        {field.dataType === "DATE" && <Calendar className="h-3.5 w-3.5 text-green-600" />}
                        {field.dataType === "TEXT" && <Type className="h-3.5 w-3.5 text-blue-600" />}
                        {field.dataType === "IMAGE" && <PenTool className="h-3.5 w-3.5 text-rose-600" />}
                        {field.label}
                      </span>
                      <span className="font-mono text-[10px] text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.2 rounded font-semibold">
                        [{field.fieldKey}]
                      </span>
                    </Label>

                    {field.dataType === "DATE" ? (
                      <Input
                        type="date"
                        value={val}
                        onChange={(e) => setFormData({ ...formData, [field.fieldKey]: e.target.value })}
                        className="bg-white text-xs h-8.5"
                      />
                    ) : field.dataType === "NUMBER" ? (
                      <Input
                        type="number"
                        placeholder="Nhập số..."
                        value={val}
                        onChange={(e) => setFormData({ ...formData, [field.fieldKey]: e.target.value })}
                        className="bg-white text-xs h-8.5 font-mono"
                      />
                    ) : field.dataType === "IMAGE" ? (
                      <div className="rounded-lg border border-rose-200 bg-rose-50/40 p-2.5 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-600 font-medium">Chữ ký số (tỉ lệ 3×4 cm)</span>
                          {val ? (
                            <span className="text-emerald-600 font-semibold text-[11px] flex items-center gap-1">
                              <CheckCircle className="h-3 w-3" /> Đã nạp chữ ký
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
                            className="text-xs h-7 bg-white border-rose-200 hover:bg-rose-50 text-rose-800 cursor-pointer"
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
                            className="text-xs h-7 text-gray-500 cursor-pointer"
                            onClick={() => {
                              setFormData({
                                ...formData,
                                [field.fieldKey]:
                                  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='120' viewBox='0 0 240 120'><path d='M20,80 Q50,20 90,60 T160,50 T220,70' fill='none' stroke='%2321409A' stroke-width='4'/><text x='30' y='105' font-family='serif' font-size='14' font-style='italic' fill='%231e3a8a'>" +
                                  (user?.fullName || "Chữ ký mẫu") +
                                  "</text></svg>",
                              });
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
                        className="bg-white text-xs h-8.5"
                      />
                    )}
                  </div>
                );
              })}

              {/* 2. Interactive Tables with Excel Import/Export & Dynamic Row Expansion */}
              {tableGroups.map((tg) => {
                const currentRows = tableRowsMap[tg.tableIndex] || [
                  tg.columns.reduce((acc, col) => ({ ...acc, [col.key]: "" }), {}),
                ];
                return (
                  <MultiRowTableInput
                    key={tg.tableIndex}
                    tableGroup={tg}
                    rows={currentRows}
                    onChange={(newRows) =>
                      setTableRowsMap((prev) => ({ ...prev, [tg.tableIndex]: newRows }))
                    }
                  />
                );
              })}
            </div>
          )}

          {/* Success Result Banner */}
          {(generatedDocxUrl || generatedPdfUrl) && (
            <div className="p-4 rounded-xl border border-emerald-300 bg-emerald-50 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs sm:text-sm">
                <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Tài liệu đã được xuất thành công từ mẫu và dữ liệu đã nhập!</span>
              </div>
              <p className="text-[11px] text-emerald-700">
                Bạn có thể tải file về để kiểm tra cách biểu mẫu điền dữ liệu:
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {generatedDocxUrl && (
                  <Button
                    size="sm"
                    onClick={() => window.open(generatedDocxUrl, "_blank")}
                    className="bg-[#21409A] hover:bg-[#21409A]/90 text-white text-xs h-8 gap-1.5 shadow-sm"
                  >
                    <FileDown className="h-3.5 w-3.5 shrink-0" />
                    Tải file Word (.docx)
                  </Button>
                )}
                {generatedPdfUrl && (
                  <Button
                    size="sm"
                    onClick={() => window.open(generatedPdfUrl, "_blank")}
                    className="bg-rose-600 hover:bg-rose-700 text-white text-xs h-8 gap-1.5 shadow-sm"
                  >
                    <FileDown className="h-3.5 w-3.5 shrink-0" />
                    Tải file PDF (.pdf)
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="p-4 border-t bg-gray-50 flex items-center justify-between gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFormData({})}
            disabled={Object.keys(formData).length === 0}
            className="text-xs text-gray-600 hover:text-gray-900 gap-1"
          >
            <RotateCcw className="h-3 w-3" /> Xóa form
          </Button>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose} className="text-xs whitespace-nowrap shrink-0">
              Đóng
            </Button>
            <Button
              size="sm"
              disabled={isGenerating || runFields.length === 0}
              onClick={handleGenerate}
              className="bg-[#21409A] hover:bg-[#21409A]/90 text-white font-semibold text-xs gap-1.5 whitespace-nowrap shrink-0 shadow-sm"
            >
              {isGenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : (
                <FileDown className="h-3.5 w-3.5 shrink-0" />
              )}
              Tạo & Tải tài liệu đã điền
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
