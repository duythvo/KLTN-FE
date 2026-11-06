import type JSZip from "jszip";
import type { FieldSchema, SignatureSlotSpacing } from "../../services/formTemplate.types";

export type DocxInput = Blob | ArrayBuffer | Uint8Array;
export interface LoadedDocx {
  zip: JSZip;
  docs: Map<string, XMLDocument>;
  /** Bindings may only be applied to this exact source revision. */
  sourceHash: string;
}

export interface TextSegment {
  element: Element;
  kind: "text" | "tab" | "break";
  start: number;
  end: number;
  text: string;
}
export interface ParagraphText { text: string; segments: TextSegment[] }

export interface SourceBinding {
  part: string;
  /** Element-child path from the XML document root; never a preview DOM address. */
  paragraphPath: number[];
  from: number;
  to: number;
  expectedText: string;
  /** An inferred signature gets its own paragraph; never append an image to its caption. */
  placement?: "afterParagraph";
  slot?: SignatureSlotSpacing;
  /** Only set after a user explicitly selects an existing image for replacement. */
  removeDrawingPath?: number[];
  markerKind?: "value" | "signature" | "check" | "date" | "tableStart" | "tableEnd";
  option?: string;
  datePart?: "day" | "month" | "year";
  column?: string;
}

export type Detector = "marker" | "contentControl" | "legacyForm" | "date" | "leader"
  | "checkbox" | "labelCell" | "table" | "signature" | "selection";

export interface FieldCandidate {
  id: string;
  field: FieldSchema;
  context: string;
  detector: Detector;
  bindings: SourceBinding[];
  sourceHash: string;
  requiresConfirmation: boolean;
}

export interface ScanWarning { code: string; message: string; part?: string }
export interface ScanResult { source: LoadedDocx; candidates: FieldCandidate[]; warnings: ScanWarning[] }

export interface Marker {
  raw: string;
  name: string;
  kind: NonNullable<SourceBinding["markerKind"]>;
  column?: string;
  option?: string;
  datePart?: SourceBinding["datePart"];
  from: number;
  to: number;
}
