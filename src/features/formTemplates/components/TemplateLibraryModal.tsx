import { useState } from "react";
import { BookOpen, Check, FileText, Layers } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface PresetLibraryTemplate {
  id: string;
  name: string;
  targetAudience: string;
  updatedAt: string;
  fieldCount: number;
  colorClass: string;
}

const PRESET_TEMPLATES: PresetLibraryTemplate[] = [
  {
    id: "mau_5",
    name: "Mẫu 5 - Tổng hợp có chấm điểm",
    targetAudience: "Đơn vị/Khoa/Viện",
    updatedAt: "6/12/2025",
    fieldCount: 5,
    colorClass: "bg-purple-100 text-purple-700",
  },
  {
    id: "mau_4",
    name: "Mẫu 4 - Tổng hợp đề nghị công nhận sáng kiến",
    targetAudience: "Đơn vị/Khoa/Viện",
    updatedAt: "5/12/2025",
    fieldCount: 5,
    colorClass: "bg-rose-100 text-rose-700",
  },
  {
    id: "mau_3",
    name: "Mẫu 3 - Biên bản họp đơn vị đánh giá sáng kiến",
    targetAudience: "Đơn vị/Khoa/Viện",
    updatedAt: "5/12/2025",
    fieldCount: 13,
    colorClass: "bg-amber-100 text-amber-700",
  },
  {
    id: "mau_1",
    name: "Mẫu 1 - Đề nghị xét công nhận sáng kiến",
    targetAudience: "Viên chức/Người lao động",
    updatedAt: "14/11/2025",
    fieldCount: 11,
    colorClass: "bg-blue-100 text-blue-700",
  },
  {
    id: "mau_2",
    name: "Mẫu 2 - Báo cáo mô tả sáng kiến",
    targetAudience: "Viên chức/Người lao động",
    updatedAt: "14/11/2025",
    fieldCount: 14,
    colorClass: "bg-emerald-100 text-emerald-700",
  },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectTemplate: (template: PresetLibraryTemplate) => void;
}

export function TemplateLibraryModal({ open, onOpenChange, onSelectTemplate }: Props) {
  const [filterAudience, setFilterAudience] = useState("all");

  const filtered = PRESET_TEMPLATES.filter((t) => {
    if (filterAudience === "all") return true;
    return t.targetAudience.includes(filterAudience);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden sm:rounded-xl">
        <DialogHeader className="bg-[#21409A] px-6 py-4 text-white">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-white">
              <BookOpen className="size-5" />
              Thư viện mẫu có sẵn
            </DialogTitle>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Filters Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <span>▼ Lọc theo đối tượng sử dụng</span>
              </label>
              <select
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:outline-2 focus:outline-[#21409A]"
                value={filterAudience}
                onChange={(e) => setFilterAudience(e.target.value)}
              >
                <option value="all">Tất cả đối tượng</option>
                <option value="Viên chức">Viên chức/Người lao động</option>
                <option value="Đơn vị">Đơn vị/Khoa/Viện</option>
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-medium text-sky-800 border border-sky-200">
              <span>ℹ {filtered.length} mẫu được tìm thấy</span>
            </div>
          </div>

          {/* List of Templates */}
          <div className="space-y-3">
            {filtered.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-slate-300 hover:shadow-xs transition-all"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div
                    className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${tpl.colorClass}`}
                  >
                    <FileText className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-slate-900 text-sm">{tpl.name}</h3>
                    <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-500">
                      <span>🏛️ {tpl.targetAudience}</span>
                      <span>📅 {tpl.updatedAt}</span>
                      <span className="flex items-center gap-1">
                        <Layers className="size-3.5" />
                        {tpl.fieldCount} trường
                      </span>
                    </div>
                  </div>
                </div>

                <Button
                  size="sm"
                  className="bg-[#21409A] hover:bg-[#1a347d] text-white shrink-0 text-xs font-semibold gap-1.5"
                  onClick={() => {
                    onSelectTemplate(tpl);
                    onOpenChange(false);
                  }}
                >
                  <Check className="size-3.5" />
                  Sử dụng
                </Button>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
