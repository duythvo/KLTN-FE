import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { RoundListTab } from "@/features/innovationRounds/components/RoundListTab";
import { RoundCreateWizard } from "@/features/innovationRounds/components/RoundCreateWizard";

const mocks = vi.hoisted(() => ({ user: { roles: [{ name: "GIANG_VIEN" }] }, getAll: vi.fn(), activate: vi.fn(), create: vi.fn(), update: vi.fn(), rules:vi.fn() }));
vi.mock("@/context/AuthContext", () => ({ useOptionalAuth: () => ({ user: mocks.user }), useAuth: () => ({ user: mocks.user }) }));
vi.mock("@/features/innovationRounds/api", () => ({ innovationRoundApi: mocks }));
vi.mock("@/features/innovationRounds/scoringRuleApi", () => ({scoringRuleApi:{list:mocks.rules}}));
const draft = { id: "round", name: "Đợt 1", academicYear: "2026-2027", innovationRoundStatus: "DRAFT" };
let container: HTMLDivElement, root: Root, qc: QueryClient;
beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear();
  mocks.rules.mockResolvedValue({data:{result:[]}});
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  mocks.getAll.mockResolvedValue({ data: { result: { content: [draft], totalElements: 1, totalPages: 1 } } });
});
afterEach(async () => { await act(async () => root.unmount()); qc.clear(); container.remove(); localStorage.clear(); });
async function renderList() {
  await act(async () => {
    root.render(createElement(QueryClientProvider, { client: qc }, createElement(RoundListTab, {
      onViewDetail: vi.fn(), onConfigureTemplates: vi.fn(), onEditRound: vi.fn(), onCreateNew: vi.fn(),
    })));
  });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
}
test.each(["GIANG_VIEN", "QUAN_TRI_VIEN_KHOA", "TV_HOI_DONG", "QUAN_TRI_VIEN_HE_THONG"])("%s cannot see activation or editing controls", async role => {
  mocks.user = { roles: [{ name: role }] };
  await renderList();
  expect(container.textContent).toContain("Đợt 1");
  expect(container.querySelector('[aria-label^="Kích hoạt đợt"]')).toBeNull();
  expect(container.querySelector('[aria-label^="Chỉnh sửa thông tin"]')).toBeNull();
});
test.each([
  ["DRAFT", "Nháp"], ["ACTIVE", "Đang hoạt động"], ["COMPLETE", "Hoàn thành"], ["DISABLED", "Đã huỷ"],
  ["UNKNOWN", "Không xác định"],
])("round status %s has the correct label", async (status, label) => {
  mocks.getAll.mockResolvedValue({ data: { result: { content: [{ ...draft, innovationRoundStatus: status }], totalElements: 1, totalPages: 1 } } });
  await renderList();
  expect(container.querySelector("tbody")!.textContent).toContain(label);
  expect(container.textContent).not.toContain("Không hoạt động");
});
test.each(["ADMIN", "QUAN_TRI_VIEN_QLKH_HTQT"])("%s can activate a draft and the list refreshes", async role => {
  mocks.user = { roles: [{ name: role }] };
  mocks.activate.mockImplementation(async () => {
    const active = { ...draft, innovationRoundStatus: "ACTIVE" };
    mocks.getAll.mockResolvedValue({ data: { result: { content: [active], totalElements: 1, totalPages: 1 } } });
    return { data: { result: { innovationRound: active } } };
  });
  await renderList();
  const button = container.querySelector<HTMLButtonElement>('[aria-label^="Kích hoạt đợt"]')!;
  expect(button).not.toBeNull();
  await act(async () => button.click());
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
  expect(mocks.activate).toHaveBeenCalledWith("round");
  expect(container.textContent).toContain("Đang hoạt động");
  expect(container.querySelector('[aria-label^="Kích hoạt đợt"]')).toBeNull();
});
test("finishing the wizard creates a draft without a publish action", async () => {
  localStorage.setItem("kltn_innovation_round_wizard_draft", JSON.stringify({
    decisionNumber:"TEST",decisionTitle:"Test rule",passingScore:90,criteriaList:[{id:"c",code:"1",name:"Overall",maxScore:100,scoringMode:"SUM",subCriteria:[]}],
    currentStep: 5, academicYear: "2026-2027", customName: "Test round", issuedDate: "2026-10-01", startDate: "2026-11-01", endDate: "2026-11-30",
    phases: [
      { id: "1", name: "Tiếp nhận", phaseType: "SUBMISSION", startDate: "2026-11-01", endDate: "2026-11-10", isDeadline: true },
      { id: "2", name: "Chấm điểm", phaseType: "SCORING", reviewCouncilLevel: "KHOA", startDate: "2026-11-11", endDate: "2026-11-20" },
      { id: "3", name: "Công bố", phaseType: "ANNOUNCEMENT", startDate: "2026-11-21", endDate: "2026-11-30" },
    ],
  }));
  mocks.create.mockResolvedValue({ data: { result: { innovationRound: draft } } });
  await act(async () => root.render(createElement(QueryClientProvider, { client: qc }, createElement(RoundCreateWizard, { onSuccess: vi.fn(), onCancel: vi.fn() }))));
  expect(container.textContent).not.toContain("Xuất bản");
  const create = [...container.querySelectorAll("button")].find(b => b.textContent?.trim() === "Tạo đợt")!;
  await act(async () => create.click());
  expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ innovationRoundStatus: "DRAFT" }));
});
