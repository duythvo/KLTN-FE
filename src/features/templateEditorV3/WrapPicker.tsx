import { useRef, type KeyboardEvent, type ReactElement } from "react";
import type { WrapLayout } from "./panelOptions";

/**
 * "Bố cục với chữ" dạng hình (như Layout Options của Word): thanh xám là các dòng chữ, khung xanh là khung. Nhìn một
 * lần là biết chữ chạy quanh khung thế nào. Là nhóm radio: phím mũi tên để di chuyển, Enter/Space để chọn.
 */
export interface WrapChoice<T extends string> {
  value: T;
  label: string;
  hint: string;
  layout: WrapLayout;
}

const LINE = "#94a3b8";
const FRAME = "#10b981";

/** Hình 44×34 minh họa một kiểu bố cục. */
export function WrapIcon({ layout }: { layout: WrapLayout }) {
  const bar = (x: number, y: number, w: number) => (
    <rect key={`${x}-${y}`} x={x} y={y} width={w} height={2.4} rx={1.2} fill={LINE} />
  );
  const ys = [3, 8, 13, 18, 23, 28];
  let bars: ReactElement[] = [];
  let frame = <rect x={15} y={10} width={14} height={12} rx={1.5} fill={FRAME} fillOpacity={0.85} />;
  switch (layout) {
    case "inline": // the frame sits on a text line, like a big letter
      bars = [bar(3, 3, 38), bar(3, 8, 38), bar(3, 20, 10), bar(31, 20, 10), bar(3, 28, 38)];
      frame = <rect x={15} y={12} width={14} height={11} rx={1.5} fill={FRAME} fillOpacity={0.85} />;
      break;
    case "square": // text on both sides
      bars = ys.flatMap((y) => (y > 8 && y < 24 ? [bar(3, y, 9), bar(32, y, 9)] : [bar(3, y, 38)]));
      break;
    case "tight": // text hugs the frame
      bars = ys.flatMap((y) => (y > 8 && y < 24 ? [bar(3, y, 11), bar(30, y, 11)] : [bar(3, y, 38)]));
      frame = <ellipse cx={22} cy={16} rx={7} ry={6.5} fill={FRAME} fillOpacity={0.85} />;
      break;
    case "topBottom": // text above and below only
      bars = ys.filter((y) => y <= 8 || y >= 24).map((y) => bar(3, y, 38));
      break;
    case "front": // the frame covers the text
      bars = ys.map((y) => bar(3, y, 38));
      frame = <rect x={13} y={9} width={18} height={14} rx={1.5} fill={FRAME} />;
      break;
    case "behind": // the text runs over a faded frame
      return (
        <svg viewBox="0 0 44 34" width={44} height={34} aria-hidden="true">
          <rect x={13} y={9} width={18} height={14} rx={1.5} fill={FRAME} fillOpacity={0.3} />
          {ys.map((y) => bar(3, y, 38))}
        </svg>
      );
  }
  return (
    <svg viewBox="0 0 44 34" width={44} height={34} aria-hidden="true">
      {bars}
      {frame}
    </svg>
  );
}

/** Ô chọn bố cục với chữ dạng hình. */
export function WrapPicker<T extends string>({
  options,
  value,
  onChange,
  disabled,
  testId,
}: {
  options: readonly WrapChoice<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  testId?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const selected = options[current];

  const onKey = (e: KeyboardEvent) => {
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (current + step + options.length) % options.length;
    refs.current[next]?.focus();
    onChange(options[next].value);
  };

  return (
    <div>
      <div
        role="radiogroup"
        aria-label="Bố cục với chữ"
        data-wrap-picker={testId}
        data-value={value}
        className="flex flex-wrap gap-1"
        onKeyDown={onKey}
      >
        {options.map((o, i) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={o.label}
              title={`${o.label}: ${o.hint}`}
              tabIndex={on ? 0 : -1}
              disabled={disabled}
              data-wrap={o.value}
              onClick={() => {
                if (!on) onChange(o.value);
              }}
              className={`rounded-md border bg-white p-0.5 transition-colors disabled:opacity-50 ${on ? "border-[#21409A] ring-2 ring-[#21409A]/25" : "border-slate-200 hover:border-slate-400"}`}
            >
              <WrapIcon layout={o.layout} />
            </button>
          );
        })}
      </div>
      {selected && (
        <p className="mt-1 text-slate-600">
          <span className="font-medium text-slate-800">{selected.label}</span>: {selected.hint}
        </p>
      )}
    </div>
  );
}
