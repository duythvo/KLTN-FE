import { useMemo } from "react";

const ids = new WeakMap<Blob, number>();
let nextId = 0;
const idOf = (b: Blob) => {
  if (!ids.has(b)) ids.set(b, ++nextId);
  return ids.get(b)!;
};
import { SuperDocEditor } from "@superdoc-dev/react";
import "@superdoc-dev/react/style.css";
import { SUPERDOC_UI_VI } from "./superdocVi";

/**
 * Read-only Word rendering with the same engine as the v3 editor, so a filled document looks exactly like
 * what Word will show (no HTML conversion). Re-mounts whenever a new file is given.
 */
export default function DocxViewer({ file, className }: { file: Blob; className?: string }) {
  const document = useMemo(
    () =>
      file instanceof File
        ? file
        : new File([file], "preview.docx", {
            type: file.type || "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          }),
    [file],
  );
  return (
    <div
      className={`kltn-docx-viewer overflow-auto rounded-xl border border-slate-200 bg-slate-100 ${className ?? ""}`}
      data-docx-viewer
    >
      <SuperDocEditor
        key={idOf(file)}
        document={document}
        documentMode="viewing"
        hideToolbar
        ui={SUPERDOC_UI_VI}
        onException={(e) => console.warn("SuperDoc viewer", e)}
      />
    </div>
  );
}
