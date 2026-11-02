import React from "react";
import type { WordWrapMode } from "@/services/templateField.types";
import { Check } from "lucide-react";

export interface WordWrapOptionDef {
  key: WordWrapMode;
  label: string;
  underlinedLabel: string;
  viLabel: string;
  description: string;
  group: "IN_LINE" | "WRAPPING" | "LAYER";
}

export const WORD_WRAP_OPTIONS: WordWrapOptionDef[] = [
  {
    key: "inline",
    label: "In Line with Text",
    underlinedLabel: "<u>I</u>n Line with Text",
    viLabel: "Trong dòng với văn bản",
    description: "Di chuyển theo dòng văn bản",
    group: "IN_LINE",
  },
  {
    key: "square",
    label: "Square",
    underlinedLabel: "<u>S</u>quare",
    viLabel: "Bao quanh hình vuông",
    description: "Chữ bao quanh khung chữ nhật",
    group: "WRAPPING",
  },
  {
    key: "tight",
    label: "Tight",
    underlinedLabel: "<u>T</u>ight",
    viLabel: "Bao quanh sát chữ",
    description: "Chữ ôm sát mép ảnh",
    group: "WRAPPING",
  },
  {
    key: "through",
    label: "Through",
    underlinedLabel: "T<u>h</u>rough",
    viLabel: "Xuyên qua",
    description: "Chữ xuyên qua khoảng trống",
    group: "WRAPPING",
  },
  {
    key: "top-bottom",
    label: "Top and Bottom",
    underlinedLabel: "T<u>o</u>p and Bottom",
    viLabel: "Trên và dưới",
    description: "Ngắt chữ ở trên và ở dưới",
    group: "WRAPPING",
  },
  {
    key: "behind",
    label: "Behind Text",
    underlinedLabel: "Behin<u>d</u> Text",
    viLabel: "Chìm dưới văn bản",
    description: "Nằm dưới chữ, kéo thả tự do mọi vị trí",
    group: "LAYER",
  },
  {
    key: "front",
    label: "In Front of Text",
    underlinedLabel: "<u>I</u>n Front of Text",
    viLabel: "Nổi trên văn bản",
    description: "Nổi lên trên chữ, kéo thả tự do mọi vị trí",
    group: "LAYER",
  },
];

// ── Word-Style Wrap Text SVG Icons ──────────────────────────────────────────

export const WrapIconInline: React.FC<{ className?: string }> = ({ className = "w-6 h-6 shrink-0" }) => (
  <svg className={className} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Line above */}
    <line x1="3" y1="5" x2="25" y2="5" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    {/* Arch in center */}
    <path
      d="M10 17C10 13 12 11 14 11C16 11 18 13 18 17"
      stroke="#0369a1"
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />
    <rect x="9" y="17" width="10" height="2" fill="#0369a1" />
    {/* Line passing through */}
    <line x1="3" y1="18" x2="7" y2="18" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="21" y1="18" x2="25" y2="18" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    {/* Line below */}
    <line x1="3" y1="23" x2="25" y2="23" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const WrapIconSquare: React.FC<{ className?: string }> = ({ className = "w-6 h-6 shrink-0" }) => (
  <svg className={className} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Text lines on sides */}
    <line x1="3" y1="6" x2="25" y2="6" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="11" x2="7" y2="11" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="21" y1="11" x2="25" y2="11" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="16" x2="7" y2="16" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="21" y1="16" x2="25" y2="16" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="22" x2="25" y2="22" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    {/* Arch object in center */}
    <path
      d="M10 18C10 13.5 12 11.5 14 11.5C16 11.5 18 13.5 18 18"
      stroke="#0369a1"
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />
    <rect x="9.5" y="17.5" width="9" height="1.5" fill="#0369a1" />
  </svg>
);

export const WrapIconTight: React.FC<{ className?: string }> = ({ className = "w-6 h-6 shrink-0" }) => (
  <svg className={className} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
    <line x1="3" y1="6" x2="25" y2="6" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="11" x2="9" y2="11" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="19" y1="11" x2="25" y2="11" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="16" x2="8" y2="16" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="20" y1="16" x2="25" y2="16" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="22" x2="25" y2="22" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M10 18C10 13.5 12 11.5 14 11.5C16 11.5 18 13.5 18 18"
      stroke="#0369a1"
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />
    <rect x="9.5" y="17.5" width="9" height="1.5" fill="#0369a1" />
  </svg>
);

export const WrapIconThrough: React.FC<{ className?: string }> = ({ className = "w-6 h-6 shrink-0" }) => (
  <svg className={className} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
    <line x1="3" y1="6" x2="25" y2="6" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="11" x2="8" y2="11" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="20" y1="11" x2="25" y2="11" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="16" x2="9" y2="16" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="19" y1="16" x2="25" y2="16" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="22" x2="25" y2="22" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M10 18C10 13.5 12 11.5 14 11.5C16 11.5 18 13.5 18 18"
      stroke="#0369a1"
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

export const WrapIconTopBottom: React.FC<{ className?: string }> = ({ className = "w-6 h-6 shrink-0" }) => (
  <svg className={className} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Line above */}
    <line x1="3" y1="6" x2="25" y2="6" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    {/* Arch alone in the row */}
    <path
      d="M10 18C10 13.5 12 11.5 14 11.5C16 11.5 18 13.5 18 18"
      stroke="#0369a1"
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />
    <rect x="9.5" y="17.5" width="9" height="1.5" fill="#0369a1" />
    {/* Line below */}
    <line x1="3" y1="23" x2="25" y2="23" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const WrapIconBehind: React.FC<{ className?: string }> = ({ className = "w-6 h-6 shrink-0" }) => (
  <svg className={className} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Arch behind (faded gray) */}
    <path
      d="M9 19C9 13.5 11.5 11 14 11C16.5 11 19 13.5 19 19"
      stroke="#94a3b8"
      strokeWidth="3.2"
      strokeLinecap="round"
      fill="#cbd5e1"
      opacity="0.8"
    />
    {/* Continuous text lines running over the arch */}
    <line x1="3" y1="6" x2="25" y2="6" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="11" x2="25" y2="11" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="16" x2="25" y2="16" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
    <line x1="3" y1="22" x2="25" y2="22" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const WrapIconFront: React.FC<{ className?: string }> = ({ className = "w-6 h-6 shrink-0" }) => (
  <svg className={className} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Continuous text lines behind */}
    <line x1="3" y1="6" x2="25" y2="6" stroke="#93c5fd" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
    <line x1="3" y1="11" x2="25" y2="11" stroke="#93c5fd" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
    <line x1="3" y1="16" x2="25" y2="16" stroke="#93c5fd" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
    <line x1="3" y1="22" x2="25" y2="22" stroke="#93c5fd" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
    {/* Solid arch standing out prominently in front */}
    <path
      d="M9 19C9 13.5 11.5 11 14 11C16.5 11 19 13.5 19 19"
      stroke="#0284c7"
      strokeWidth="2.8"
      strokeLinecap="round"
      fill="#bae6fd"
    />
    <rect x="8.5" y="18" width="11" height="2" fill="#0369a1" />
  </svg>
);

export const WordWrapModeIcon: React.FC<{ mode: WordWrapMode; className?: string }> = ({
  mode,
  className = "w-6 h-6 shrink-0",
}) => {
  switch (mode) {
    case "square":
      return <WrapIconSquare className={className} />;
    case "tight":
      return <WrapIconTight className={className} />;
    case "through":
      return <WrapIconThrough className={className} />;
    case "top-bottom":
      return <WrapIconTopBottom className={className} />;
    case "behind":
      return <WrapIconBehind className={className} />;
    case "front":
      return <WrapIconFront className={className} />;
    case "inline":
    default:
      return <WrapIconInline className={className} />;
  }
};

export const WordLayoutOptionsButtonIcon: React.FC<{ className?: string }> = ({
  className = "w-4 h-4 text-sky-700",
}) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 5h18M3 19h18M3 12h5M16 12h5" strokeLinecap="round" />
    <path d="M10 10a2 2 0 0 1 4 0v4" strokeLinecap="round" />
  </svg>
);

// ── Dropdown / Flyout Menu Component Matching Microsoft Word ────────────────

interface WordWrapOptionsMenuProps {
  currentMode: WordWrapMode;
  onSelectMode: (mode: WordWrapMode) => void;
  onClose: () => void;
  x?: number;
  y?: number;
}

export const WordWrapOptionsMenu: React.FC<WordWrapOptionsMenuProps> = ({
  currentMode,
  onSelectMode,
  onClose,
  x = 100,
  y = 100,
}) => {
  const MENU_WIDTH = 264;
  const MENU_HEIGHT = 445;

  // Clamp horizontally within viewport
  let safeX = x;
  if (safeX + MENU_WIDTH > window.innerWidth - 12) {
    safeX = Math.max(12, window.innerWidth - MENU_WIDTH - 12);
  }
  if (safeX < 12) safeX = 12;

  // Clamp vertically: if clicked near bottom of viewport, push menu up so full menu is visible
  const availableHeight = window.innerHeight - 24;
  const actualMenuHeight = Math.min(MENU_HEIGHT, availableHeight);
  let safeY = y;
  if (safeY + actualMenuHeight > window.innerHeight - 12) {
    safeY = Math.max(12, window.innerHeight - actualMenuHeight - 12);
  }
  if (safeY < 12) safeY = 12;

  return (
    <>
      {/* Backdrop for closing */}
      <div className="fixed inset-0 z-[9998] cursor-default bg-black/15 select-none" onClick={onClose} />

      {/* Flyout popup mimicking Microsoft Word Layout Options */}
      <div
        className="fixed z-[9999] w-[264px] max-h-[calc(100vh-24px)] flex flex-col bg-[#f8f9fa] border border-[#b4b4b4] shadow-2xl rounded text-[#222222] select-none text-xs font-sans animate-in fade-in zoom-in-95 duration-100 overflow-hidden"
        style={{
          left: `${safeX}px`,
          top: `${safeY}px`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header bar */}
        <div className="px-2.5 py-1.5 bg-[#eaeaea] border-b border-[#d4d4d4] flex items-center justify-between shrink-0">
          <span className="font-semibold text-[11px] text-gray-800 tracking-tight flex items-center gap-1.5">
            <WordLayoutOptionsButtonIcon className="w-3.5 h-3.5 text-sky-700" />
            Tùy chọn bố trí (Wrap Text)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="w-4 h-4 flex items-center justify-center rounded hover:bg-red-500 hover:text-white text-gray-500 text-xs transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Scrollable options body: always 100% accessible even on small viewports */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {/* Section 1: In Line with Text */}
          <div className="p-1">
            {WORD_WRAP_OPTIONS.filter((opt) => opt.group === "IN_LINE").map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  onSelectMode(opt.key);
                  onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded text-left transition-colors cursor-pointer ${
                  currentMode === opt.key
                    ? "bg-[#cfe4fa] border border-[#7fb5eb] font-semibold text-blue-950"
                    : "hover:bg-[#e6f1fc] hover:border hover:border-[#b8d8f8]"
                }`}
              >
                <div className="w-7 h-7 flex items-center justify-center shrink-0">
                  <WordWrapModeIcon mode={opt.key} className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <div
                    className="text-xs text-gray-900 leading-tight"
                    dangerouslySetInnerHTML={{ __html: opt.underlinedLabel }}
                  />
                  <div className="text-[10px] text-gray-500 leading-tight truncate">{opt.viLabel}</div>
                </div>
                {currentMode === opt.key && <Check className="w-3.5 h-3.5 text-blue-700 shrink-0" />}
              </button>
            ))}
          </div>

          {/* Divider */}
          <div className="h-px bg-[#dcdcdc] my-0.5 mx-2" />

          {/* Section 2: With Text Wrapping */}
          <div className="p-1 space-y-0.5">
            <div className="px-2 pt-0.5 pb-0.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
              With Text Wrapping
            </div>
            {WORD_WRAP_OPTIONS.filter((opt) => opt.group === "WRAPPING").map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  onSelectMode(opt.key);
                  onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded text-left transition-colors cursor-pointer ${
                  currentMode === opt.key
                    ? "bg-[#cfe4fa] border border-[#7fb5eb] font-semibold text-blue-950"
                    : "hover:bg-[#e6f1fc] hover:border hover:border-[#b8d8f8]"
                }`}
              >
                <div className="w-7 h-7 flex items-center justify-center shrink-0">
                  <WordWrapModeIcon mode={opt.key} className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <div
                    className="text-xs text-gray-900 leading-tight"
                    dangerouslySetInnerHTML={{ __html: opt.underlinedLabel }}
                  />
                  <div className="text-[10px] text-gray-500 leading-tight truncate">{opt.viLabel}</div>
                </div>
                {currentMode === opt.key && <Check className="w-3.5 h-3.5 text-blue-700 shrink-0" />}
              </button>
            ))}
          </div>

          {/* Divider */}
          <div className="h-px bg-[#dcdcdc] my-0.5 mx-2" />

          {/* Section 3: Floating / Layer (Behind & In Front of Text) */}
          <div className="p-1 space-y-0.5">
            <div className="px-2 pt-0.5 pb-0.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center justify-between">
              <span>Free Dragging (Tự do)</span>
              <span className="text-[9px] text-emerald-700 font-semibold bg-emerald-100 px-1 rounded">Di chuyển tự do</span>
            </div>
            {WORD_WRAP_OPTIONS.filter((opt) => opt.group === "LAYER").map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  onSelectMode(opt.key);
                  onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded text-left transition-colors cursor-pointer ${
                  currentMode === opt.key
                    ? "bg-[#cfe4fa] border border-[#7fb5eb] font-semibold text-blue-950"
                    : "hover:bg-[#e6f1fc] hover:border hover:border-[#b8d8f8]"
                }`}
              >
                <div className="w-7 h-7 flex items-center justify-center shrink-0">
                  <WordWrapModeIcon mode={opt.key} className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <div
                    className="text-xs text-gray-900 leading-tight"
                    dangerouslySetInnerHTML={{ __html: opt.underlinedLabel }}
                  />
                  <div className="text-[10px] text-emerald-700 font-medium leading-tight truncate">{opt.viLabel}</div>
                </div>
                {currentMode === opt.key && <Check className="w-3.5 h-3.5 text-blue-700 shrink-0" />}
              </button>
            ))}
          </div>
        </div>

        {/* Footer tip */}
        <div className="p-2 bg-[#f0f4f9] border-t border-[#d8d8d8] text-[10px] text-gray-600 rounded-b shrink-0">
          💡 Chọn <span className="font-semibold text-emerald-800">In Front</span> hoặc{" "}
          <span className="font-semibold text-emerald-800">Behind</span> để kéo thả chữ ký tự do mọi vị trí trên trang!
        </div>
      </div>
    </>
  );
};
