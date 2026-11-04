import type { FloatingTextFieldConfig } from "@/services/templateField.types";

export function readFloatingTextFieldConfig(value?: string): FloatingTextFieldConfig | null {
  if (!value) return null;
  try {
    const config: unknown = JSON.parse(value);
    if (!config || typeof config !== "object" || Array.isArray(config)) return null;
    const candidate = config as Record<string, unknown>;
    if (candidate.floating !== true || candidate.wrapMode !== "front"
        || typeof candidate.left !== "number" || !Number.isFinite(candidate.left)
        || typeof candidate.top !== "number" || !Number.isFinite(candidate.top)) return null;
    return { floating: true, wrapMode: "front", left: Math.max(0, candidate.left), top: Math.max(0, candidate.top) };
  } catch { return null; }
}

export function isStandaloneTextVariable(badge: HTMLElement): boolean {
  if (!badge.hasAttribute("data-field-id") || badge.closest("td, th, table")
      || badge.classList.contains("template-variable-badge-image")
      || badge.getAttribute("data-data-type") === "TABLE") return false;
  const paragraph = badge.closest("p, .docx-para");
  if (!paragraph) return true;
  const content = paragraph.cloneNode(true) as HTMLElement;
  content.querySelectorAll(".template-variable-badge, [data-ui-only]").forEach(node => node.remove());
  return !content.textContent?.replace(/\u00a0/g, " ").trim() && !content.querySelector("img, table");
}

export function applyFloatingTextPosition(badge: HTMLElement, root: HTMLElement, left: number, top: number): void {
  if (badge.parentElement !== root) root.appendChild(badge);
  badge.classList.add("template-variable-badge-floating");
  badge.setAttribute("data-floating-variable", "true");
  badge.setAttribute("data-wrap-mode", "front");
  badge.setAttribute("draggable", "false");
  badge.style.setProperty("position", "absolute", "important");
  badge.style.zIndex = "25";
  badge.style.left = `${left}px`;
  badge.style.top = `${top}px`;
  badge.setAttribute("data-left", String(left));
  badge.setAttribute("data-top", String(top));
}
