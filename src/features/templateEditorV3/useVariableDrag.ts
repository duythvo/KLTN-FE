import { useEffect, useRef, type RefObject } from "react";

/**
 * Drag & drop of variables directly on the pages painted by SuperDoc:
 *  - inline variable badge  → dropped between words / into another line or table cell (Alt on release: free floating box)
 *  - picture frame (chữ ký / ảnh) → moved freely (SuperDoc does not drag pictures held by a content control)
 * A press without movement is a click: it selects the variable in the right-hand column.
 * The pointer is captured before SuperDoc sees it, so dragging a badge never starts a text selection.
 *
 * While dragging: a magnifier (loupe) above the pointer shows the page under it, enlarged, with the drop caret, since
 * the pointer and the dragged badge hide the exact spot; near the top/bottom edge the document scrolls by itself.
 */
export type DragSource =
  | { kind: "inline"; id: string; key: string; element: HTMLElement }
  | { kind: "picture"; key: string; element: HTMLElement };

export interface DropEvent {
  source: DragSource;
  /** release point (viewport px) */
  x: number;
  y: number;
  /** movement of the dragged element on the document since the press (viewport px, includes auto-scroll) */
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
const LOUPE = { width: 190, height: 96, zoom: 2, gap: 28 };
const EDGE = 48; // px from the top/bottom of the scroll area where auto-scroll starts

/** The element that scrolls the document (the editor host, or SuperDoc's own scroller in contained mode). */
function scrollerOf(el: HTMLElement, host: HTMLElement): HTMLElement {
  for (let e: HTMLElement | null = el.parentElement; e && host.contains(e); e = e.parentElement) {
    const o = getComputedStyle(e).overflowY;
    if ((o === "auto" || o === "scroll") && e.scrollHeight > e.clientHeight) return e;
  }
  return host;
}

/** Magnified view of the page under the pointer (a clone of the page, re-made when the pointer changes page). */
function createLoupe() {
  const box = document.createElement("div");
  box.setAttribute("data-variable-drag-loupe", "");
  Object.assign(box.style, {
    position: "fixed",
    width: `${LOUPE.width}px`,
    height: `${LOUPE.height}px`,
    overflow: "hidden",
    pointerEvents: "none",
    zIndex: "10000",
    borderRadius: "14px",
    border: "2px solid #21409A",
    background: "#fff",
    display: "none",
    boxShadow: "0 8px 24px rgba(15,23,42,.28)",
  });
  const stage = document.createElement("div");
  Object.assign(stage.style, { position: "absolute", left: "0", top: "0", transformOrigin: "0 0" });
  const mark = document.createElement("div"); // drop caret (inline) or pointer cross (picture), drawn above the clone
  Object.assign(mark.style, { position: "absolute", pointerEvents: "none", background: "#f59e0b", display: "none" });
  box.append(stage, mark);
  document.body.appendChild(box);
  let page: HTMLElement | null = null;

  return {
    update(x: number, y: number, caret: DOMRect | null) {
      const target =
        document
          .elementsFromPoint(x, y)
          .map((e) => e.closest<HTMLElement>(".superdoc-page"))
          .find(Boolean) ?? null;
      if (!target) {
        box.style.display = "none";
        return;
      }
      if (target !== page) {
        page = target;
        const clone = target.cloneNode(true) as HTMLElement;
        clone.querySelectorAll("[data-variable-drag-ghost]").forEach((n) => n.remove());
        Object.assign(clone.style, {
          position: "static",
          margin: "0",
          width: `${target.offsetWidth}px`,
          height: `${target.offsetHeight}px`,
          transform: "none",
        });
        stage.replaceChildren(clone);
      }
      const r = target.getBoundingClientRect();
      const scale = r.width / (target.offsetWidth || r.width) || 1;
      // the clone is unscaled (page px); viewport px / scale = page px; page px × zoom = loupe px
      const k = LOUPE.zoom / scale;
      const px = (x - r.left) / scale,
        py = (y - r.top) / scale;
      stage.style.transform = `translate(${LOUPE.width / 2 - px * LOUPE.zoom}px, ${LOUPE.height / 2 - py * LOUPE.zoom}px) scale(${LOUPE.zoom})`;
      if (caret) {
        Object.assign(mark.style, {
          display: "block",
          width: "2px",
          height: `${caret.height * k}px`,
          left: `${LOUPE.width / 2 + (caret.left - x) * k}px`,
          top: `${LOUPE.height / 2 + (caret.top - y) * k}px`,
        });
      } else {
        Object.assign(mark.style, {
          display: "block",
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          left: `${LOUPE.width / 2 - 4}px`,
          top: `${LOUPE.height / 2 - 4}px`,
        });
      }
      // above the pointer; below it when there is no room at the top of the window
      const above = y - LOUPE.gap - LOUPE.height;
      Object.assign(box.style, {
        display: "block",
        left: `${Math.min(window.innerWidth - LOUPE.width - 4, Math.max(4, x - LOUPE.width / 2))}px`,
        top: `${above >= 4 ? above : y + LOUPE.gap}px`,
      });
    },
    remove() {
      box.remove();
    },
  };
}

export function useVariableDrag(container: RefObject<HTMLElement | null>, options: Options) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });
  /** true while a press that started on a variable is being handled (the document mouse-up must ignore it) */
  const gesture = useRef(false);

  useEffect(() => {
    const host = container.current;
    if (!host) return;
    const swallow = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const source = latest.current.sourceOf(e.target as HTMLElement);
      if (!source) return;
      swallow(e);
      // while the editor applies a change a press on a variable is ignored (never handed to SuperDoc mid-update)
      if (!latest.current.enabled) return;
      gesture.current = true;
      const box = source.element.getBoundingClientRect();
      const scroller = scrollerOf(source.element, host);
      const start = {
        x: e.clientX,
        y: e.clientY,
        grabX: e.clientX - box.left,
        grabY: e.clientY - box.top,
        scrollTop: scroller.scrollTop,
        scrollLeft: scroller.scrollLeft,
      };
      const pointer = { x: e.clientX, y: e.clientY, alt: e.altKey };
      let ghost: HTMLElement | null = null;
      let caret: HTMLElement | null = null;
      let loupe: ReturnType<typeof createLoupe> | null = null;
      let scrollTimer: number | undefined;

      const begin = () => {
        ghost = source.element.cloneNode(true) as HTMLElement;
        Object.assign(ghost.style, {
          position: "fixed",
          left: `${box.left}px`,
          top: `${box.top}px`,
          width: `${box.width}px`,
          height: `${box.height}px`,
          margin: "0",
          pointerEvents: "none",
          opacity: "0.85",
          zIndex: "9999",
          boxShadow: "0 6px 18px rgba(33,64,154,.35)",
          outline: "2px dashed #21409A",
          background: source.kind === "inline" ? "#e0ecff" : "transparent",
          transition: "none",
        });
        ghost.setAttribute("data-variable-drag-ghost", "");
        document.body.appendChild(ghost);
        source.element.style.opacity = "0.35";
        if (source.kind === "inline") {
          caret = document.createElement("div");
          Object.assign(caret.style, {
            position: "fixed",
            width: "2px",
            background: "#f59e0b",
            pointerEvents: "none",
            zIndex: "9998",
            display: "none",
          });
          document.body.appendChild(caret);
        }
        loupe = createLoupe();
        document.body.style.cursor = "grabbing";
        scrollTimer = window.setInterval(autoScroll, 16);
      };

      /** Drop caret for an inline badge (null when the point is not in text or Alt makes it a floating box). */
      const caretRect = (x: number, y: number, alt: boolean): DOMRect | null => {
        if (source.kind !== "inline" || alt) return null;
        const doc = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null };
        const range = doc.caretRangeFromPoint?.(x, y);
        const rect = range?.getClientRects()[0] ?? range?.getBoundingClientRect();
        return rect && rect.height && host.contains(range!.startContainer) ? rect : null;
      };

      const paint = () => {
        const { x, y, alt } = pointer;
        ghost!.style.left = `${x - start.grabX}px`;
        ghost!.style.top = `${y - start.grabY}px`;
        ghost!.style.outlineStyle = alt ? "solid" : "dashed";
        const rect = caretRect(x, y, alt); // the ghost has pointer-events: none, hit-testing sees the page
        if (caret) {
          if (rect)
            Object.assign(caret.style, {
              display: "block",
              left: `${rect.left - 1}px`,
              top: `${rect.top}px`,
              height: `${rect.height}px`,
            });
          else caret.style.display = "none";
        }
        loupe?.update(x, y, rect);
      };

      const autoScroll = () => {
        const area = scroller.getBoundingClientRect();
        const step =
          pointer.y < area.top + EDGE
            ? -Math.ceil((area.top + EDGE - pointer.y) / 4)
            : pointer.y > area.bottom - EDGE
              ? Math.ceil((pointer.y - area.bottom + EDGE) / 4)
              : 0;
        if (!step) return;
        const before = scroller.scrollTop;
        scroller.scrollTop += Math.max(-24, Math.min(24, step));
        if (scroller.scrollTop !== before) paint();
      };

      const onMove = (m: PointerEvent) => {
        pointer.x = m.clientX;
        pointer.y = m.clientY;
        pointer.alt = m.altKey;
        if (!ghost && Math.hypot(m.clientX - start.x, m.clientY - start.y) < THRESHOLD) return;
        if (!ghost) begin();
        paint();
      };

      const finish = (u: PointerEvent) => {
        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerup", finish, true);
        window.removeEventListener("pointercancel", finish, true);
        window.clearInterval(scrollTimer);
        const dragged = !!ghost;
        ghost?.remove();
        caret?.remove();
        loupe?.remove();
        source.element.style.opacity = "";
        document.body.style.cursor = "";
        // let the document mouse-up handler (fired right after) see that this press is ours
        window.setTimeout(() => {
          gesture.current = false;
        }, 80);
        if (u.type === "pointercancel") return;
        if (!dragged) latest.current.onClick(source);
        else
          latest.current.onDrop({
            source,
            x: u.clientX,
            y: u.clientY,
            dx: u.clientX - start.x + (scroller.scrollLeft - start.scrollLeft),
            dy: u.clientY - start.y + (scroller.scrollTop - start.scrollTop),
            grabX: start.grabX,
            grabY: start.grabY,
            alt: u.altKey,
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
