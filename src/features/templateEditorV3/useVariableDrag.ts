import { useEffect, useRef, type RefObject } from "react";

/**
 * Drag & drop of variables directly on the pages painted by SuperDoc:
 *  - inline variable badge  → dropped between words / into another line or table cell (Alt on release: free floating box)
 *  - picture frame (chữ ký / ảnh) → moved freely (SuperDoc does not drag pictures held by a content control)
 * A press without movement is a click: it selects the variable in the right-hand column.
 * The pointer is captured before SuperDoc sees it, so dragging a badge never starts a text selection.
 */
export type DragSource =
  | { kind: "inline"; id: string; key: string; element: HTMLElement }
  | { kind: "picture"; key: string; element: HTMLElement };

export interface DropEvent {
  source: DragSource;
  /** release point (viewport px) */
  x: number;
  y: number;
  /** pointer movement since the press (viewport px) */
  dx: number;
  dy: number;
  /** pointer offset inside the dragged element at the press */
  grabX: number;
  grabY: number;
  alt: boolean;
}

interface Options {
  enabled: boolean;
  /** whether a painted variable can be dragged (picture fields need a frame, table cells stay in their column) */
  sourceOf: (target: HTMLElement) => DragSource | null;
  onClick: (source: DragSource) => void;
  onDrop: (event: DropEvent) => void;
}

const THRESHOLD = 4;

export function useVariableDrag(container: RefObject<HTMLElement | null>, options: Options) {
  const latest = useRef(options);
  useEffect(() => { latest.current = options; });
  /** true while a press that started on a variable is being handled (the document mouse-up must ignore it) */
  const gesture = useRef(false);

  useEffect(() => {
    const host = container.current;
    if (!host) return;
    const swallow = (e: Event) => { e.preventDefault(); e.stopPropagation(); };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const source = latest.current.sourceOf(e.target as HTMLElement);
      if (!source) return;
      swallow(e);
      // while the editor applies a change a press on a variable is ignored (never handed to SuperDoc mid-update)
      if (!latest.current.enabled) return;
      gesture.current = true;
      const box = source.element.getBoundingClientRect();
      const start = { x: e.clientX, y: e.clientY, grabX: e.clientX - box.left, grabY: e.clientY - box.top };
      let ghost: HTMLElement | null = null;
      let caret: HTMLElement | null = null;

      const begin = () => {
        ghost = source.element.cloneNode(true) as HTMLElement;
        Object.assign(ghost.style, {
          position: "fixed", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
          margin: "0", pointerEvents: "none", opacity: "0.85", zIndex: "9999", boxShadow: "0 6px 18px rgba(33,64,154,.35)",
          outline: "2px dashed #21409A", background: source.kind === "inline" ? "#e0ecff" : "transparent", transition: "none",
        });
        ghost.setAttribute("data-variable-drag-ghost", "");
        document.body.appendChild(ghost);
        source.element.style.opacity = "0.35";
        if (source.kind === "inline") {
          caret = document.createElement("div");
          Object.assign(caret.style, { position: "fixed", width: "2px", background: "#f59e0b", pointerEvents: "none", zIndex: "9998", display: "none" });
          document.body.appendChild(caret);
        }
        document.body.style.cursor = "grabbing";
      };

      const showCaret = (x: number, y: number, alt: boolean) => {
        if (!caret) return;
        const doc = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null };
        const range = alt ? null : doc.caretRangeFromPoint?.(x, y);
        const rect = range?.getClientRects()[0] ?? range?.getBoundingClientRect();
        if (!rect || !rect.height || !host.contains(range!.startContainer)) { caret.style.display = "none"; return; }
        Object.assign(caret.style, { display: "block", left: `${rect.left - 1}px`, top: `${rect.top}px`, height: `${rect.height}px` });
      };

      const onMove = (m: PointerEvent) => {
        const dx = m.clientX - start.x, dy = m.clientY - start.y;
        if (!ghost && Math.hypot(dx, dy) < THRESHOLD) return;
        if (!ghost) begin();
        ghost!.style.left = `${m.clientX - start.grabX}px`;
        ghost!.style.top = `${m.clientY - start.grabY}px`;
        ghost!.style.outlineStyle = m.altKey ? "solid" : "dashed";
        showCaret(m.clientX, m.clientY, m.altKey); // the ghost has pointer-events: none, hit-testing sees the page
      };

      const finish = (u: PointerEvent) => {
        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerup", finish, true);
        window.removeEventListener("pointercancel", finish, true);
        const dragged = !!ghost;
        ghost?.remove();
        caret?.remove();
        source.element.style.opacity = "";
        document.body.style.cursor = "";
        // let the document mouse-up handler (fired right after) see that this press is ours
        window.setTimeout(() => { gesture.current = false; }, 80);
        if (u.type === "pointercancel") return;
        if (!dragged) latest.current.onClick(source);
        else latest.current.onDrop({
          source, x: u.clientX, y: u.clientY, dx: u.clientX - start.x, dy: u.clientY - start.y,
          grabX: start.grabX, grabY: start.grabY, alt: u.altKey,
        });
      };

      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointerup", finish, true);
      window.addEventListener("pointercancel", finish, true);
    };

    // mousedown too: SuperDoc listens to both, neither may start a selection on a badge
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && latest.current.sourceOf(e.target as HTMLElement)) swallow(e);
    };
    host.addEventListener("pointerdown", onDown, true);
    host.addEventListener("mousedown", onMouseDown, true);
    return () => {
      host.removeEventListener("pointerdown", onDown, true);
      host.removeEventListener("mousedown", onMouseDown, true);
    };
  }, [container]);

  return gesture;
}
