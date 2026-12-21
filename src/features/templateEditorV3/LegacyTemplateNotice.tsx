import { useNavigate } from "react-router-dom";
import { Upload, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { recreateState, type OldTemplate } from "./templateMeta";

/**
 * Biểu mẫu của engine đã gỡ (v1 trường theo vị trí, v2 {{markers}}) không sửa, điền hay xem trước được nữa:
 * phải làm lại trên v3 từ file Word của nó.
 */
export function LegacyTemplateNotice({ template }: { template: OldTemplate }) {
  const navigate = useNavigate();
  return (
    <div
      role="alert"
      data-legacy-template
      className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
    >
      <AlertTriangle className="size-5 shrink-0" />
      <p className="min-w-[240px] flex-1">
        <strong>“{template.name}”</strong> dùng định dạng cũ ({(template.engineVersion || "v1").toUpperCase()}), không
        còn được hỗ trợ. Hãy tải lại file Word để tạo lại biểu mẫu trên trình soạn thảo v3.
      </p>
      <Button size="sm" onClick={() => navigate("/templates/new", { state: recreateState(template) })}>
        <Upload className="size-4" />
        Tạo lại trên v3
      </Button>
    </div>
  );
}
