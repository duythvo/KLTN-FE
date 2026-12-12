import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { InnovationList } from "@/features/innovations/components/InnovationList";
import type { FieldSchema } from "@/services/formTemplate.types";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(), submit: vi.fn(), window: vi.fn(), error: vi.fn(), navigate: vi.fn(),
  list: { innovations: [] as unknown[], totalElements: 0, totalPages: 0, isLoading: true, isError: false },
}));
vi.mock("@/features/formTemplates/api", () => ({ formTemplateApi: { uploadFile: mocks.upload } }));
vi.mock("@/features/innovationRounds/api", () => ({ innovationRoundApi: { getOperationWindow: mocks.window } }));
vi.mock("@/features/innovations/hooks/useMyInnovations", () => ({ useMyInnovations: () => mocks.list }));
vi.mock("@/features/innovations/hooks/useInnovationMutations", () => ({
  useSubmitInnovation: () => ({ mutate: mocks.submit, isPending: false }),
  useDeleteInnovation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/features/innovationRounds/hooks/useInnovationRounds", () => ({ useInnovationRounds: () => ({ rounds: [] }) }));
// mức trùng AI lấy qua TanStack Query; danh sách ở đây không kiểm tra phần này nên trả rỗng (không cần QueryClientProvider)
vi.mock("@/features/duplicateCheck/useDuplicateLevels", () => ({ useDuplicateLevels: () => ({}) }));
vi.mock("react-router-dom", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("sonner", () => ({ toast: { error: mocks.error, success: vi.fn() } }));

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  vi.clearAllMocks();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => { await act(async () => root.unmount()); container.remove(); });

const field: FieldSchema = {
  name: "rows", label: "Items", type: "repeat", confidence: 1,
  columns: [
    { name: "name", label: "Name", type: "text", confidence: 1 },
    { name: "file", label: "Attachment", type: "file", confidence: 1 },
  ],
};
async function startUpload(index: number) {
  let finish!: (value: unknown) => void;
  mocks.upload.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const input = container.querySelectorAll<HTMLInputElement>('input[type="file"]')[index];
  Object.defineProperty(input, "files", { value: [new File(["abc"], "attached.txt")] });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
  return { signal: mocks.upload.mock.lastCall![1] as AbortSignal, finish };
}
async function deleteFirst() {
  await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Xóa mục 1 của Items"]')!.click());
}
const uploaded = { data: { result: { fileKey: "file", fileName: "attached.txt", fileToken: "token" } } };
async function renderForm() {
  const change = vi.fn();
  await act(async () => root.render(createElement(MarkerTemplateForm, {
    fields: [field], initialValues: { rows: [{ name: "A", file: [] }, { name: "B", file: [] }] },
    onChange: change, onSubmit: async () => {},
  })));
  return change;
}

test("deleting an uploading repeat item aborts it and never attaches its file to the next item", async () => {
  const change = await renderForm();
  const upload = await startUpload(0);
  await deleteFirst();
  expect(upload.signal.aborted).toBe(true);
  await act(async () => upload.finish(uploaded));
  expect(change.mock.lastCall![0].rows).toEqual([{ name: "B", file: [] }]);
});

test("editing a repeat item and deleting its predecessor preserves its pending upload", async () => {
  const change = await renderForm();
  const upload = await startUpload(1);
  const name = container.querySelector<HTMLInputElement>('[id="field-rows.1.name"]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "B edited");
    name.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(upload.signal.aborted).toBe(false);
  await deleteFirst();
  expect(upload.signal.aborted).toBe(false);
  await act(async () => upload.finish(uploaded));
  expect(change.mock.lastCall![0].rows).toEqual([{ name: "B edited", file: [uploaded.data.result] }]);
});

test("a draft loaded after the initial render submits using its current round", async () => {
  mocks.list = { innovations: [], totalElements: 0, totalPages: 0, isLoading: true, isError: false };
  mocks.window.mockResolvedValue({ data: { result: { submissionAllowed: true } } });
  await act(async () => root.render(createElement(InnovationList)));
  mocks.list = { ...mocks.list, isLoading: false, totalElements: 1, totalPages: 1, innovations: [
    { id: "idea1", innovationName: "Test idea", status: "DRAFT", innovationRoundResponse: { id: "round1", name: "Round" } },
  ] };
  await act(async () => root.render(createElement(InnovationList)));
  await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Nộp sáng kiến lên cấp Khoa"]')!.click());
  expect(mocks.window).toHaveBeenCalledWith("round1");
  expect(mocks.submit).toHaveBeenCalledWith("idea1", expect.any(Object));
  expect(mocks.error).not.toHaveBeenCalled();
});
