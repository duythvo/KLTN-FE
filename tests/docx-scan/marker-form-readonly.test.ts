import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import type { FieldSchema } from "@/services/formTemplate.types";

const text = (name: string): FieldSchema => ({ name, label: name, type: "text", confidence: 1 });

test("saved forms retain exact values, skip current profile defaults and cannot submit or change", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const onSubmit = vi.fn(), onChange = vi.fn();
  const fields: FieldSchema[] = [
    { ...text("name"), smartType: "user_data", userFieldKey: "fullName" },
    { ...text("day"), type: "date", smartType: "current_date" },
    { ...text("notes"), type: "textarea" },
    { ...text("amount"), type: "number" },
    { ...text("checked"), type: "checkbox" },
    { ...text("choice"), type: "select", options: ["A", "B"] },
    { ...text("items"), type: "repeat", columns: [text("child")] },
    { ...text("rows"), type: "table", columns: [text("cell")] },
    { ...text("files"), type: "file" },
  ];
  const initialValues = {
    name: "", day: "", notes: "Saved\ntext", amount: 0, checked: false, choice: "B",
    items: [{ child: "Saved child" }], rows: [{ cell: "Saved cell" }],
    files: [{ fileName: "saved.pdf", fileKey: "stored", fileToken: "token" }],
  };
  try {
    await act(async () => root.render(createElement(MarkerTemplateForm, {
      fields, initialValues, readOnly: true, onSubmit, onChange,
      prefill: { user: { fullName: "New profile name" } },
    })));
    const value = (id: string) => container.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[id="${id}"]`)!.value;
    expect(value("field-name")).toBe("");
    expect(value("field-day")).toBe("");
    expect(value("field-notes")).toBe("Saved\ntext");
    expect(value("field-amount")).toBe("0");
    expect(value("field-choice")).toBe("B");
    expect(value("field-items.0.child")).toBe("Saved child");
    expect(value("field-rows.0.cell")).toBe("Saved cell");
    expect(container.querySelector<HTMLInputElement>("#field-checked")!.checked).toBe(false);
    expect([...container.querySelectorAll("input, textarea, select, button")].every(input => input.matches(":disabled"))).toBe(true);
    expect(container.querySelector('button[type="submit"]')).toBeNull();
    expect(container.querySelector('a[href="/form-attachments/token"]')?.textContent).toBe("saved.pdf");
    await act(async () => container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(initialValues.items).toEqual([{ child: "Saved child" }]);
  } finally { await act(async () => root.unmount()); container.remove(); }
});

test("editable forms still accept changes and submit normally", async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const onSubmit = vi.fn().mockResolvedValue(undefined), onChange = vi.fn();
  try {
    await act(async () => root.render(createElement(MarkerTemplateForm, {
      fields: [text("name")], initialValues: { name: "Before" }, onSubmit, onChange,
    })));
    const input = container.querySelector<HTMLInputElement>("#field-name")!;
    expect(input.matches(":disabled")).toBe(false);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "After");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onChange).toHaveBeenCalledWith({ name: "After" });
    expect(onSubmit).toHaveBeenCalledWith({ name: "After" });
  } finally { await act(async () => root.unmount()); container.remove(); }
});
