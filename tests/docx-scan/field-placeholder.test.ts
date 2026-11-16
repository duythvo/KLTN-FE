import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { FieldPlaceholderInput } from "@/features/formTemplates/components/MarkerFieldConfiguration";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import type { FieldSchema } from "@/services/formTemplate.types";

test("a configured hint becomes the form placeholder without filling the value", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const hint = "Nhập họ và tên đầy đủ";
  function Editor() {
    const [field, setField] = useState<FieldSchema>({ name: "name", label: "Họ tên", type: "text", confidence: 1 });
    return createElement("div", null,
      createElement(FieldPlaceholderInput, { field, onChange: patch => setField({ ...field, ...patch }) }),
      createElement(MarkerTemplateForm, { fields: [field], onSubmit: async () => {} }));
  }
  try {
    await act(async () => root.render(createElement(Editor)));
    const configuration = container.querySelector<HTMLInputElement>('input[maxlength="2000"]')!;
    const changeHint = async (value: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(configuration, value);
      configuration.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await changeHint(hint);
    const input = container.querySelector<HTMLInputElement>('[id="field-name"]')!;
    expect(input.placeholder).toBe(hint);
    expect(input.value).toBe("");
    await changeHint("");
    expect(input.placeholder).toBe("");
  } finally { await act(async () => root.unmount()); container.remove(); }
});

test("saved hints appear on multiline fields, table columns, repeat children, selects and dates", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const text = (name: string): FieldSchema => ({ name, label: name, type: "text", confidence: 1, placeholder: `Hint ${name}` });
  const fields: FieldSchema[] = [
    { ...text("notes"), type: "textarea" },
    { ...text("choice"), type: "select", options: ["A"] },
    { ...text("day"), type: "date" },
    { ...text("table"), type: "table", columns: [text("column")] },
    { ...text("repeat"), type: "repeat", columns: [text("child")] },
  ];
  try {
    await act(async () => root.render(createElement(MarkerTemplateForm, {
      fields: JSON.parse(JSON.stringify(fields)), initialValues: { table: [{}], repeat: [{}] }, onSubmit: async () => {},
    })));
    for (const [id, hint] of [["field-notes", "Hint notes"], ["field-table.0.column", "Hint column"], ["field-repeat.0.child", "Hint child"]]) {
      expect(container.querySelector(`[id="${id}"]`)?.getAttribute("placeholder")).toBe(hint);
    }
    expect(container.querySelector('select option[value=""]')?.textContent).toBe("Hint choice");
    expect(container.textContent).toContain("Hint day");
  } finally { await act(async () => root.unmount()); }
});
