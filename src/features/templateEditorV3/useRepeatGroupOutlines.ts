import { useEffect, type RefObject } from "react";

const OUTLINE = "[data-repeat-group-outline]";
const FRAGMENT = '.superdoc-structured-content-block[data-sdt-tag^="kltn:repeat:"]';

/** SDT dạng khối được vẽ thành các mảnh đoạn riêng. Vẽ phần hợp của chúng một lần mỗi trang. */
export function useRepeatGroupOutlines(container: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const host = container.current;
    if (!host || !enabled) return;
    let frame = 0;
    const observedPages = new Set<HTMLElement>();
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const resize = new ResizeObserver(schedule);
    const paint = () => {
      frame = 0;
      const pages = new Set(host.querySelectorAll<HTMLElement>(".superdoc-page"));
      for (const page of observedPages)
        if (!pages.has(page)) {
          resize.unobserve(page);
          observedPages.delete(page);
        }
      for (const page of pages) {
        if (!observedPages.has(page)) {
          resize.observe(page);
          observedPages.add(page);
        }
        const pageBox = page.getBoundingClientRect();
        const scale = pageBox.width / (page.offsetWidth || pageBox.width) || 1;
        const groups = new Map<string, { tag: string; left: number; top: number; right: number; bottom: number }>();
        for (const fragment of page.querySelectorAll<HTMLElement>(FRAGMENT)) {
          const box = fragment.getBoundingClientRect();
          if (!box.width || !box.height) continue;
          const tag = fragment.dataset.sdtTag!;
          const id = fragment.dataset.sdtId || tag;
          const group = groups.get(id);
          if (group) {
            group.left = Math.min(group.left, box.left);
            group.top = Math.min(group.top, box.top);
            group.right = Math.max(group.right, box.right);
            group.bottom = Math.max(group.bottom, box.bottom);
          } else groups.set(id, { tag, left: box.left, top: box.top, right: box.right, bottom: box.bottom });
        }
        const previous = new Map(
          [...page.querySelectorAll<HTMLElement>(`:scope > ${OUTLINE}`)].map((el) => [
            el.dataset.repeatGroupControl!,
            el,
          ]),
        );
        for (const [id, group] of groups) {
          let outline = previous.get(id);
          if (!outline) {
            outline = document.createElement("div");
            outline.dataset.repeatGroupOutline = group.tag;
            outline.dataset.repeatGroupControl = id;
            outline.setAttribute("aria-hidden", "true");
            page.appendChild(outline);
          }
          previous.delete(id);
          const padding = 4;
          const style =
            `position:absolute;pointer-events:none;box-sizing:border-box;z-index:2;border:2px dashed #7c3c97;` +
            `left:${(group.left - pageBox.left) / scale - padding}px;top:${(group.top - pageBox.top) / scale - padding}px;` +
            `width:${(group.right - group.left) / scale + 2 * padding}px;height:${(group.bottom - group.top) / scale + 2 * padding}px;`;
          if (outline.style.cssText !== style) outline.style.cssText = style;
        }
        for (const stale of previous.values()) stale.remove();
      }
    };
    const observer = new MutationObserver((records) => {
      // Phần tử trang trí của mình không được gây thêm một vòng layout/observer.
      if (
        records.some((record) => {
          if (record.target instanceof Element && record.target.closest(OUTLINE)) return false;
          const nodes = [...record.addedNodes, ...record.removedNodes];
          return !nodes.length || nodes.some((node) => !(node instanceof Element) || !node.matches(OUTLINE));
        })
      )
        schedule();
    });
    observer.observe(host, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["style", "class", "data-sdt-tag", "data-sdt-id"],
    });
    resize.observe(host);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      host.querySelectorAll(OUTLINE).forEach((el) => el.remove());
    };
  }, [container, enabled]);
}
