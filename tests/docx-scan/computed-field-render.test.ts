import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import type { FieldSchema } from "@/services/formTemplate.types";

// SK-13: ô tự tính được khoá trong fieldset — trước đây ValueInput gọi lại chính nó vẫn còn `compute` nên lồng vô hạn, trang đứng hình
test("a computed total renders once, locked, and adds up the score fields", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const fields: FieldSchema[] = [
    { name: "a", label: "A", type: "number", confidence: 1 },
    { name: "b", label: "B", type: "number", confidence: 1 },
    { name: "total", label: "Tổng", type: "number", confidence: 1, compute: { op: "sum", of: ["a", "b"] } },
  ];
  await act(async () => { root.render(createElement(MarkerTemplateForm, { fields, initialValues: { a: "30", b: "15.5" } })); });
  const total = container.querySelectorAll<HTMLInputElement>("#field-total");
  expect(total).toHaveLength(1);
  expect(total[0].value).toBe("45.5");
  expect(total[0].closest("fieldset[data-source-locked]")).not.toBeNull();
  await act(async () => { root.unmount(); });
  container.remove();
});
