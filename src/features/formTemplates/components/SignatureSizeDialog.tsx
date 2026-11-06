import React, { useState, useEffect } from "react";
import { X, Ruler, Check, FileText, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WordWrapMode } from "@/services/templateField.types";

export interface SignatureSizeDialogProps {
  isOpen: boolean;
  fieldId: string;
  fieldKey: string;
  label: string;
  currentWidth: number;
  currentHeight: number;
  currentWrapMode?: WordWrapMode;
  x?: number;
  y?: number;
  onApply: (fieldId: string, width: number, height: number, wrapMode: WordWrapMode) => void;
  onClose: () => void;
}

export const SignatureSizeDialog: React.FC<SignatureSizeDialogProps> = ({
  isOpen,
  fieldId,
  fieldKey,
  label,
  currentWidth,
  currentHeight,
  currentWrapMode = "inline",
  x = 200,
  y = 200,
  onApply,
  onClose,
}) => {
  const [width, setWidth] = useState(currentWidth || 194);
  const [height, setHeight] = useState(currentHeight || 124);
  const [wrapMode, setWrapMode] = useState<WordWrapMode>(currentWrapMode || "inline");

  useEffect(() => {
    setWidth(currentWidth || 194);
    setHeight(currentHeight || 124);
    setWrapMode(currentWrapMode || "inline");
  }, [currentWidth, currentHeight, currentWrapMode, isOpen]);

  if (!isOpen) return null;

  const DIALOG_WIDTH = 320;
  const DIALOG_HEIGHT = 420;

  let safeX = x;
  if (safeX + DIALOG_WIDTH > window.innerWidth - 16) {
    safeX = Math.max(16, window.innerWidth - DIALOG_WIDTH - 16);
  }
  if (safeX < 16) safeX = 16;

  let safeY = y;
  if (safeY + DIALOG_HEIGHT > window.innerHeight - 16) {
    safeY = Math.max(16, window.innerHeight - DIALOG_HEIGHT - 16);
  }
  if (safeY < 16) safeY = 16;

  const presets = [
    { name: "Nhỏ", w: 140, h: 90 },
    { name: "Chuẩn", w: 194, h: 124 },
    { name: "Lớn", w: 240, h: 150 },
    { name: "Vuông", w: 120, h: 120 },
  ];

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const clampedW = Math.max(50, Math.min(600, Math.round(width)));
    const clampedH = Math.max(30, Math.min(450, Math.round(height)));
    onApply(fieldId, clampedW, clampedH, wrapMode);
  };

  return (
    <>
      <div className="fixed inset-0 z-[9998] cursor-default bg-black/20 select-none" onClick={onClose} />
      <div
        className="fixed z-[9999] w-[320px] bg-white border border-slate-300 shadow-2xl rounded-xl text-slate-800 select-none text-xs font-sans animate-in fade-in zoom-in-95 duration-100 overflow-hidden"
        style={{ left: `${safeX}px`, top: `${safeY}px` }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-semibold text-xs text-slate-900">
            <Ruler className="w-3.5 h-3.5 text-[#21409A]" />
            <span>Kích thước & Bố trí chữ ký</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors cursor-pointer"
            title="Đóng"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleApply} className="p-3.5 space-y-3">
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-2 text-[11px] text-emerald-950 flex items-center justify-between">
            <span className="font-semibold truncate max-w-[190px]" title={label}>{label || "Chữ ký"}</span>
            <span className="font-mono text-emerald-700 text-[10px] bg-white px-1.5 py-0.5 rounded border border-emerald-200">[{fieldKey}]</span>
          </div>

          {/* Wrap mode / Layout selection */}
          <div>
            <div className="text-[11px] font-medium text-slate-700 mb-1.5 flex items-center justify-between">
              <span>Chế độ bố trí:</span>
              <span className="text-[10px] text-slate-500 font-normal">Giống Microsoft Word</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setWrapMode("inline")}
                className={`p-2 rounded-lg border text-left flex flex-col gap-0.5 cursor-pointer transition-all ${
                  wrapMode === "inline"
                    ? "bg-blue-50/80 border-[#21409A] text-[#21409A] ring-1 ring-[#21409A] shadow-2xs"
                    : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-1 font-semibold text-[11px]">
                  <FileText className="w-3 h-3 text-[#21409A]" />
                  <span>Trong dòng</span>
                </div>
                <div className="text-[9.5px] text-slate-500 leading-tight">
                  Chèn giữa chữ / ô bảng
                </div>
              </button>

              <button
                type="button"
                onClick={() => setWrapMode("front")}
                className={`p-2 rounded-lg border text-left flex flex-col gap-0.5 cursor-pointer transition-all ${
                  wrapMode === "front"
                    ? "bg-blue-50/80 border-[#21409A] text-[#21409A] ring-1 ring-[#21409A] shadow-2xs"
                    : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-1 font-semibold text-[11px]">
                  <Layers className="w-3 h-3 text-[#21409A]" />
                  <span>Nổi đè lên chữ</span>
                </div>
                <div className="text-[9.5px] text-slate-500 leading-tight">
                  Kéo thả tự do mọi vị trí
                </div>
              </button>
            </div>
          </div>

          {/* Quick presets */}
          <div>
            <div className="text-[10px] font-medium text-slate-500 mb-1.5">Kích thước mẫu:</div>
            <div className="grid grid-cols-4 gap-1">
              {presets.map((p) => {
                const isSelected = width === p.w && height === p.h;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setWidth(p.w);
                      setHeight(p.h);
                    }}
                    className={`py-1.5 px-1 rounded-md text-[10px] font-medium transition-all text-center border cursor-pointer ${
                      isSelected
                        ? "bg-[#21409A] text-white border-[#21409A] shadow-xs"
                        : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    <div>{p.name}</div>
                    <div className={`text-[8.5px] ${isSelected ? "text-blue-100" : "text-slate-400"}`}>{p.w}×{p.h}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Inputs */}
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
            <div>
              <Label className="text-[11px] text-slate-600 mb-1 block">Rộng (px)</Label>
              <Input
                type="number"
                min={50}
                max={600}
                step={5}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-[11px] text-slate-600 mb-1 block">Cao (px)</Label>
              <Input
                type="number"
                min={30}
                max={450}
                step={5}
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="h-7 px-3 text-xs text-slate-600 cursor-pointer"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              size="sm"
              className="h-7 px-3.5 text-xs bg-[#21409A] hover:bg-[#1a337a] text-white font-medium shadow-xs gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Áp dụng
            </Button>
          </div>
        </form>
      </div>
    </>
  );
};
