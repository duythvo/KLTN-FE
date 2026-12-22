import type { SuperDoc } from "superdoc";
import { scrollWithin } from "./scrollWithin";
import type { V3WrapType } from "@/services/formTemplate.types";
import {
  parseTag,
  TAG_PREFIX,
  type DocxEditorAdapter,
  type InsertMode,
  type ParagraphText,
  type PlacedImage,
  type PlacedVariable,
  type VariableGeometry,
} from "./adapter";
import type { DateMatch } from "./datePatterns";

type DocApi = NonNullable<ReturnType<SuperDoc["getDocumentApi"]>>;
type CreateControlInput = Parameters<DocApi["create"]["contentControl"]>[0];
type MoveControlInput = Parameters<DocApi["contentControls"]["move"]>[0];
type MoveImageInput = Parameters<DocApi["images"]["move"]>[0];
type ControlTarget = MoveControlInput["target"];
type SelectionInfo = Awaited<ReturnType<DocApi["selection"]["current"]>>;
type SelectionTarget = NonNullable<SelectionInfo["selectionTarget"]>;

/** Biên nhận của một thay đổi: SuperDoc báo từ chối bằng `{ success: false, failure }` thay vì ném lỗi. */
function ensure<T>(result: T, action: string): T {
  const r = result as { success?: boolean; failure?: { message?: string; code?: string } };
  if (r && r.success === false) throw new Error(`${action}: ${r.failure?.message ?? r.failure?.code ?? "bị từ chối"}`);
  return result;
}

/** Khung giữ chỗ nét đứt vẽ trên canvas, để thấy ô chữ ký khi thiết kế. */
function placeholderImage(label: string, widthPx: number, heightPx: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = widthPx * 2;
  canvas.height = heightPx * 2;
  const g = canvas.getContext("2d");
  if (!g) return "";
  g.scale(2, 2);
  g.fillStyle = "rgba(16, 185, 129, 0.08)";
  g.fillRect(0, 0, widthPx, heightPx);
  g.setLineDash([6, 4]);
  g.strokeStyle = "#059669";
  g.lineWidth = 1.5;
  g.strokeRect(1, 1, widthPx - 2, heightPx - 2);
  g.fillStyle = "#047857";
  g.font = "600 12px 'Times New Roman', serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, widthPx / 2, heightPx / 2, widthPx - 12);
  return canvas.toDataURL("image/png");
}

const PT_TO_PX = 96 / 72;

/** Chữ thuần của một node Document API (mọi lá `text` theo thứ tự). */
function nodeText(node: unknown): string {
  if (node == null) return "";
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (typeof node !== "object") return "";
  const o = node as Record<string, unknown>;
  if (typeof o.text === "string" && !("content" in o) && !("inlines" in o)) return o.text;
  return Object.entries(o)
    .filter(([k]) => k !== "address" && k !== "properties" && k !== "style")
    .map(([, v]) => nodeText(v))
    .join("");
}

/**
 * "Họ và tên" swept → put the variable after ": " and, when the label is followed by a dotted/underscore
 * leader ("Họ và tên: ............"), let the variable replace the leader. Returns [start, end] offsets.
 */
export function placementAfterLabel(paragraphText: string, labelEnd: number): [number, number] {
  const rest = paragraphText.slice(labelEnd);
  const skip = /^[ \t\u00a0]*[:：]?[ \t\u00a0]*/.exec(rest)?.[0].length ?? 0;
  const leader = /^[.…_]{3,}/.exec(rest.slice(skip))?.[0].length ?? 0;
  return [labelEnd + skip, labelEnd + skip + leader];
}

/** Cài đặt {@link DocxEditorAdapter} trên Document API của SuperDoc. */
export class SuperDocAdapter implements DocxEditorAdapter {
  private readonly superdoc: SuperDoc;
  /**
   * Vùng chọn chụp lúc nhả chuột cuối cùng trong văn bản. Gõ tên biến trong popover làm focus của trình duyệt rời trình
   * soạn, nên thao tác chèn dùng ảnh chụp này thay vì vùng chọn hiện tại.
   */
  private captured: SelectionTarget | null = null;
  constructor(superdoc: SuperDoc) {
    this.superdoc = superdoc;
  }

  private get doc(): DocApi {
    const api = this.superdoc.getDocumentApi();
    if (!api) throw new Error("Trình soạn thảo chưa sẵn sàng.");
    return api;
  }

  async exportDocx(): Promise<Blob> {
    return this.superdoc.export({ exportType: ["docx"], triggerDownload: false });
  }

  async replaceDocument(file: File) {
    const editor = (
      this.superdoc as unknown as {
        activeEditor?: { replaceFile?: (f: File) => Promise<{ state?: string } | undefined> };
      }
    ).activeEditor;
    if (!editor?.replaceFile) return false;
    const result = await editor.replaceFile(file);
    this.captured = null;
    return !result?.state || result.state === "editing-ready";
  }

  /** Tab chèn khoảng trắng tại con trỏ: tab thật sẽ nhảy tới tab stop có dấu chấm dẫn (leader) của mẫu. */
  async insertTabSpaces() {
    await this.doc.insert({ value: " ".repeat(8) } as Parameters<DocApi["insert"]>[0]);
  }

  async getSelection() {
    const sel = await this.doc.selection.current({ includeText: true });
    this.captured = sel.selectionTarget ?? null;
    const text = (sel.text ?? "").trim();
    return { text, empty: !text, target: sel.selectionTarget ?? undefined };
  }

  /**
   * Vùng chọn hiện tại khi trình soạn còn giữ con trỏ (nút trên thanh công cụ giữ focus nhờ preventDefault),
   * không thì dùng ảnh chụp lúc nhả chuột (ô nhập trong popover lấy mất focus).
   */
  private async currentTarget(preferLive: boolean): Promise<SelectionTarget | null> {
    if (preferLive) {
      const live = (await this.doc.selection.current({})).selectionTarget;
      if (live) return live;
    }
    return this.captured ?? (await this.doc.selection.current({})).selectionTarget ?? null;
  }

  private async caretTarget(mode: InsertMode, selection?: unknown) {
    // chèn kiểu "caret" đến từ nút trên thanh công cụ / inspector → con trỏ hiện tại; chèn khi quét → vùng đã quét.
    const target = (selection as SelectionTarget | undefined) ?? (await this.currentTarget(mode === "caret"));
    if (!target) throw new Error("Hãy đặt con trỏ hoặc quét chọn một đoạn văn bản trong tài liệu.");
    if (mode === "replace") return target;
    if (mode === "after" && target.end.kind === "text") {
      const end = target.end;
      try {
        const result = await this.doc.getNodeById({
          nodeId: end.blockId,
          nodeType: "paragraph",
          story: end.story,
        } as Parameters<DocApi["getNodeById"]>[0]);
        const text = nodeText(result.node);
        if (text.length >= end.offset) {
          const [from, to] = placementAfterLabel(text, end.offset);
          return { ...target, start: { ...end, offset: from }, end: { ...end, offset: to } };
        }
      } catch {
        /* dự phòng: đặt ngay sau vùng chọn */
      }
    }
    const point = mode === "after" ? target.end : target.start;
    return { ...target, start: point, end: point };
  }

  async insertRepeatGroup({ key, label, selection }: { key: string; label: string; selection?: unknown }) {
    const at = await this.caretTarget("replace", selection);
    if (at.start.kind !== "text" || at.end.kind !== "text") throw new Error("Hãy quét vùng văn bản cần tạo nhóm.");
    const rangeControls = await this.doc.contentControls.listInRange({
      startBlockId: at.start.blockId,
      endBlockId: at.end.blockId,
    });
    if (rangeControls.items.some((c) => ["repeat", "table", "column"].includes(parseTag(c.properties.tag)?.kind ?? "")))
      throw new Error("Hãy chọn vùng không chứa nhóm lặp lại hoặc bảng dữ liệu đã quét.");
    // Không truyền content thì bọc các đoạn có sẵn, kể cả run và control lồng bên trong.
    const result = ensure(
      await this.doc.create.contentControl({
        kind: "block",
        controlType: "richText",
        lockMode: "unlocked",
        tag: `kltn:repeat:${key}`,
        alias: label,
        at,
      }),
      "Không tạo được nhóm lặp lại",
    );
    const target = (result as { contentControl: ControlTarget }).contentControl;
    if (await this.enclosingGroup(target)) {
      await this.doc.contentControls.unwrap({ target });
      throw new Error("Hãy chọn vùng nằm ngoài nhóm hiện có để tạo nhóm mới.");
    }
    // Nhóm là đường biên quanh chữ sửa được. Không để nguyên cả vùng của nó được chọn cho lần quét sau.
    this.captured = null;
    await this.setSelection({ kind: "selection", start: at.start, end: at.start }).catch(() => {
      // Bọc đã thành công; host bàn phím tạm thời chưa sẵn sàng không được làm mất schema của nhóm.
      this.captured = null;
    });
  }

  private async enclosingGroup(target: ControlTarget): Promise<string | undefined> {
    let parent = await this.doc.contentControls.getParent({ target });
    while (parent) {
      const parsed = parseTag(parent.properties.tag);
      if (parsed?.kind === "repeat") return parsed.key;
      parent = await this.doc.contentControls.getParent({ target: parent.target });
    }
    return undefined;
  }

  async insertVariable({
    key,
    label,
    mode,
    controlType = "text",
    selection,
  }: {
    key: string;
    label: string;
    mode: InsertMode;
    controlType?: "text" | "date" | "richText";
    selection?: unknown;
  }) {
    const at = await this.caretTarget(mode, selection);
    const input = {
      kind: "inline",
      controlType,
      tag: TAG_PREFIX + key,
      alias: label,
      at,
      content: `[${key}]`,
    } as CreateControlInput;
    ensure(await this.doc.create.contentControl(input), "Không tạo được biến");
  }

  private async paragraphText(blockId: string, story?: unknown): Promise<string> {
    const result = await this.doc.getNodeById({ nodeId: blockId, nodeType: "paragraph", story } as Parameters<
      DocApi["getNodeById"]
    >[0]);
    return nodeText(result.node);
  }

  async paragraphOf(selection?: unknown) {
    const target = (selection as SelectionTarget | undefined) ?? (await this.currentTarget(false));
    if (
      !target ||
      target.start.kind !== "text" ||
      target.end.kind !== "text" ||
      target.start.blockId !== target.end.blockId
    )
      return null;
    try {
      const text = await this.paragraphText(target.start.blockId, target.start.story);
      return {
        blockId: target.start.blockId,
        story: target.start.story,
        text,
        from: target.start.offset,
        to: target.end.offset,
      };
    } catch {
      return null;
    }
  }

  async dateParagraphs(): Promise<ParagraphText[]> {
    const found = await this.doc.find({
      select: {
        type: "text",
        pattern: "ngày|tháng|năm|[.…_]/|(19|20)[ \u00a0]*[.…_]|[.…_]{2,}[ \u00a0]*[-–]",
        mode: "regex",
        caseSensitive: false,
      },
      limit: 1000,
    } as Parameters<DocApi["find"]>[0]);
    const ids = [
      ...new Set(
        (found.items ?? []).map((i) => (i.address as { nodeId?: string }).nodeId).filter((id): id is string => !!id),
      ),
    ];
    const out: ParagraphText[] = [];
    for (const blockId of ids) {
      try {
        out.push({ blockId, text: await this.paragraphText(blockId) });
      } catch {
        /* không phải đoạn văn */
      }
    }
    return out;
  }

  async insertDateVariable({
    key,
    label,
    paragraph,
    match,
  }: {
    key: string;
    label: string;
    paragraph: ParagraphText;
    match: DateMatch;
  }) {
    const story = (paragraph.story as SelectionTarget["start"] extends { story?: infer S } ? S : never) ?? {
      kind: "story",
      storyType: "body",
    };
    const range = (start: number, end: number) => ({
      kind: "selection",
      start: { kind: "text", blockId: paragraph.blockId, offset: start, story },
      end: { kind: "text", blockId: paragraph.blockId, offset: end, story },
    });
    if (match.kind === "academicYear") {
      ensure(
        await this.doc.create.contentControl({
          kind: "inline",
          controlType: "text",
          tag: TAG_PREFIX + key,
          alias: label,
          at: range(match.slot.start, match.slot.end),
          content: `[${key}]`,
        } as CreateControlInput),
        "Không tạo được biến năm học",
      );
      return;
    }
    const shown: Record<string, string> = { dd: "ngày", MM: "tháng", yyyy: "năm" };
    const space = (at: number) =>
      this.doc.insert({ target: range(at, at), value: " " } as Parameters<DocApi["insert"]>[0]);
    for (const slot of [...match.slots].sort((a, b) => b.start - a.start)) {
      // "ngày ....tháng" → "ngày 05 tháng": the blank touched the words, the value must not
      let { start, end } = slot;
      // ("…/…/…" vẫn là "05/03/2026": chỉ thêm khoảng trắng cạnh chữ cái / chữ số)
      if (end < paragraph.text.length && /[\p{L}\p{N}]/u.test(paragraph.text[end]))
        ensure(await space(end), "Không chèn được khoảng trắng");
      if (start > 0 && /[\p{L}\p{N}]/u.test(paragraph.text[start - 1])) {
        ensure(await space(start), "Không chèn được khoảng trắng");
        start += 1;
        end += 1;
      }
      // "… năm" at the line end: nothing to wrap, so a "…" is written first and becomes the year ("năm 2026" when filled)
      if (start === end) {
        ensure(
          await this.doc.insert({ target: range(start, start), value: "…" } as Parameters<DocApi["insert"]>[0]),
          "Không chèn được chỗ điền năm",
        );
        end += 1;
      }
      const created = ensure(
        await this.doc.create.contentControl({
          kind: "inline",
          controlType: "date",
          tag: TAG_PREFIX + key,
          alias: `${label} (${shown[slot.part]})`,
          at: range(start, end),
          content: `[${shown[slot.part]}]`,
        } as CreateControlInput),
        `Không tạo được phần ${shown[slot.part]} của biến ngày`,
      );
      const target = (created as { contentControl: ControlTarget }).contentControl;
      ensure(
        await this.doc.contentControls.date.setDisplayFormat({ target, format: slot.part }),
        "Không đặt được định dạng ngày",
      );
    }
  }

  async insertOption({
    key,
    label,
    optionKey,
    optionLabel,
    selection,
  }: {
    key: string;
    label: string;
    optionKey: string;
    optionLabel: string;
    selection?: unknown;
  }) {
    // Chữ của lựa chọn đã có sẵn trong biểu mẫu ("☐ Nam"): đặt checkbox ngay trước nhãn đã quét.
    const swept = (selection as SelectionTarget | undefined) ?? (await this.currentTarget(false));
    if (!swept) throw new Error("Hãy quét chọn chữ của lựa chọn.");
    const at = { ...swept, end: swept.start };
    const input = {
      kind: "inline",
      controlType: "checkbox",
      tag: `${TAG_PREFIX}${key}:${optionKey}`,
      alias: `${label}: ${optionLabel}`,
      at,
      content: "☐",
    } as CreateControlInput;
    ensure(await this.doc.create.contentControl(input), `Không tạo được ô chọn ${optionLabel}`);
  }

  async insertPictureVariable({
    key,
    label,
    widthPt,
    heightPt,
    floating,
    wrap,
  }: {
    key: string;
    label: string;
    widthPt: number;
    heightPt: number;
    floating: boolean;
    wrap: V3WrapType;
  }) {
    const at = await this.caretTarget("caret");
    const created = ensure(
      await this.doc.create.contentControl({
        kind: "inline",
        controlType: "richText",
        tag: TAG_PREFIX + key,
        alias: label,
        at,
        content: " ",
      } as CreateControlInput),
      "Không tạo được ô ảnh",
    );
    const target = (created as { contentControl: ControlTarget }).contentControl;
    const widthPx = Math.round(widthPt * PT_TO_PX),
      heightPx = Math.round(heightPt * PT_TO_PX);
    const image = ensure(
      await this.doc.create.image({
        src: placeholderImage(label, widthPx, heightPx),
        alt: label,
        size: { width: widthPx, height: heightPx, unit: "px" },
        at: { kind: "inContentControl", target, replaceContent: true },
      } as Parameters<DocApi["create"]["image"]>[0]),
      "Không chèn được khung ảnh",
    );
    const imageId = (image as { image: { nodeId: string } }).image.nodeId;
    await this.doc.images.setName({ imageId, name: key });
    if (floating) {
      ensure(await this.doc.images.convertToFloating({ imageId }), "Không chuyển được sang ảnh nổi");
      // Giữ khung cạnh đoạn văn của nó thay vì nhảy về góc trang. Chỉ dùng offset: căn lề cùng với offset
      // sẽ xuất ra <wp:align> + <wp:posOffset>, Word không mở được.
      await this.doc.images.setPosition({
        imageId,
        position: { hRelativeFrom: "column", vRelativeFrom: "paragraph", marginOffset: { horizontal: 0, top: 0 } },
      });
      if (wrap !== "Inline") await this.setImageWrap(imageId, wrap);
    }
  }

  async listVariables(): Promise<PlacedVariable[]> {
    const res = await this.doc.contentControls.list();
    const hasGroups = res.items.some((c) => parseTag(c.properties.tag)?.kind === "repeat");
    const out: PlacedVariable[] = [];
    for (const c of res.items) {
      const parsed = parseTag(c.properties?.tag);
      if (!parsed) continue;
      out.push({
        id: c.id,
        tag: c.properties.tag as string,
        ...parsed,
        alias: c.properties?.alias,
        controlType: c.controlType,
        text: c.text,
        floating: (c.target as { story?: { storyType?: string } }).story?.storyType === "textbox",
        groupKey: hasGroups ? await this.enclosingGroup(c.target) : undefined,
      });
    }
    return out;
  }

  private async controlOf(id: string) {
    const res = await this.doc.contentControls.list();
    const found = res.items.find((c) => c.id === id);
    if (!found) throw new Error("Không tìm thấy biến trong tài liệu (có thể đã bị xoá).");
    return found;
  }

  private async targetOf(id: string): Promise<ControlTarget> {
    return (await this.controlOf(id)).target;
  }

  async deleteVariable(id: string) {
    ensure(await this.doc.contentControls.delete({ target: await this.targetOf(id) }), "Không xoá được biến");
  }

  async deleteVariables(ids: string[]) {
    if (!ids.length) return;
    const controls = await this.doc.contentControls.list();
    const selected = [...new Set(ids)].map((id) => {
      const control = controls.items.find((item) => item.id === id);
      if (!control) throw new Error("Không tìm thấy biến cần xoá trong tài liệu.");
      return control;
    });
    const groups = selected.filter((control) => parseTag(control.properties.tag)?.kind === "repeat");
    const groupKeys = new Set(groups.map((control) => parseTag(control.properties.tag)!.key));
    const deleted = new Set(selected.filter((control) => !groups.includes(control)).map((control) => control.id));
    if (groups.length) {
      for (const control of controls.items) {
        const tag = parseTag(control.properties.tag);
        if (!tag || tag.kind === "repeat") continue;
        const owner = await this.enclosingGroup(control.target);
        if (owner && groupKeys.has(owner)) deleted.add(control.id);
      }
    }
    // Chỉ xóa các biến con rồi gỡ lớp nhóm: đoạn văn và run thường vẫn còn.
    // Một kế hoạch nguyên tử cũng giúp một lần Ctrl+Z khôi phục nhóm, các con và cấu hình của chúng.
    const entries = [
      ...controls.items
        .filter((control) => deleted.has(control.id))
        .map((control) => ({ operationId: "contentControls.delete", input: { target: control.target } })),
      ...groups.map((control) => ({ operationId: "contentControls.unwrap", input: { target: control.target } })),
    ];
    const result = await this.doc.plan.execute({ atomic: true, entries });
    if (result.failure) throw new Error(`Không xoá được biến: ${result.failure.message}`);
    this.captured = null;
  }

  async undo() {
    const result = await this.doc.history.undo();
    if (result.status === "rejected" || result.status === "partial")
      throw new Error("Không hoàn tác được toàn bộ thay đổi.");
    this.captured = null;
  }

  async redo() {
    const result = await this.doc.history.redo();
    if (result.status === "rejected" || result.status === "partial")
      throw new Error("Không làm lại được toàn bộ thay đổi.");
    this.captured = null;
  }

  async duplicateVariable(id: string) {
    const target = await this.targetOf(id);
    ensure(await this.doc.contentControls.copy({ target, destination: target }), "Không nhân bản được biến");
    // một khoảng trắng giữa bản gốc và bản sao, để hai badge đọc thành hai biến (cố gắng hết mức)
    try {
      await this.doc.contentControls.insertAfter({ target, content: " " });
    } catch {
      /* hai badge vẫn nằm cạnh nhau */
    }
  }

  async renameVariable(id: string, tag: string, alias: string) {
    const control = await this.controlOf(id);
    const previous = parseTag(control.properties.tag);
    const next = parseTag(tag);
    ensure(await this.doc.contentControls.patch({ target: control.target, tag, alias }), "Không đổi tên được biến");
    // Tag là metadata; Word vẽ nội dung của control, phần mà patch() giữ nguyên.
    if (previous?.kind === "scalar" && next?.kind === "scalar" && control.text === `[${previous.key}]`) {
      ensure(
        await this.doc.contentControls.replaceContent({
          target: await this.targetOf(id),
          content: `[${next.key}]`,
          format: "text",
        }),
        "Không cập nhật được tên biến trong văn bản",
      );
    }
  }

  private async caretParagraph() {
    const point = (await this.currentTarget(true))?.start;
    if (!point || point.kind !== "text") throw new Error("Hãy bấm vào vị trí mới trong văn bản trước.");
    return {
      target: { kind: "block", nodeType: "paragraph", nodeId: point.blockId, story: point.story },
      offset: point.offset,
    };
  }

  async moveVariableToCaret(id: string) {
    const target = await this.targetOf(id);
    const dest = await this.caretParagraph();
    ensure(
      await this.doc.contentControls.move({
        target,
        destination: { kind: "inParagraph", ...dest },
      } as MoveControlInput),
      "Không di chuyển được biến",
    );
  }

  async controlBlock(id: string) {
    const start = (
      (await this.controlOf(id)).selectionTarget as { start?: { kind?: string; blockId?: string } } | undefined
    )?.start;
    return start?.kind === "text" ? start.blockId : undefined;
  }

  revealVariable(id: string) {
    const el = document.querySelector<HTMLElement>(`[data-sdt-id="${CSS.escape(id)}"]`);
    scrollWithin(el, true);
    el?.animate?.(
      [
        { outlineColor: "#f59e0b", outlineWidth: "3px" },
        { outlineColor: "transparent", outlineWidth: "0px" },
      ],
      { duration: 1200 },
    );
  }

  measureVariable(id: string): VariableGeometry | null {
    const el = document.querySelector<HTMLElement>(
      `.superdoc-structured-content-inline[data-sdt-id="${CSS.escape(id)}"]`,
    );
    const fragment = el?.closest<HTMLElement>(".superdoc-fragment");
    const page = el?.closest<HTMLElement>(".superdoc-page");
    if (!el || !fragment || !page) return null;
    const box = el.getBoundingClientRect();
    const pageBox = page.getBoundingClientRect();
    const scale = pageBox.width / (page.offsetWidth || pageBox.width) || 1;
    const toPt = (px: number) => Math.round((px / scale) * 0.75 * 10) / 10;
    return {
      widthPt: Math.max(60, toPt(box.width) + 12),
      heightPt: Math.max(14, toPt(box.height) + 2),
      offsetXPt: toPt(box.left - pageBox.left),
      offsetYPt: toPt(box.top - fragment.getBoundingClientRect().top),
    };
  }

  async listImages(): Promise<PlacedImage[]> {
    const res = await this.doc.images.list({});
    return res.items.map((i) => ({
      imageId: i.sdImageId,
      name: i.properties.name,
      placement: i.properties.placement,
      wrap: i.properties.wrap?.type as V3WrapType | undefined,
      widthPx: i.properties.size?.width,
      heightPx: i.properties.size?.height,
    }));
  }

  async setImageWrap(imageId: string, wrap: V3WrapType) {
    if (wrap === "Inline") {
      ensure(await this.doc.images.convertToInline({ imageId }), "Không chuyển được về nội dòng");
      return;
    }
    const current = (await this.listImages()).find((i) => i.imageId === imageId);
    if (current?.placement !== "floating")
      ensure(await this.doc.images.convertToFloating({ imageId }), "Không chuyển được sang ảnh nổi");
    ensure(await this.doc.images.setWrapType({ imageId, type: wrap }), "Không đổi được chế độ bao quanh chữ");
  }

  async setImageName(imageId: string, name: string) {
    ensure(await this.doc.images.setName({ imageId, name }), "Không đổi được tên khung ảnh");
  }

  async setImageSize(imageId: string, widthPx: number, heightPx: number) {
    ensure(
      await this.doc.images.setSize({ imageId, size: { width: widthPx, height: heightPx, unit: "px" } }),
      "Không đổi được kích thước",
    );
  }

  async selectVariable(id: string) {
    const control = await this.controlOf(id);
    if (!control.selectionTarget) throw new Error("Không xác định được nội dung biến để định dạng.");
    await this.setSelection(control.selectionTarget);
  }

  private async setSelection(target: SelectionTarget) {
    const authoring = (
      this.superdoc as unknown as {
        activeEditor?: {
          authoring?: {
            setSelectionTarget(i: { target: unknown; focus?: boolean }): Promise<{ ok: boolean; reason?: string }>;
          };
        };
      }
    ).activeEditor?.authoring;
    if (!authoring) throw new Error("Trình soạn thảo chưa sẵn sàng.");
    // "host-not-ready" chỉ tạm thời (trang bận trong chốc lát, vd. lúc xuất bản nháp): thử lại ngay sau đó
    let res = await authoring.setSelectionTarget({ target, focus: true });
    for (let attempt = 0; !res.ok && res.reason === "host-not-ready" && attempt < 30; attempt++) {
      await new Promise((r) => setTimeout(r, 50));
      res = await authoring.setSelectionTarget({ target, focus: true });
    }
    if (!res.ok) throw new Error(`Không chọn được nội dung trong văn bản (${res.reason ?? "?"}).`);
    this.captured = target;
  }

  async setCaret({
    blockId,
    offset,
    story,
  }: {
    blockId: string;
    offset: number;
    story?: { kind: "story"; storyType: string; textboxId?: string };
  }) {
    const point = {
      kind: "text" as const,
      blockId,
      offset,
      story: story ?? { kind: "story" as const, storyType: "body" },
    };
    await this.setSelection({ kind: "selection", start: point, end: point } as SelectionTarget);
    this.captured = null;
  }

  async imageOffset(imageId: string) {
    const image = (await this.doc.images.list({})).items.find((i) => i.sdImageId === imageId);
    return {
      horizontal: image?.properties.marginOffset?.horizontal ?? 0,
      top: image?.properties.marginOffset?.top ?? 0,
    };
  }

  async setImageOffset(imageId: string, horizontal: number, top: number, relativeTo?: "page") {
    const image = (await this.doc.images.list({})).items.find((i) => i.sdImageId === imageId);
    const anchor = image?.properties.anchorData;
    ensure(
      await this.doc.images.setPosition({
        imageId,
        position: {
          hRelativeFrom: relativeTo ?? anchor?.hRelativeFrom ?? "column",
          vRelativeFrom: relativeTo ?? anchor?.vRelativeFrom ?? "paragraph",
          marginOffset: { horizontal: Math.round(horizontal), top: Math.round(top) },
        },
      }),
      "Không di chuyển được khung ảnh",
    );
  }

  async floatImage(imageId: string) {
    ensure(await this.doc.images.convertToFloating({ imageId }), "Không chuyển được sang ảnh nổi");
    await this.doc.images.setPosition({
      imageId,
      position: { hRelativeFrom: "column", vRelativeFrom: "paragraph", marginOffset: { horizontal: 0, top: 0 } },
    });
    // khung vừa thả ra khỏi dòng phải đẩy chữ ra như khung chèn mới ("Chữ bao quanh"), không đè lên chữ
    ensure(await this.doc.images.setWrapType({ imageId, type: "Square" }), "Không đổi được chế độ bao quanh chữ");
  }

  async moveImageToCaret(imageId: string) {
    const dest = await this.caretParagraph();
    ensure(
      await this.doc.images.move({ imageId, to: { kind: "inParagraph", ...dest } } as MoveImageInput),
      "Không di chuyển được ảnh",
    );
  }
}
