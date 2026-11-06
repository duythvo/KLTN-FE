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
  Loader2,
  CheckCircle,
  Check,
  Hash,
  Calendar,
  Type,
  Image as ImageIcon,
  RotateCcw,
  Plus,
  Trash2,
  Download,
  Upload,
  ExternalLink,
  Paperclip,
} from "lucide-react";
import { generateSampleSignatureBlob } from "@/features/formTemplates/utils/signatureUtils";
import type { TemplateFieldResponse } from "@/services/templateField.types";
import { toast } from "sonner";
import { TemplateEngineDialog } from "./TemplateEngineDialog";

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
    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-2xs">
      {/* Table Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
          <span>{tableGroup.tableName}</span>
          <span className="text-[11px] font-normal text-slate-500">
            ({currentRows.length} dòng × {columns.length} cột)
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-nowrap">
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
            className="h-7 text-xs font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-50 gap-1 cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
            title="Tải file Excel mẫu gồm tiêu đề các cột để nhập liệu"
          >
            <Download className="h-3 w-3 text-slate-500" />
            Tải mẫu Excel
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="h-7 text-xs font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-50 gap-1 cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
            title="Nhập các dòng dữ liệu trực tiếp từ file Excel"
          >
            <Upload className="h-3 w-3 text-emerald-600" />
            Nhập từ Excel
          </Button>
        </div>
      </div>

      {/* Interactive Table Grid */}
      <div className="border border-slate-200 rounded-lg overflow-x-auto bg-white shadow-2xs">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-left font-semibold text-slate-700">
              <th className="p-2 w-10 text-center border-r border-slate-200 text-xs font-semibold text-slate-600">#</th>
              {columns.map((col) => (
                <th key={col.key} className="p-2 border-r border-slate-200 last:border-r-0 min-w-[130px]">
                  <div className="font-semibold text-slate-800">{col.label}</div>
                  <div className="font-mono text-[11px] text-slate-400 font-normal">[{col.key}]</div>
                </th>
              ))}
              <th className="p-2 w-10 text-center text-xs font-semibold text-slate-600">Xóa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {currentRows.map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-slate-50/60 transition-colors">
                <td className="p-2 text-center font-mono font-medium text-xs text-slate-500 bg-slate-50/40 border-r border-slate-200">
                  {rIdx + 1}
                </td>
                {columns.map((col) => (
                  <td key={col.key} className="p-1.5 border-r border-slate-100 last:border-r-0">
                    <Input
                      value={row[col.key] || ""}
                      onChange={(e) => handleCellChange(rIdx, col.key, e.target.value)}
                      placeholder={`Nhập ${col.label}...`}
                      className="h-7.5 text-xs bg-white border-slate-200 focus-visible:ring-1 focus-visible:ring-[#21409A] focus-visible:border-[#21409A]"
                    />
                  </td>
                ))}
                <td className="p-1 text-center">
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(rIdx)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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
      <div className="flex items-center justify-end pt-0.5">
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

export function TemplateTestFormDialog(props: TemplateTestFormDialogProps) {
  return <TemplateEngineDialog {...props} kind="form" legacy={<LegacyTemplateTestFormDialog {...props} />} />;
}

function LegacyTemplateTestFormDialog({
  templateId,
  templateName,
  isOpen,
  onClose,
}: TemplateTestFormDialogProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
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
        setFormData(initial);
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
  }, [isOpen, runFields, user]);

  // Autofill sample data intelligently based on logged-in user profile, field keys & data types
  const handleQuickAutofill = async () => {
    const sample: Record<string, string> = {};
    const sampleTables: Record<number, Record<string, string>[]> = {};
    const newPreviews: Record<string, string> = { ...imagePreviews };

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
            <div className="flex items-center gap-2 shrink-0 flex-nowrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  navigate(`/templates/${templateId}/test-form`);
                }}
                className="text-xs h-7.5 text-slate-700 border-slate-200 hover:bg-slate-50 font-medium gap-1 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                title="Mở toàn màn hình"
              >
                <ExternalLink className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                Mở trang đầy đủ
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleQuickAutofill}
                disabled={runFields.length === 0}
                className="text-xs h-7.5 text-slate-700 border-slate-200 hover:bg-slate-50 font-medium gap-1 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                Nạp dữ liệu mẫu
              </Button>
            </div>
          </div>
          <DialogDescription className="text-xs text-slate-500 mt-1">
            Biểu mẫu: <strong className="text-slate-800">{displayName}</strong>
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
                  <div key={field.id} className="bg-white p-3 rounded-lg border border-slate-200 hover:border-slate-300 transition-all space-y-2">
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
