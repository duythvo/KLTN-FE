/**
 * Engine-neutral contract between the v3 template editor UI and the DOCX editor engine.
 * The current implementation wraps SuperDoc's Document API; another engine only needs a new adapter.
 *
 * Variable model in the DOCX (shared with KLTN-BE service/form/sdt):
 *   kltn:<key>               scalar variable (text, date, select, signature, image…)
 *   kltn:<key>:<option>      one checkbox of a checkbox/radio group
 *   kltn:table:<tableKey>    prototype row of a data table
 *   kltn:<tableKey>.<column> cell variable inside the prototype row
 *   kltn:repeat:<key>       paragraph group; its nested controls keep their own tags
 */
import type { V3WrapType } from "@/services/formTemplate.types";
import type { DateMatch } from "./datePatterns";

export const TAG_PREFIX = "kltn:";
export const TABLE_TAG_PREFIX = "kltn:table:";

export type PlacedKind = "scalar" | "option" | "table" | "column" | "repeat";

export interface PlacedVariable {
  id: string;
  tag: string;
  kind: PlacedKind;
  /** scalar/option key, or column key for "column" */
  key: string;
  option?: string;
  tableKey?: string;
  alias?: string;
  controlType: string;
  text?: string;
  /** the control lives in a floating text box (dragged freely on the page) */
  floating?: boolean;
  /** The enclosing repeat group, as reported by the document structure. */
  groupKey?: string;
}

/** Where a variable is drawn, in points relative to its page (x) and paragraph (y). */
export interface VariableGeometry {
  widthPt: number;
  heightPt: number;
  offsetXPt: number;
  offsetYPt: number;
}

export interface EditorSelection {
  text: string;
  empty: boolean;
  /** Engine-specific snapshot of the selection: a queued sweep inserts where the user swept, not at the live caret. */
  target?: unknown;
}

export interface PlacedImage {
  imageId: string;
  name?: string;
  placement: "inline" | "floating";
  wrap?: V3WrapType;
  widthPx?: number;
  heightPx?: number;
}

export type InsertMode = "after" | "replace" | "caret";

/** A paragraph of the body with its plain text (offsets are the editor's text offsets). */
export interface ParagraphText {
  blockId: string;
  text: string;
  /** engine-specific story of the paragraph */
  story?: unknown;
}

export interface DocxEditorAdapter {
  exportDocx(): Promise<Blob>;
  insertTabSpaces(): Promise<void>;
  /**
   * Swaps the document inside the running editor (after a backend transform). Much faster than mounting a new
   * editor (workers and layout stay alive). Resolves false when the editor cannot do it; the caller remounts.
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
  /** Checkbox control placed right before the swept option label (radio/checkbox groups). */
  insertOption(input: {
    key: string;
    label: string;
    optionKey: string;
    optionLabel: string;
    selection?: unknown;
  }): Promise<void>;
  /** The paragraph a selection lies in, and the selection's offsets in it (null across paragraphs). */
  paragraphOf(selection?: unknown): Promise<(ParagraphText & { from: number; to: number }) | null>;
  /** Paragraphs that may hold a date / school-year blank ("ngày", "tháng", "năm", "20…"). */
  dateParagraphs(): Promise<ParagraphText[]>;
  /**
   * Date blanks → one date control per part with the same tag (w:dateFormat dd / MM / yyyy);
   * school year → one text control over the whole blank. Placed from the end so offsets stay valid.
   */
  insertDateVariable(input: { key: string; label: string; paragraph: ParagraphText; match: DateMatch }): Promise<void>;
  /** Copy of a placed variable (same tag) right after it, to be dragged where the value repeats. */
  duplicateVariable(id: string): Promise<void>;
  /** Signature / image frame: rich-text control holding a placeholder picture. */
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
  /** Delete every occurrence of one field as a single undoable document change. */
  deleteVariables(ids: string[]): Promise<void>;
  undo(): Promise<void>;
  redo(): Promise<void>;
  renameVariable(id: string, tag: string, alias: string): Promise<void>;
  /** Moves the variable to the current caret (same line or another line). */
  moveVariableToCaret(id: string): Promise<void>;
  /** Selects the variable's document content so toolbar formatting edits the saved runs. */
  selectVariable(id: string): Promise<void>;
  revealVariable(id: string): void;
  /** On-page geometry of a variable, used to open its floating text box where the text was. */
  measureVariable(id: string): VariableGeometry | null;
  listImages(): Promise<PlacedImage[]>;
  setImageWrap(imageId: string, wrap: V3WrapType): Promise<void>;
  /** The picture's wp:docPr name links the frame to its variable key. */
  setImageName(imageId: string, name: string): Promise<void>;
  setImageSize(imageId: string, widthPx: number, heightPx: number): Promise<void>;
  moveImageToCaret(imageId: string): Promise<void>;
  /** Puts the caret at a paragraph text offset (point found by hit-testing the painted page, see hitTest.ts). */
  setCaret(point: {
    blockId: string;
    offset: number;
    story?: { kind: "story"; storyType: string; textboxId?: string };
  }): Promise<void>;
  /** Offset of a floating picture from its anchor (column / paragraph), in CSS px at zoom 1. */
  imageOffset(imageId: string): Promise<{ horizontal: number; top: number }>;
  /** Moves a floating picture: offset only (an alignment plus an offset is a file Word cannot open). */
  setImageOffset(imageId: string, horizontal: number, top: number): Promise<void>;
  /** Inline picture → floating at its anchor paragraph (offset 0), so it can be dragged anywhere. */
  floatImage(imageId: string): Promise<void>;
}

/** Parses a kltn tag. Returns null for foreign content controls (they are left untouched). */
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
