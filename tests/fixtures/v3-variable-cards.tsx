import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SourceRoundContext } from "../../src/features/templateEditorV3/SourceConfiguration";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { FieldEditor, FieldList, RepeatGroupEditor } from "../../src/features/templateEditorV3/VariablePanel";
import type { FieldSchema } from "../../src/services/formTemplate.types";
import "../../src/index.css";

const initial: FieldSchema[] = [
  { name: "nam_hoc", label: "Năm học", type: "text", smartType: "academic_year", required: true, confidence: 1 },
  { name: "ho_ten", label: "Họ và tên tác giả", type: "text", required: true, confidence: 1 },
  { name: "hieu_qua", label: "Về hiệu quả thực tế đạt được và ảnh hưởng tích cực đối với đơn vị", type: "textarea", confidence: 1 },
  { name: "ket_luan", label: "Kết luận về sáng kiến", type: "radio", options: ["Công nhận", "Không công nhận"], confidence: 1 },
  { name: "sang_kien", label: "Danh sách sáng kiến", type: "repeat", columns: [
    { name: "ten", label: "Tên sáng kiến", type: "text", required: true, confidence: 1 },
    { name: "danh_gia", label: "Đánh giá khả năng tiếp tục duy trì và phát triển kết quả thực hiện", type: "select", options: ["Đạt", "Chưa đạt"], confidence: 1 },
  ], confidence: 1 },
  { name: "tai_lieu", label: "Tài liệu đính kèm", type: "file", confidence: 1 },
];
function App() {
  const [fields, setFields] = useState(initial);
  const [selected, setSelected] = useState<string | null>(null);
  const field = fields.flatMap(f => [f, ...(f.columns ?? []).map(c => ({ ...c, name: `${f.name}.${c.name}` }))]).find(f => f.name === selected);
  const remove = (name: string) => { setFields(current => current.filter(f => f.name !== name)); setSelected(null); };
  const patch = (patch: Partial<FieldSchema>) => setFields(current => current.map(f => f.name === selected ? { ...f, ...patch } : f));
  return <main className="mx-auto grid max-w-4xl items-start gap-6 bg-slate-50 p-4 sm:grid-cols-2">
    <section className="min-w-0 space-y-4"><h1 className="text-lg font-semibold">Danh sách thuộc tính</h1>
      <FieldList fields={fields} placed={[]} selected={selected} onSelect={setSelected} onDelete={remove} />
    </section>
    <section className="min-w-0">{field?.type === "repeat"
      ? <RepeatGroupEditor key={field.name} group={field} busy={false} onChange={patch} onEditChild={name => setSelected(`${field.name}.${name}`)} onDeleteChild={name => patch({ columns: field.columns?.filter(c => c.name !== name) })} onDelete={() => remove(field.name)} onClose={() => setSelected(null)} />
      : field && <FieldEditor key={field.name} field={field} occurrences={[]} textWrap="Inline" busy={false} inRepeat={field.name.includes(".")} onChange={patch} onRename={() => {}} onDelete={() => remove(field.name)} onDuplicate={() => {}} onReveal={() => {}} onWrap={() => {}} onResize={() => {}} onTextLayout={() => {}} onClose={() => setSelected(null)} />}</section>
  </main>;
}
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SourceRoundContext.Provider value="r1"><App /></SourceRoundContext.Provider></QueryClientProvider>);
