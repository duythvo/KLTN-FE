import { describe, expect, it, vi } from "vitest";
import type { SuperDoc } from "superdoc";
import { SuperDocAdapter } from "../../src/features/templateEditorV3/superDocAdapter";

function editorControl(tag: string, text: string) {
  const target = { id: "control-1" };
  const patch = vi.fn().mockResolvedValue({ success: true });
  const replaceContent = vi.fn().mockResolvedValue({ success: true });
  const doc = { contentControls: {
    list: vi.fn().mockResolvedValue({ items: [{ id: "control-1", target, properties: { tag }, text }] }),
    patch, replaceContent,
  } };
  const adapter = new SuperDocAdapter({ getDocumentApi: () => doc } as unknown as SuperDoc);
  return { adapter, patch, replaceContent, target };
}

describe("v3 variable rename", () => {
  it("updates both the Word tag and the visible placeholder", async () => {
    const { adapter, patch, replaceContent, target } = editorControl("kltn:ho_va_ten", "[ho_va_ten]");
    await adapter.renameVariable("control-1", "kltn:ho_ten", "Họ tên");
    expect(patch).toHaveBeenCalledWith({ target, tag: "kltn:ho_ten", alias: "Họ tên" });
    expect(replaceContent).toHaveBeenCalledWith({ target, content: "[ho_ten]", format: "text" });
  });

  it.each([
    ["kltn:ho_va_ten", "Nguyễn Văn An", "kltn:ho_ten"],
    ["kltn:ngay_lap", "[ngày]", "kltn:ngay_tao"],
    ["kltn:ngay_lap", "[tháng]", "kltn:ngay_tao"],
    ["kltn:ngay_lap", "[năm]", "kltn:ngay_tao"],
    ["kltn:lua_chon:co", "☐", "kltn:chap_thuan:co"],
    ["kltn:chu_ky", " ", "kltn:chu_ky_tac_gia"],
    ["kltn:table:bang_1", "[ho_va_ten]", "kltn:table:tac_gia"],
  ])("preserves non-placeholder content in %s (%s)", async (tag, text, newTag) => {
    const { adapter, patch, replaceContent } = editorControl(tag, text);
    await adapter.renameVariable("control-1", newTag, "Nhãn");
    expect(patch).toHaveBeenCalledOnce();
    expect(replaceContent).not.toHaveBeenCalled();
  });

  it("does not alter visible content when the metadata rename is rejected", async () => {
    const { adapter, patch, replaceContent } = editorControl("kltn:ho_va_ten", "[ho_va_ten]");
    patch.mockResolvedValue({ success: false, failure: { message: "locked" } });
    await expect(adapter.renameVariable("control-1", "kltn:ho_ten", "Họ tên")).rejects.toThrow("locked");
    expect(replaceContent).not.toHaveBeenCalled();
  });
});
