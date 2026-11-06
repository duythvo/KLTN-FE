import { Calendar, Edit, FileText, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface RoundTemplateItem {
  id: string;
  name: string;
  targetAudience: string;
  updatedAt: string;
  fieldCount: number;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roundName?: string;
  roundYear?: string | number;
  templates?: RoundTemplateItem[];
  onEditTemplate: (id: string) => void;
  onDeleteTemplate: (id: string) => void;
  onCreateNew: () => void;
}

export function RoundTemplatesModal({
  open,
  onOpenChange,
  roundName = "Đợt 1",
  roundYear = 2028,
  templates = [
    {
      id: "mau_2",
      name: "Mẫu 2 - Báo cáo mô tả sáng kiến",
      targetAudience: "Viên chức/Người lao động",
      updatedAt: "5/10/2026",
      fieldCount: 16,
    },
  ],
  onEditTemplate,
  onDeleteTemplate,
  onCreateNew,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden sm:rounded-xl">
        <DialogHeader className="bg-[#21409A] px-6 py-4 text-white">
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-white">
            <FileText className="size-5" />
            Mẫu Biểu Của {roundName}
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Summary Card */}
          <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <Calendar className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900 text-sm">{roundName}</span>
                <span className="rounded bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  Bản nháp
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">Năm học {roundYear}</p>
            </div>
          </div>

          {/* Templates list */}
          <div className="space-y-3">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-slate-300 transition-all"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <FileText className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-slate-900 text-sm truncate">{tpl.name}</h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                      <span>👤 {tpl.targetAudience}</span>
                      <span>📅 {tpl.updatedAt}</span>
                      <span>📚 {tpl.fieldCount} trường</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold gap-1 h-8 px-2.5"
                    onClick={() => {
                      onEditTemplate(tpl.id);
                      onOpenChange(false);
                    }}
                  >
                    <Edit className="size-3.5" />
                    Chỉnh sửa
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 h-8 px-2"
                    onClick={() => onDeleteTemplate(tpl.id)}
                    title="Xóa mẫu biểu"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}

            {templates.length === 0 && (
              <p className="text-center py-6 text-xs text-slate-500">Đợt này chưa có mẫu biểu nào.</p>
            )}
          </div>

          {/* Add New Template Button */}
          <div className="pt-2 border-t border-slate-100">
            <Button
              className="bg-[#21409A] hover:bg-[#1a347d] text-white text-xs font-semibold gap-1.5 w-full sm:w-auto"
              onClick={() => {
                onCreateNew();
                onOpenChange(false);
              }}
            >
              <Plus className="size-4" />
              Tạo mẫu biểu mới
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
