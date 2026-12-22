/**
 * Hợp đồng độc lập engine giữa giao diện trình soạn biểu mẫu v3 và engine soạn DOCX.
 * Bản hiện tại bọc Document API của SuperDoc; engine khác chỉ cần viết adapter mới.
 *
 * Mô hình biến trong DOCX (dùng chung với KLTN-BE service/form/sdt):
 *   kltn:<key>               biến đơn (văn bản, ngày, lựa chọn, chữ ký, ảnh…)
 *   kltn:<key>:<option>      một checkbox của nhóm checkbox/radio
 *   kltn:table:<tableKey>    dòng mẫu của bảng dữ liệu
 *   kltn:<tableKey>.<column> biến ô trong dòng mẫu
 *   kltn:repeat:<key>       nhóm đoạn văn; các control lồng bên trong giữ tag riêng
 */
import type { V3WrapType } from "@/services/formTemplate.types";
import type { DateMatch } from "./datePatterns";

/** Tiền tố tag của biến KLTN. */
export const TAG_PREFIX = "kltn:";
/** Tiền tố tag của dòng mẫu bảng dữ liệu. */
export const TABLE_TAG_PREFIX = "kltn:table:";

/** Loại biến KLTN theo tag. */
export type PlacedKind = "scalar" | "option" | "table" | "column" | "repeat";

/** Một biến đã đặt trong văn bản. */
export interface PlacedVariable {
  id: string;
  tag: string;
  kind: PlacedKind;
  /** khóa biến đơn / lựa chọn, hoặc khóa cột với "column" */
  key: string;
  option?: string;
  tableKey?: string;
  alias?: string;
  controlType: string;
  text?: string;
  /** control nằm trong hộp văn bản nổi (kéo tự do trên trang) */
  floating?: boolean;
  /** Nhóm lặp bao quanh, theo cấu trúc văn bản. */
  groupKey?: string;
}

/** Vị trí vẽ biến, tính bằng point so với trang (x) và đoạn văn (y). */
export interface VariableGeometry {
  widthPt: number;
  heightPt: number;
  offsetXPt: number;
  offsetYPt: number;
}

/** Vùng chọn hiện tại trong trình soạn. */
export interface EditorSelection {
  text: string;
  empty: boolean;
  /** Ảnh chụp vùng chọn theo engine: lượt quét đang xếp hàng chèn vào chỗ người dùng đã quét, không phải con trỏ hiện tại. */
  target?: unknown;
}

/** Một ảnh / khung ảnh đã đặt trong văn bản. */
export interface PlacedImage {
  imageId: string;
  name?: string;
  placement: "inline" | "floating";
  wrap?: V3WrapType;
  widthPx?: number;
  heightPx?: number;
}

/** Cách chèn biến: sau vùng chọn, thay vùng chọn, hoặc tại con trỏ. */
export type InsertMode = "after" | "replace" | "caret";

/** Một đoạn văn của thân văn bản kèm chữ thuần (offset là offset chữ của trình soạn). */
export interface ParagraphText {
  blockId: string;
  text: string;
  /** story của đoạn văn theo engine */
  story?: unknown;
}

/** Hợp đồng giữa giao diện trình soạn v3 và engine DOCX (xem mô tả đầu file). */
export interface DocxEditorAdapter {
  exportDocx(): Promise<Blob>;
  insertTabSpaces(): Promise<void>;
  /**
   * Thay văn bản bên trong trình soạn đang chạy (sau một biến đổi phía backend). Nhanh hơn nhiều so với dựng trình
   * soạn mới (worker và bố cục vẫn sống). Trả false khi trình soạn không làm được; nơi gọi sẽ dựng lại.
   */
  replaceDocument(file: File): Promise<boolean>;
  getSelection(): Promise<EditorSelection | null>;
  insertRepeatGroup(input: { key: string; label: string; selection?: unknown }): Promise<void>;
  insertVariable(input: {
    key: string;
    label: string;
    mode: InsertMode;
    controlType?: "text" | "date" | "richText";
    selection?: unknown;
  }): Promise<void>;
  /** Control checkbox đặt ngay trước nhãn lựa chọn được quét (nhóm radio/checkbox). */
  insertOption(input: {
    key: string;
    label: string;
    optionKey: string;
    optionLabel: string;
    selection?: unknown;
  }): Promise<void>;
  /** Đoạn văn chứa vùng chọn, và offset của vùng chọn trong đoạn (null nếu vùng chọn trải nhiều đoạn). */
  paragraphOf(selection?: unknown): Promise<(ParagraphText & { from: number; to: number }) | null>;
  /** Paragraphs that may hold a date / school-year blank ("ngày", "tháng", "năm", "20…"). */
  dateParagraphs(): Promise<ParagraphText[]>;
  /**
   * Chỗ trống ngày → mỗi phần một control ngày cùng tag (w:dateFormat dd / MM / yyyy);
   * năm học → một control văn bản phủ cả chỗ trống. Đặt từ cuối lên để offset không lệch.
   */
  insertDateVariable(input: { key: string; label: string; paragraph: ParagraphText; match: DateMatch }): Promise<void>;
  /** Bản sao của biến đã đặt (cùng tag) ngay sau nó, để kéo tới chỗ giá trị lặp lại. */
  duplicateVariable(id: string): Promise<void>;
  /** Khung chữ ký / ảnh: control rich-text chứa ảnh giữ chỗ. */
  insertPictureVariable(input: {
    key: string;
    label: string;
    widthPt: number;
    heightPt: number;
    floating: boolean;
    wrap: V3WrapType;
  }): Promise<void>;
  listVariables(): Promise<PlacedVariable[]>;
  deleteVariable(id: string): Promise<void>;
  /** Xóa mọi chỗ xuất hiện của một trường trong một thay đổi văn bản (hoàn tác được một lần). */
  deleteVariables(ids: string[]): Promise<void>;
  undo(): Promise<void>;
  redo(): Promise<void>;
  renameVariable(id: string, tag: string, alias: string): Promise<void>;
  /** Chuyển biến tới vị trí con trỏ hiện tại (cùng dòng hoặc dòng khác). */
  moveVariableToCaret(id: string): Promise<void>;
  /** Id đoạn văn đang chứa control (undefined khi engine không cho biết). */
  controlBlock(id: string): Promise<string | undefined>;
  /** Chọn nội dung của biến trong văn bản để định dạng trên thanh công cụ áp vào các run được lưu. */
  selectVariable(id: string): Promise<void>;
  revealVariable(id: string): void;
  /** Hình học trên trang của biến, dùng để mở hộp văn bản nổi đúng chỗ chữ đang nằm. */
  measureVariable(id: string): VariableGeometry | null;
  listImages(): Promise<PlacedImage[]>;
  setImageWrap(imageId: string, wrap: V3WrapType): Promise<void>;
  /** Tên wp:docPr của ảnh nối khung với khóa biến. */
  setImageName(imageId: string, name: string): Promise<void>;
  setImageSize(imageId: string, widthPx: number, heightPx: number): Promise<void>;
  moveImageToCaret(imageId: string): Promise<void>;
  /** Đặt con trỏ tại một offset chữ của đoạn (điểm tìm bằng hit-test trên trang đã vẽ, xem hitTest.ts). */
  setCaret(point: {
    blockId: string;
    offset: number;
    story?: { kind: "story"; storyType: string; textboxId?: string };
  }): Promise<void>;
  /** Khoảng lệch của ảnh nổi so với điểm neo (cột / đoạn), tính bằng px CSS ở zoom 1. */
  imageOffset(imageId: string): Promise<{ horizontal: number; top: number }>;
  /** Di chuyển ảnh nổi: chỉ đổi offset (vừa căn lề vừa offset sẽ thành file Word không mở được). */
  setImageOffset(imageId: string, horizontal: number, top: number, relativeTo?: "page"): Promise<void>;
  /** Ảnh inline → ảnh nổi tại đoạn neo (offset 0), để kéo đi đâu cũng được. */
  floatImage(imageId: string): Promise<void>;
}

/** Phân tích một tag kltn. Trả null với content control lạ (giữ nguyên không đụng). */
export function parseTag(
  tag: string | undefined | null,
): Pick<PlacedVariable, "kind" | "key" | "option" | "tableKey"> | null {
  if (!tag || !tag.startsWith(TAG_PREFIX)) return null;
  if (tag.startsWith("kltn:repeat:")) return { kind: "repeat", key: tag.slice("kltn:repeat:".length) };
  if (tag.startsWith(TABLE_TAG_PREFIX)) {
    const tableKey = tag.slice(TABLE_TAG_PREFIX.length);
    return { kind: "table", key: tableKey, tableKey };
  }
  const body = tag.slice(TAG_PREFIX.length);
  const dot = body.indexOf(".");
  if (dot > 0) return { kind: "column", tableKey: body.slice(0, dot), key: body.slice(dot + 1) };
  const colon = body.indexOf(":");
  if (colon > 0) return { kind: "option", key: body.slice(0, colon), option: body.slice(colon + 1) };
  return { kind: "scalar", key: body };
}
