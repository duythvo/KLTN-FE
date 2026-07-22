# Frontend Reference — React 19 + Tailwind + Zustand + shadcn/ui

## 1. Dependencies

```bash
npm install mammoth zustand
npx shadcn@latest add form input textarea select table button dialog
```

## 2. Rendering the docx for viewing + selection (admin, template-config mode)

`mammoth.js` converts docx → HTML client-side (or you can do it server-side and just fetch HTML —
recommended, since mammoth's Node build is more reliable than trying to run it in-browser on a
raw ArrayBuffer fetched via CORS). Either way, the HTML is **display-only** — never sent back as
the source of truth; the backend always edits the real .docx XML.

```tsx
// TemplateViewer.tsx
import { useEffect, useRef, useState } from "react";
import { useTemplateEditorStore } from "@/store/templateEditorStore";

export function TemplateViewer({ templateId }: { templateId: string }) {
  const [html, setHtml] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const addPendingVariable = useTemplateEditorStore((s) => s.addPendingVariable);

  useEffect(() => {
    fetch(`/api/templates/${templateId}/preview-html`)
      .then((r) => r.text())
      .then(setHtml);
  }, [templateId]);

  function handleMouseUp() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !containerRef.current) return;

    const selectedText = selection.toString().trim();
    if (!selectedText) return;

    const range = selection.getRangeAt(0);
    const paragraphEl = range.startContainer.parentElement?.closest("p");
    const paragraphText = paragraphEl?.textContent ?? "";

    // Occurrence index: how many times selectedText appears in the WHOLE document
    // before this paragraph's occurrence — must match backend logic exactly.
    const allText = containerRef.current.textContent ?? "";
    const occurrenceIndex = countOccurrencesBefore(allText, paragraphText, selectedText);

    const before = paragraphText.slice(0, paragraphText.indexOf(selectedText));
    const after = paragraphText.slice(paragraphText.indexOf(selectedText) + selectedText.length);

    addPendingVariable({
      selectedText,
      paragraphContextBefore: before.slice(-40), // keep it short but disambiguating
      paragraphContextAfter: after.slice(0, 40),
      occurrenceIndex,
    });
  }

  return (
    <div
      ref={containerRef}
      onMouseUp={handleMouseUp}
      className="prose max-w-none rounded-lg border border-border bg-card p-8 shadow-sm select-text"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
```

A small dialog (shadcn `Dialog`) then opens on `addPendingVariable`, asking the admin for
`varKey`, `label`, `type` (TEXT/NUMBER/DATE/IMAGE/TABLE), `required`, optional `maxLength` — then
POSTs to `/api/templates/{id}/variables`.

## 3. Zustand store

```ts
// store/templateEditorStore.ts
import { create } from "zustand";

type VarType = "TEXT" | "NUMBER" | "DATE" | "IMAGE" | "TABLE";

interface PendingSelection {
  selectedText: string;
  paragraphContextBefore: string;
  paragraphContextAfter: string;
  occurrenceIndex: number;
}

interface TemplateVariable {
  id: string;
  varKey: string;
  label: string;
  type: VarType;
  required: boolean;
  maxLength?: number;
  orderIndex: number;
  tableColumns?: { key: string; label: string; type: VarType }[];
}

interface TemplateEditorState {
  templateId: string | null;
  variables: TemplateVariable[];
  pendingSelection: PendingSelection | null;
  addPendingVariable: (sel: PendingSelection) => void;
  clearPendingSelection: () => void;
  setVariables: (vars: TemplateVariable[]) => void;
}

export const useTemplateEditorStore = create<TemplateEditorState>((set) => ({
  templateId: null,
  variables: [],
  pendingSelection: null,
  addPendingVariable: (sel) => set({ pendingSelection: sel }),
  clearPendingSelection: () => set({ pendingSelection: null }),
  setVariables: (vars) => set({ variables: vars }),
}));
```

Keep a **separate** store for "fill mode" (`useFormFillStore`) holding the current
`Record<string, unknown>` form values, so template-configuration state and end-user form-filling
state never mix.

## 4. Dynamic form generator (end-user "fill mode")

```tsx
// DynamicTemplateForm.tsx
import { useForm } from "react-hook-form";
import { Form, FormField, FormItem, FormLabel, FormControl } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RepeatingTableField } from "./RepeatingTableField";

type TemplateVariable = {
  id: string; varKey: string; label: string;
  type: "TEXT" | "NUMBER" | "DATE" | "IMAGE" | "TABLE";
  required: boolean; maxLength?: number;
  tableColumns?: { key: string; label: string; type: string }[];
};

export function DynamicTemplateForm({
  variables,
  onSubmit,
}: {
  variables: TemplateVariable[];
  onSubmit: (data: Record<string, unknown>) => void;
}) {
  const form = useForm({ defaultValues: buildDefaults(variables) });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {variables
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((v) => (
            <FormField
              key={v.id}
              control={form.control}
              name={v.varKey}
              rules={{ required: v.required }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{v.label}{v.required && <span className="text-destructive"> *</span>}</FormLabel>
                  <FormControl>{renderFieldByType(v, field)}</FormControl>
                </FormItem>
              )}
            />
          ))}
        <button
          type="submit"
          className="rounded-md bg-primary px-4 py-2 text-primary-foreground hover:opacity-90"
        >
          Tạo tài liệu
        </button>
      </form>
    </Form>
  );
}

function renderFieldByType(v: TemplateVariable, field: any) {
  switch (v.type) {
    case "TEXT":
      return <Input {...field} maxLength={v.maxLength} />;
    case "NUMBER":
      return <Input type="number" {...field} />;
    case "DATE":
      return <Input type="date" {...field} />;
    case "IMAGE":
      return (
        <Input
          type="file"
          accept="image/*"
          onChange={(e) => field.onChange(e.target.files?.[0])}
        />
      );
    case "TABLE":
      return <RepeatingTableField columns={v.tableColumns ?? []} field={field} />;
    default:
      return <Input {...field} />;
  }
}
```

## 5. Repeating table field (e.g. "danh sách thành viên")

```tsx
// RepeatingTableField.tsx
import { useFieldArray, useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";

export function RepeatingTableField({
  columns,
  field,
}: {
  columns: { key: string; label: string; type: string }[];
  field: { name: string };
}) {
  const { control } = useFormContext();
  const { fields, append, remove } = useFieldArray({ control, name: field.name });

  return (
    <div className="space-y-2">
      <table className="w-full border border-border text-sm">
        <thead>
          <tr className="bg-muted">
            {columns.map((c) => (
              <th key={c.key} className="border border-border p-2 text-left">{c.label}</th>
            ))}
            <th className="w-10" />
          </tr>
        </thead>
        <tbody>
          {fields.map((row, idx) => (
            <tr key={row.id}>
              {columns.map((c) => (
                <td key={c.key} className="border border-border p-1">
                  <Input
                    className="border-0"
                    {...control.register(`${field.name}.${idx}.${c.key}`)}
                    type={c.type === "NUMBER" ? "number" : "text"}
                  />
                </td>
              ))}
              <td>
                <Button variant="ghost" size="icon" onClick={() => remove(idx)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => append(Object.fromEntries(columns.map((c) => [c.key, ""])))}
      >
        <Plus className="mr-1 h-4 w-4" /> Thêm dòng
      </Button>
    </div>
  );
}
```

## 6. Submit → generate → download

```ts
async function handleSubmit(formData: Record<string, unknown>, templateId: string) {
  const payload = new FormData();
  payload.append("data", JSON.stringify(formData));
  // append any File objects (IMAGE fields) separately, referenced by varKey

  const res = await fetch(`/api/templates/${templateId}/instances`, {
    method: "POST",
    body: payload,
  });
  const { instanceId } = await res.json();
  window.location.href = `/api/instances/${instanceId}/download?format=pdf`;
}
```

Let the user come back later, refetch `formDataJson` from `GET /api/instances/{id}`, repopulate
the same `DynamicTemplateForm` via `form.reset(savedData)`, and resubmit as a `PUT` to create a
new version rather than editing history in place.
