/**
 * Đưa phần tử vào giữa khung cuộn gần nhất của nó (vùng văn bản của trình soạn) mà KHÔNG cuộn các khung bên ngoài.
 *
 * `element.scrollIntoView()` cuộn mọi tổ tiên cuộn được, kể cả <main> của trang: trang bị kéo xuống mỗi khi trình soạn
 * tự hiện một biến (mở mẫu, đổi biến thành khung chữ ký…), người dùng cuộn lên lại bị kéo xuống. Chỉ khi phần tử vẫn
 * nằm ngoài cửa sổ sau khi cuộn khung trong thì mới cuộn trang, ít nhất có thể ("nearest"); hàm trả về đưa trang về
 * chỗ cũ khi việc cần thấy phần tử (vd. dò vị trí chữ bằng tọa độ) đã xong.
 */
export function scrollWithin(el: Element | null | undefined, smooth = false): () => void {
  if (!el) return () => {};
  const scroller = scrollerOf(el);
  if (scroller) {
    const s = scroller.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const top = scroller.scrollTop + (r.top - s.top) - (scroller.clientHeight - r.height) / 2;
    const left =
      r.left < s.left || r.right > s.right
        ? scroller.scrollLeft + (r.left - s.left) - (scroller.clientWidth - r.width) / 2
        : scroller.scrollLeft;
    scroller.scrollTo({ top: Math.max(0, top), left: Math.max(0, left), behavior: smooth ? "smooth" : "auto" });
    if (smooth) return () => {}; // cuộn mượt chưa tới nơi: không đo được ngay, khung trong đủ cao để thấy phần tử
  }
  const r = el.getBoundingClientRect();
  if (r.bottom > 0 && r.top < window.innerHeight) return () => {};
  // phần tử vẫn ngoài cửa sổ (cửa sổ thấp): cuộn trang ít nhất có thể; trả về hàm đưa các khung ngoài về chỗ cũ
  const outer: [Element, number, number][] = [];
  for (let p = scroller?.parentElement ?? el.parentElement; p; p = p.parentElement)
    outer.push([p, p.scrollTop, p.scrollLeft]);
  el.scrollIntoView({ block: "nearest" });
  return () => {
    for (const [p, top, left] of outer) if (p.scrollTop !== top || p.scrollLeft !== left) p.scrollTo({ top, left });
  };
}

/**
 * Khung cuộn gần nhất (overflow auto/scroll), kể cả khi nội dung đang vừa khung: tài liệu ngắn vừa vùng văn bản thì
 * vùng đó không cuộn được, nhưng KHÔNG được vì thế mà lấy khung ngoài (<main> của trang) để cuộn.
 */
function scrollerOf(el: Element): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if (overflowY === "auto" || overflowY === "scroll") return p;
  }
  return null;
}
