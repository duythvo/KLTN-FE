export { loadDocx, paragraphText, replaceRange } from "./xml";
export { slug, uniqueName, parseMarkers } from "./markers";
export { inferType } from "./infer";
export { scanDocx, scanLoadedDocx } from "./scan";
export { compileDocx } from "./compile";
export { scanTableAt } from "./tableScan";
export type { FieldSchema, MarkerFieldType } from "../../services/formTemplate.types";
export type { DocxInput, LoadedDocx, FieldCandidate, SourceBinding, ScanResult, ScanWarning, TextSegment } from "./types";
