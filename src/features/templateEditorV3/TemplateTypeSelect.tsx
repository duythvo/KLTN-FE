import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLibraryTemplates } from "@/features/formTemplates/hooks/useFormTemplates";
import { TEMPLATE_TYPES } from "./templateMeta";

const CUSTOM_TYPE = "__new_template_type__";

/** Ô chọn loại biểu mẫu. */
export function TemplateTypeSelect({
  value,
  onChange,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const [custom, setCustom] = useState(!value);
  const { data: templates = [] } = useLibraryTemplates();
  const presetValues = new Set<string>(TEMPLATE_TYPES.map((item) => item.value));
  const savedTypes = [
    ...new Set(
      [value, ...templates.map((template) => template.templateType)].filter(
        (item): item is string => !!item && !presetValues.has(item),
      ),
    ),
  ];
  return (
    <div className="min-w-0 space-y-2">
      <Select
        value={custom ? CUSTOM_TYPE : value || CUSTOM_TYPE}
        onValueChange={(next) => {
          setCustom(next === CUSTOM_TYPE);
          onChange(next === CUSTOM_TYPE ? "" : next);
        }}
      >
        <SelectTrigger id={fieldId} aria-label="Loại mẫu" className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-w-[calc(100vw-2rem)]">
          {TEMPLATE_TYPES.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
          {savedTypes.map((item) => (
            <SelectItem key={item} value={item}>
              {item}
            </SelectItem>
          ))}
          <SelectItem value={CUSTOM_TYPE}>Loại khác</SelectItem>
        </SelectContent>
      </Select>
      {custom && (
        <div className="space-y-1">
          <Label htmlFor={`${fieldId}-custom`} className="text-sm text-slate-700">
            Tên loại
          </Label>
          <Input
            id={`${fieldId}-custom`}
            maxLength={255}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Ví dụ: Biên bản nghiệm thu"
          />
        </div>
      )}
    </div>
  );
}
