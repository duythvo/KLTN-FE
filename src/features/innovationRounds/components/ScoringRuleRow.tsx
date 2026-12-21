import { useRef } from "react";
import { Eye, MoreHorizontal, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ScoringRuleSet } from "../scoringRuleApi";

/** Một quyết định trong thư viện, dạng card ngang: tên + trạng thái + vài số chính; thao tác ở bên phải. */
export function ScoringRuleRow({
  rule,
  busy,
  onView,
  onEdit,
  onCopy,
  onDefault,
  onArchive,
  onAttach,
  onOpenPdf,
}: {
  rule: ScoringRuleSet;
  busy?: boolean;
  onView: () => void;
  onEdit: () => void;
  onCopy: () => void;
  onDefault: () => void;
  onArchive: () => void;
  onAttach: (file: File) => void;
  onOpenPdf: () => void;
}) {
  // input file nằm ngoài menu: menu đóng sẽ huỷ phần tử bên trong trước khi kịp nhận file
  const fileInput = useRef<HTMLInputElement>(null);
  const editable = !rule.used && !rule.archived;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onView}
            className="line-clamp-2 text-left font-semibold text-slate-900 hover:text-primary hover:underline"
          >
            {rule.title}
          </button>
          {rule.defaultRule && (
            <Badge variant="outline" className="border-blue-200 bg-blue-50 text-[#21409A]">
              Mặc định
            </Badge>
          )}
          {rule.used && (
            <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-700">
              Đã dùng
            </Badge>
          )}
          {rule.archived && (
            <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-700">
              Ngừng sử dụng
            </Badge>
          )}
        </div>
        {/* file PDF quyết định: tạo đợt từ quyết định này thì đợt dùng luôn file, không phải tải lại */}
        {rule.decisionFileName ? (
          <button
            type="button"
            onClick={onOpenPdf}
            title="Mở file PDF quyết định"
            className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-red-100 bg-red-50/60 px-2 py-1 text-xs text-slate-700 hover:border-red-200 hover:bg-red-50"
          >
            <img src="/icons/file-pdf.svg" alt="" aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">{rule.decisionFileName}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-500 hover:border-[#21409A] hover:text-[#21409A]"
          >
            <img src="/icons/file-pdf.svg" alt="" aria-hidden="true" className="size-4 shrink-0 opacity-60" />
            Chưa có file PDF · Đính kèm
          </button>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="soft" size="sm" onClick={onView}>
          <Eye className="h-4 w-4" />
          Xem
        </Button>
        {editable && (
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <Pencil className="h-4 w-4" />
            Sửa
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Thao tác khác" disabled={busy}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onCopy}>Sao chép</DropdownMenuItem>
            {!rule.defaultRule && !rule.archived && (
              <DropdownMenuItem onSelect={onDefault}>Đặt mặc định</DropdownMenuItem>
            )}
            {!rule.defaultRule && !rule.archived && (
              <DropdownMenuItem onSelect={onArchive}>Ngừng sử dụng</DropdownMenuItem>
            )}
            {rule.decisionFileName && <DropdownMenuItem onSelect={onOpenPdf}>Mở PDF</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
              {rule.decisionFileName ? "Thay PDF" : "Đính kèm PDF"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,application/pdf"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onAttach(file);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
