import { Button } from "@/components/ui/button";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  FileText,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  RemoveFormatting,
  Underline,
} from "lucide-react";
import { useEffect, useRef } from "react";
import DOMPurify from "dompurify";

interface WordMiniEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSuggest?: () => void;
  suggestLabel?: string;
}

/** Trình soạn văn bản nhỏ (contentEditable) cho nội dung hướng dẫn; nội dung được làm sạch bằng DOMPurify. */
export function WordMiniEditor({
  value,
  onChange,
  placeholder = "Nhập nội dung văn bản hướng dẫn...",
  onSuggest,
  suggestLabel = "Gợi ý từ quyết định trước",
}: WordMiniEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);

  // Đồng bộ giá trị vào contentEditable khi value đổi từ bên ngoài
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      if (document.activeElement !== editorRef.current) {
        editorRef.current.innerHTML = DOMPurify.sanitize(value || ""); // value có thể đến từ server (quyết định cũ)
      }
    }
  }, [value]);

  const execCommand = (command: string, arg: string | undefined = undefined) => {
    document.execCommand(command, false, arg);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const handleInput = () => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-xs focus-within:border-[#21409A] focus-within:ring-1 focus-within:ring-[#21409A] transition-all">
      {/* ── Toolbar ── */}
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-100 bg-slate-50/70 p-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => execCommand("bold")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 transition-colors"
            title="In đậm (Ctrl+B)"
          >
            <Bold className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => execCommand("italic")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 transition-colors"
            title="In nghiêng (Ctrl+I)"
          >
            <Italic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => execCommand("underline")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 transition-colors"
            title="Gạch chân (Ctrl+U)"
          >
            <Underline className="h-4 w-4" />
          </button>

          <div className="mx-1 h-4 w-[1px] bg-slate-200" />

          <button
            type="button"
            onClick={() => execCommand("formatBlock", "<h1>")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 transition-colors"
            title="Tiêu đề 1"
          >
            <Heading1 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => execCommand("formatBlock", "<h2>")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 transition-colors"
            title="Tiêu đề 2"
          >
            <Heading2 className="h-4 w-4" />
          </button>

          <div className="mx-1 h-4 w-[1px] bg-slate-200" />

          <button
            type="button"
            onClick={() => execCommand("insertUnorderedList")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 transition-colors"
            title="Danh sách dấu chấm"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => execCommand("insertOrderedList")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 transition-colors"
            title="Danh sách số thứ tự"
          >
            <ListOrdered className="h-4 w-4" />
          </button>

          <div className="mx-1 h-4 w-[1px] bg-slate-200" />

          <button
            type="button"
            onClick={() => execCommand("justifyLeft")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 transition-colors"
            title="Căn trái"
          >
            <AlignLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => execCommand("justifyCenter")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 transition-colors"
            title="Căn giữa"
          >
            <AlignCenter className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => execCommand("justifyRight")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 transition-colors"
            title="Căn phải"
          >
            <AlignRight className="h-4 w-4" />
          </button>

          <div className="mx-1 h-4 w-[1px] bg-slate-200" />

          <button
            type="button"
            onClick={() => execCommand("removeFormat")}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 transition-colors"
            title="Xóa định dạng"
          >
            <RemoveFormatting className="h-4 w-4" />
          </button>
        </div>

        {/* Suggestion action */}
        {onSuggest && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSuggest}
            className="h-8 gap-1.5 border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-all whitespace-nowrap shrink-0 shadow-2xs"
          >
            <FileText className="h-3.5 w-3.5 text-slate-500" />
            {suggestLabel}
          </Button>
        )}
      </div>

      {/* ── ContentEditable Area ── */}
      <div
        ref={editorRef}
        contentEditable
        onInput={handleInput}
        onBlur={handleInput}
        data-placeholder={placeholder}
        className="min-h-[140px] max-h-[300px] overflow-y-auto p-3 text-sm leading-relaxed text-slate-800 outline-none focus:outline-none prose prose-sm max-w-none empty:before:text-slate-400 empty:before:content-[attr(data-placeholder)]"
      />
    </div>
  );
}
