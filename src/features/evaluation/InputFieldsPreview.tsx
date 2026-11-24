import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formTemplateApi, type FormTemplateCode } from "@/features/evaluation/formTemplates";

/** Chức năng có form sinh theo mẫu (kê khai, chi bộ) — xem thêm ô nào gắn ý nghĩa nghiệp vụ. */
const DYNAMIC = ["MAU_01", "MAU_02", "MAU_03"];

/**
 * Xem trước "Ô nhập sẽ hiện cho người điền" của một chức năng (mẫu đang gắn chung). Kê khai / chi bộ: toàn bộ form sinh theo mẫu —
 * ô "→ nghiệp vụ" ghi vào đúng trường hệ thống (tên biến trùng khoá / mã danh mục), ô "biến mới" vào Thông tin bổ sung.
 * Không có ô nào gắn nghiệp vụ thì trang giữ form cố định. Chức năng khác: chỉ biến mới.
 */
export function InputFieldsPreview({ code }: { code: FormTemplateCode }) {
  const [open, setOpen] = useState(false);
  const dynamic = DYNAMIC.includes(code);
  const q = useQuery({
    queryKey: ["ees-preview-fields", code],
    queryFn: async () => dynamic ? formTemplateApi.formFields(code)
      : (await formTemplateApi.inputFields(code)).map((field) => ({ field, bind: null as string | null | undefined })),
    enabled: open,
  });
  const bound = (q.data ?? []).filter((x) => x.bind).length;
  return (
    <details className="mt-2 text-sm" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer text-[#21409A]">Ô nhập sẽ hiện cho người điền</summary>
      {q.isLoading ? <p role="status" className="mt-1 text-slate-500">Đang tải…</p>
        : q.isError ? <p role="alert" className="mt-1 text-red-700">Không tải được (backend chưa có bản mới?).</p>
          : !q.data?.length ? <p className="mt-1 text-slate-600">Không có — mọi biến của mẫu đều do hệ thống điền.</p>
            : (
              <>
                {dynamic && (
                  <p className={`mt-1 ${bound ? "text-emerald-700" : "text-amber-700"}`}>
                    {bound ? `Form sinh theo mẫu: ${bound} ô gắn nghiệp vụ, ${q.data.length - bound} biến mới.`
                      : "Không có ô nào gắn nghiệp vụ (tên biến không trùng danh mục) — trang giữ form cố định, các biến dưới đây vào Thông tin bổ sung."}
                  </p>
                )}
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
                  {q.data.map((x) => (
                    <li key={x.field.name}>{x.field.label || x.field.name}{x.field.required ? " *" : ""}{" "}
                      <span className="text-xs text-slate-500">({x.field.name}{x.bind ? ` → nghiệp vụ: ${x.bind}` : dynamic ? " · biến mới" : ""})</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
    </details>
  );
}
