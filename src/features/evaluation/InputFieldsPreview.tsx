import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formTemplateApi, type FormTemplateCode } from "@/features/evaluation/formTemplates";

/**
 * Xem trước "Ô nhập sẽ hiện cho người điền" của một chức năng (mẫu đang gắn chung): các biến của mẫu V3 mà hệ thống không có
 * dữ liệu — người điền nhập ở mục "Thông tin bổ sung". Dùng để rà cấu hình mẫu trước khi tạo đợt.
 */
export function InputFieldsPreview({ code }: { code: FormTemplateCode }) {
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ["ees-input-fields", code, undefined], queryFn: () => formTemplateApi.inputFields(code), enabled: open });
  return (
    <details className="mt-2 text-sm" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer text-[#21409A]">Ô nhập sẽ hiện cho người điền</summary>
      {q.isLoading ? <p role="status" className="mt-1 text-slate-500">Đang tải…</p>
        : q.isError ? <p role="alert" className="mt-1 text-red-700">Không tải được.</p>
          : !q.data?.length ? <p className="mt-1 text-slate-600">Không có — mọi biến của mẫu đều do hệ thống điền.</p>
            : (
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
                {q.data.map((f) => (
                  <li key={f.name}>{f.label || f.name}{f.required ? " *" : ""} <span className="text-xs text-slate-500">({f.name})</span></li>
                ))}
              </ul>
            )}
    </details>
  );
}
