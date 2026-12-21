import type {
  ContextMenuOpenContext,
  ContextMenuResolvedSection,
  ToolbarItemId,
  ToolbarStringId,
  UIConfig,
} from "superdoc";

/**
 * Giao diện tiếng Việt cho SuperDoc (thanh công cụ, các dropdown, menu chuột phải).
 *
 * 1. Hook chính thức: `ui.toolbar.strings` (tooltip/nhãn) và `ui.contextMenu.menuProvider` (nhãn menu).
 * 2. Những gì SuperDoc vẫn vẽ bằng tiếng Anh (aria-label, lựa chọn dropdown, tên màu, popover link…)
 *    được `translateSuperdocUi` dịch: chỉ cụm từ có đúng trong từ điển, không bao giờ trong trang,
 *    nên chữ của văn bản không bị đụng tới.
 */

/** Mọi id chuỗi của thanh công cụ (thiếu khóa là lỗi biên dịch). */
export const TOOLBAR_STRINGS_VI: Record<ToolbarStringId, string> = {
  bold: "In đậm",
  "font-family": "Phông chữ",
  ai: "Tạo văn bản bằng AI",
  "font-size": "Cỡ chữ",
  italic: "In nghiêng",
  underline: "Gạch chân",
  "highlight-color": "Màu tô sáng",
  strikethrough: "Gạch ngang",
  "text-color": "Màu chữ",
  search: "Tìm kiếm",
  link: "Liên kết",
  image: "Chèn ảnh",
  "table-of-contents": "Mục lục",
  watermark: "Hình mờ",
  "page-number": "Số trang",
  table: "Chèn bảng",
  "table-actions": "Thao tác với bảng",
  "insert-row-before": "Thêm hàng phía trên",
  "insert-row-after": "Thêm hàng phía dưới",
  "insert-column-before": "Thêm cột bên trái",
  "insert-column-after": "Thêm cột bên phải",
  "delete-row": "Xoá hàng",
  "delete-column": "Xoá cột",
  "delete-table": "Xoá bảng",
  "remove-borders": "Bỏ viền",
  "merge-cells": "Gộp ô",
  "split-cell": "Tách ô",
  "fix-tables": "Sửa lỗi bảng",
  "text-align": "Căn lề",
  "bullet-list": "Danh sách dấu đầu dòng",
  "numbered-list": "Danh sách số",
  "indent-decrease": "Giảm thụt lề",
  "indent-increase": "Tăng thụt lề",
  zoom: "Thu phóng",
  "measurement-unit": "Đơn vị đo",
  undo: "Hoàn tác",
  redo: "Làm lại",
  "track-changes-accept-selection": "Chấp nhận thay đổi trong vùng chọn",
  "track-changes-reject-selection": "Từ chối thay đổi trong vùng chọn",
  "clear-formatting": "Xoá định dạng",
  "copy-format": "Sao chép định dạng",
  "line-height": "Giãn dòng",
  "linked-style-label": "Kiểu đoạn văn",
  ruler: "Hiện/ẩn thước",
  "formatting-marks": "Hiện/ẩn ký hiệu định dạng",
  "linked-style": "Kiểu đoạn văn",
  "document-mode-editing": "Chỉnh sửa",
  "document-mode-suggesting": "Đề xuất",
  "document-mode-viewing": "Chỉ xem",
  "document-mode-editing-description": "Sửa trực tiếp văn bản",
  "document-mode-suggesting-description": "Mọi chỉnh sửa thành đề xuất",
  "document-mode-viewing-description": "Chỉ xem văn bản",
};

/** Các nút trình soạn biểu mẫu không cần (theo dõi thay đổi, AI, chế độ, RTL…): ít nút hơn, không còn chữ tiếng Anh. */
const EXCLUDED_ITEMS: ToolbarItemId[] = [
  "track-changes-accept-selection",
  "track-changes-reject-selection",
  "document-mode",
  "ai",
  "watermark",
  "table-of-contents",
];

/** Cụm từ tiếng Anh chính xác → tiếng Việt (nhãn, aria-label, tooltip, lựa chọn dropdown, menu chuột phải, popover link). */
const PHRASES: Record<string, string> = {
  // thanh công cụ
  Toolbar: "Thanh công cụ",
  "Toolbar separator": "Dấu ngăn cách",
  "Overflow items": "Công cụ khác",
  Undo: "Hoàn tác",
  Redo: "Làm lại",
  Zoom: "Thu phóng",
  "Font family": "Phông chữ",
  "Font family options": "Chọn phông chữ",
  "Font size": "Cỡ chữ",
  "Font size options": "Chọn cỡ chữ",
  Bold: "In đậm",
  Italic: "In nghiêng",
  Underline: "Gạch chân",
  Strikethrough: "Gạch ngang",
  Color: "Màu chữ",
  "Text color": "Màu chữ",
  Highlight: "Tô sáng",
  "Highlight color": "Màu tô sáng",
  "Link dropdown": "Liên kết",
  Link: "Liên kết",
  Image: "Chèn ảnh",
  Table: "Chèn bảng",
  "Insert table": "Chèn bảng",
  "Table actions": "Thao tác với bảng",
  "Table options": "Thao tác với bảng",
  "Text align": "Căn lề",
  Alignment: "Căn lề",
  "Align left": "Căn trái",
  "Align center": "Căn giữa",
  "Align right": "Căn phải",
  Justify: "Căn đều hai bên",
  "Bullet list": "Danh sách dấu đầu dòng",
  "Bullet list options": "Kiểu dấu đầu dòng",
  "Numbered list": "Danh sách số",
  "Numbered list options": "Kiểu đánh số",
  "Opaque circle": "Chấm tròn đặc",
  "Outline circle": "Chấm tròn rỗng",
  "Opaque square": "Ô vuông đặc",
  "Left indent": "Giảm thụt lề",
  "Right indent": "Tăng thụt lề",
  "Line height": "Giãn dòng",
  "Linked styles": "Kiểu đoạn văn",
  "Linked style": "Kiểu đoạn văn",
  "Format text": "Kiểu đoạn văn",
  "Update to match selection": "Cập nhật theo vùng chọn",
  Ruler: "Thước",
  "Show or hide ruler": "Hiện/ẩn thước",
  "Copy formatting": "Sao chép định dạng",
  "Format painter": "Sao chép định dạng",
  "Clear formatting": "Xoá định dạng",
  Search: "Tìm kiếm",
  "Measurement unit": "Đơn vị đo",
  Inches: "Inch",
  Centimeters: "Xentimét",
  "Document mode": "Chế độ tài liệu",
  Editing: "Chỉnh sửa",
  "Clear color selection": "Bỏ chọn màu",
  None: "Không màu",
  "Add link": "Thêm liên kết",
  Text: "Chữ hiển thị",
  "Type or paste a link": "Nhập hoặc dán đường liên kết",
  Apply: "Áp dụng",
  Remove: "Gỡ",
  "Remove link": "Gỡ liên kết",
  Edit: "Sửa",
  "Insert row above": "Thêm hàng phía trên",
  "Insert row below": "Thêm hàng phía dưới",
  "Insert column left": "Thêm cột bên trái",
  "Insert column right": "Thêm cột bên phải",
  "Delete row": "Xoá hàng",
  "Delete column": "Xoá cột",
  "Delete table": "Xoá bảng",
  "Remove borders": "Bỏ viền",
  "Merge cells": "Gộp ô",
  "Split cell": "Tách ô",
  "Fix tables": "Sửa lỗi bảng",
  "Insert page break": "Chèn ngắt trang",
  "Page number": "Số trang",
  "Page number options": "Tuỳ chọn số trang",
  "Top of page": "Đầu trang",
  "Bottom of page": "Cuối trang",
  // menu chuột phải
  Cut: "Cắt",
  Copy: "Sao chép",
  Paste: "Dán",
  "Keep Source Formatting": "Dán giữ định dạng gốc",
  "Match Destination Formatting": "Dán theo định dạng nơi dán",
  "Keep Text Only": "Dán chỉ lấy chữ",
  "Create bookmark": "Tạo dấu trang",
  "Insert cross-reference": "Chèn tham chiếu chéo",
  "Insert link": "Chèn liên kết",
  "Insert footnote": "Chèn chú thích cuối trang",
  "Insert text": "Chèn chữ",
  "Edit table": "Sửa bảng",
  "Table Properties…": "Thuộc tính bảng…",
  "Table Properties...": "Thuộc tính bảng…",
  "Cell background": "Màu nền ô",
  "Select all": "Chọn tất cả",
  Delete: "Xoá",
  // Tên style đoạn văn có sẵn của Word (như Word hiển thị bằng tiếng Việt)
  Normal: "Bình thường",
  "No Spacing": "Không giãn cách",
  Title: "Tiêu đề văn bản",
  Subtitle: "Tiêu đề phụ",
  "List Paragraph": "Đoạn danh sách",
  "TOC Heading": "Tiêu đề mục lục",
  caption: "Chú thích",
  Caption: "Chú thích",
  // tìm kiếm
  Find: "Tìm",
  "Find…": "Tìm…",
  Replace: "Thay thế",
  "Replace all": "Thay thế tất cả",
  "No results": "Không tìm thấy",
};

/** Colour names of the colour pickers ("dark red" → "đỏ đậm"). */
const COLOR_BASE: Record<string, string> = {
  black: "đen",
  white: "trắng",
  gray: "xám",
  red: "đỏ",
  pink: "hồng",
  purple: "tím",
  orchid: "tím lan",
  lavender: "tím oải hương",
  maroon: "nâu đỏ",
  "red-orange": "đỏ cam",
  orange: "cam",
  peach: "hồng đào",
  olive: "ô liu",
  yellow: "vàng",
  "mustard yellow": "vàng mù tạt",
  green: "xanh lá",
  "forest green": "xanh rừng",
  mint: "xanh bạc hà",
  teal: "xanh mòng két",
  blue: "xanh dương",
  "navy blue": "xanh hải quân",
  "sky blue": "xanh da trời",
  "cornflower blue": "xanh hoa ngô",
  cyan: "xanh lơ",
  indigo: "chàm",
  violet: "tím violet",
  lilac: "tím hoa cà",
  "coral red": "đỏ san hô",
  "burnt orange": "cam cháy",
  "lavender pink": "hồng oải hương",
};
const COLOR_MOD: Record<string, string> = {
  dark: "đậm",
  "very light": "rất nhạt",
  light: "nhạt",
  medium: "vừa",
  transparent: "trong",
  "very pale": "rất nhạt",
  pale: "nhạt",
  bright: "tươi",
  neon: "neon",
  deep: "sẫm",
};

function colorVi(name: string): string | null {
  const n = name.toLowerCase();
  if (COLOR_BASE[n]) return COLOR_BASE[n];
  for (const mod of Object.keys(COLOR_MOD).sort((a, b) => b.length - a.length)) {
    if (n.startsWith(mod + " ") && COLOR_BASE[n.slice(mod.length + 1)])
      return `${COLOR_BASE[n.slice(mod.length + 1)]} ${COLOR_MOD[mod]}`;
  }
  return null;
}

/** Bản tiếng Việt của một chuỗi giao diện, hoặc null nếu không phải cụm từ SuperDoc đã biết (giữ nguyên). */
export function translatePhrase(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (PHRASES[s]) return PHRASES[s];
  // "Zoom - 100%", "Font size - 12", "Linked style - Normal"
  const dash = /^(.+?) - (.+)$/.exec(s);
  if (dash && PHRASES[dash[1]]) {
    const rest = dash[2] === "undefined" ? "" : (PHRASES[dash[2]] ?? colorVi(dash[2]) ?? dash[2]);
    return rest ? `${PHRASES[dash[1]]} - ${rest}` : PHRASES[dash[1]];
  }
  const update = /^Update to match selection: (.+)$/.exec(s);
  if (update) return `Cập nhật theo vùng chọn: ${update[1]}`;
  const heading = /^heading (\d)$/i.exec(s);
  if (heading) return `Đề mục ${heading[1]}`;
  // chữ trạng thái ẩn của nút thanh công cụ: "Undo unset", "Bold selected"
  const state = /^(.+) (unset|selected)$/.exec(s);
  if (state && PHRASES[state[1]]) return PHRASES[state[1]];
  return colorVi(s);
}

const ATTRIBUTES = ["title", "aria-label", "placeholder", "data-tooltip"] as const;
/** Không bao giờ dịch bên trong chính văn bản. */
const DOCUMENT = ".superdoc-page, [contenteditable='true'], .ProseMirror";

function translateTree(root: Element) {
  if (root.closest(DOCUMENT)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.nodeType === 1 && (n as Element).matches(DOCUMENT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n: Node | null = root; n; n = walker.nextNode()) {
    if (n.nodeType === 3) {
      const vi = translatePhrase(n.nodeValue ?? "");
      if (vi && vi !== n.nodeValue?.trim()) n.nodeValue = (n.nodeValue ?? "").replace((n.nodeValue ?? "").trim(), vi);
    } else {
      const el = n as Element;
      for (const a of ATTRIBUTES) {
        const v = el.getAttribute(a);
        const vi = v ? translatePhrase(v) : null;
        if (vi && vi !== v) el.setAttribute(a, vi);
      }
    }
  }
}

/** Các gốc SuperDoc vẽ giao diện vào: host thanh công cụ và các dropdown/menu/popover nó portal ra <body>. */
const UI_ROOTS =
  ".superdoc-toolbar-container, .sd-toolbar-dropdown-menu, .sd-font-combobox__listbox, .v2-context-menu, [class*='sd-link'], [class*='link-popover'], [class*='search-surface'], [class*='sd-tooltip']";

/**
 * Giữ giao diện SuperDoc bằng tiếng Việt: dịch ngay và mỗi khi SuperDoc vẽ lại một control hoặc mở menu.
 * Thay đổi bên trong trang (đang gõ) được bỏ qua với chi phí thấp. Trả về hàm hủy.
 */
export function translateSuperdocUi(scope: HTMLElement): () => void {
  let frame = 0;
  const pending = new Set<Element>();
  const flush = () => {
    frame = 0;
    for (const el of pending) if (el.isConnected) translateTree(el);
    pending.clear();
  };
  const queue = (el: Element | null) => {
    const root = el?.closest(UI_ROOTS);
    if (!root) return;
    pending.add(root);
    if (!frame) frame = requestAnimationFrame(flush);
  };
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      const target = r.target.nodeType === 1 ? (r.target as Element) : r.target.parentElement;
      if (!target || target.closest(".superdoc-page")) continue;
      if (r.type === "childList")
        r.addedNodes.forEach((n) =>
          queue(n.nodeType === 1 ? ((n as Element).querySelector(UI_ROOTS) ?? (n as Element)) : n.parentElement),
        );
      queue(target);
    }
  });
  const watch = (el: Node) =>
    observer.observe(el, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRIBUTES],
    });
  watch(scope);
  watch(document.body); // các dropdown được portal ra ngoài và menu chuột phải
  scope.querySelectorAll(UI_ROOTS).forEach((el) => translateTree(el));
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}

/** Menu chuột phải: nhãn tiếng Việt, bỏ các mục trình soạn biểu mẫu không cần. */
const MENU_HIDDEN = new Set(["Create bookmark", "Insert cross-reference", "Insert footnote"]);

function menuProvider(
  _context: ContextMenuOpenContext,
  sections: readonly ContextMenuResolvedSection[],
): readonly ContextMenuResolvedSection[] {
  return sections
    .map((s) => ({
      ...s,
      items: s.items
        .filter((i) => !MENU_HIDDEN.has(i.label))
        .map((i) => ({ ...i, label: translatePhrase(i.label) ?? i.label })),
    }))
    .filter((s) => s.items.length > 0);
}

/** Prop `ui` của trình soạn (hằng số của module: SuperDoc chỉ đọc một lần lúc khởi động). */
export const SUPERDOC_UI_VI: UIConfig = {
  toolbar: { strings: TOOLBAR_STRINGS_VI, excludeItems: EXCLUDED_ITEMS },
  // "/" được gõ trong ngày (05/03/2026): không được mở menu
  contextMenu: { openOnSlash: false, menuProvider },
};
