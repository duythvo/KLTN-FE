import { CalendarDays, FileText, Hash, Image, Paperclip, Table2, Type } from "lucide-react";
import type { MarkerFieldType } from "@/services/formTemplate.types";

export function fieldTone(type: MarkerFieldType) {
  if (type === "signature" || type === "image") return "signature";
  if (type === "date" || type === "table" || type === "file") return type;
  return "value";
}
export function fieldAppearance(type: MarkerFieldType) {
  switch (fieldTone(type)) {
    case "signature": return { icon: Image, surface: "border-emerald-300 bg-emerald-50", ink: "text-emerald-800", ring: "ring-emerald-200" };
    case "date": return { icon: CalendarDays, surface: "border-teal-300 bg-teal-50", ink: "text-teal-800", ring: "ring-teal-200" };
    case "table": return { icon: Table2, surface: "border-purple-300 bg-purple-50", ink: "text-purple-800", ring: "ring-purple-200" };
    case "file": return { icon: Paperclip, surface: "border-amber-300 bg-amber-50", ink: "text-amber-900", ring: "ring-amber-200" };
    default: return { icon: type === "number" || type === "currency" ? Hash : type === "textarea" ? FileText : Type, surface: "border-blue-300 bg-blue-50", ink: "text-[#21409A]", ring: "ring-blue-200" };
  }
}
