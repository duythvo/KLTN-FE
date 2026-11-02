import { useForm, useFieldArray } from "react-hook-form";
import { Loader2, Save, Trash2, Plus, Info, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useConfigureFields } from "../hooks/useFormTemplates";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import type { FormFieldConfigRequest, FieldType, PlaceholderInfo } from "@/services/formTemplate.types";

interface FieldConfigFormProps {
  templateId: string;
  initialPlaceholders?: PlaceholderInfo[];
  existingFields?: FormFieldConfigRequest[];
  onSuccess: () => void;
  onCancel: () => void;
}

type FormValues = {
  fields: FormFieldConfigRequest[];
};

export function FieldConfigForm({
  templateId,
  initialPlaceholders = [],
  existingFields = [],
  onSuccess,
  onCancel,
}: FieldConfigFormProps) {
  const navigate = useNavigate();
  const { mutate: configure, isPending } = useConfigureFields();

  // Initialize form with either existing fields (if re-editing) or map placeholders to new fields
  const defaultFields = existingFields.length > 0 
    ? existingFields 
    : initialPlaceholders.map((p, i) => ({
        fieldKey: p.suggestedFieldKey,
        label: p.cleanKey,
        fieldType: "TEXT" as FieldType,
        required: true,
        orderIndex: i,
        placeholder: p.rawPlaceholder,
      }));

  const { register, control, handleSubmit, watch, setValue } = useForm<FormValues>({
    defaultValues: {
      fields: defaultFields,
    },
  });

  const { fields, remove, append } = useFieldArray({
    control,
    name: "fields",
  });

  const onSubmit = (data: FormValues) => {
    // Basic validation ensures unique keys
    const keys = data.fields.map(f => f.fieldKey);
    if (new Set(keys).size !== keys.length) {
      toast.error("Mã trường (Field Key) không được trùng lặp");
      return;
    }

    configure(
      { templateId, fields: data.fields },
      {
        onSuccess: () => {
          toast.success("Cấu hình trường thành công");
          onSuccess();
        },
        onError: () => toast.error("Lỗi khi cấu hình trường"),
      }
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="flex flex-col gap-4 mb-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 tracking-tight">Cấu hình các trường (Fields)</h3>
          <p className="text-sm text-slate-500 mt-0.5">
            Hệ thống đã quét được {initialPlaceholders.length} placeholders từ file template. 
            Hãy định nghĩa kiểu dữ liệu cho từng trường để hiển thị form nhập liệu.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button 
            type="button" 
            variant="outline"
            onClick={() => navigate(`/templates/${templateId}/visual-editor`)}
            className="text-[#21409A] border-[#21409A]/30 bg-[#21409A]/5 hover:bg-[#21409A]/10 font-medium transition-colors"
          >
            <FileText className="h-4 w-4 mr-2 text-[#21409A]" />
            Mở Visual Editor
          </Button>
          <Button 
            type="button" 
            variant="outline" 
            onClick={() => append({ 
              fieldKey: "", 
              label: "", 
              fieldType: "TEXT", 
              required: false, 
              orderIndex: fields.length 
            })}
            className="border-slate-200 text-slate-700 hover:bg-slate-50 font-medium transition-colors"
          >
            <Plus className="h-4 w-4 mr-1.5 text-slate-500" />
            Thêm thủ công
          </Button>
        </div>
      </div>

      <div className="space-y-4 max-h-[60vh] overflow-y-auto no-scrollbar scroll-smooth pr-1">
        {fields.map((field, index) => (
          <div key={field.id} className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4 relative group transition-all duration-200 hover:border-slate-300">
            <button
              type="button"
              onClick={() => remove(index)}
              title="Xóa trường này"
              className="absolute top-4 right-4 text-slate-400 hover:text-red-500 p-1 rounded-md hover:bg-red-50 opacity-60 group-hover:opacity-100 transition-all cursor-pointer"
            >
              <Trash2 className="h-4.5 w-4.5" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pr-8">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Mã trường (Field Key) <span className="text-red-500">*</span></Label>
                <Input 
                  {...register(`fields.${index}.fieldKey`, { required: true })} 
                  placeholder="VD: tenSangKien"
                  className="font-mono text-sm bg-slate-50/60 border-slate-200 focus-visible:ring-[#21409A]"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Tên hiển thị (Label) <span className="text-red-500">*</span></Label>
                <Input 
                  {...register(`fields.${index}.label`, { required: true })} 
                  placeholder="VD: Tên sáng kiến"
                  className="text-sm border-slate-200 focus-visible:ring-[#21409A]"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Kiểu dữ liệu <span className="text-red-500">*</span></Label>
                <Select
                  value={watch(`fields.${index}.fieldType`)}
                  onValueChange={(val) => setValue(`fields.${index}.fieldType`, val as FieldType)}
                >
                  <SelectTrigger className="border-slate-200 focus:ring-[#21409A]">
                    <SelectValue placeholder="Chọn kiểu dữ liệu" />
                  </SelectTrigger>
                  <SelectContent className="no-scrollbar">
                    <SelectItem value="TEXT">Văn bản ngắn (Text)</SelectItem>
                    <SelectItem value="TEXTAREA">Văn bản dài (Textarea)</SelectItem>
                    <SelectItem value="RICH_TEXT">Văn bản định dạng (Rich Text)</SelectItem>
                    <SelectItem value="NUMBER">Số (Number)</SelectItem>
                    <SelectItem value="DATE">Ngày tháng (Date)</SelectItem>
                    <SelectItem value="SELECT">Dropdown (Select)</SelectItem>
                    <SelectItem value="TABLE">Bảng (Table)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">Placeholder gốc (Docx)</Label>
                <Input 
                  {...register(`fields.${index}.placeholder`)} 
                  placeholder="VD: {{tenSangKien}}"
                  className="font-mono text-sm bg-slate-50/60 border-slate-200 focus-visible:ring-[#21409A]"
                />
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-1">
              <Switch 
                checked={watch(`fields.${index}.required`)} 
                onCheckedChange={(val) => setValue(`fields.${index}.required`, val)} 
                id={`req-${index}`} 
              />
              <Label htmlFor={`req-${index}`} className="cursor-pointer text-xs font-medium text-slate-700">Bắt buộc nhập</Label>
            </div>
            
            {/* Extended Configs based on FieldType */}
            {watch(`fields.${index}.fieldType`) === "SELECT" && (
              <div className="pt-2">
                <Label className="text-xs text-slate-500 mb-1 block">Tùy chọn (JSON Array)</Label>
                <Input 
                  {...register(`fields.${index}.options`)} 
                  placeholder='VD: [{"value": "1", "label": "Lựa chọn 1"}, ...]'
                  className="font-mono text-xs border-slate-200"
                />
              </div>
            )}
            {watch(`fields.${index}.fieldType`) === "TABLE" && (
              <div className="pt-2">
                <Label className="text-xs text-slate-500 mb-1 block">Cấu hình cột (JSON Array)</Label>
                <Input 
                  {...register(`fields.${index}.tableColumns`)} 
                  placeholder='VD: [{"key": "name", "label": "Họ tên", "type": "TEXT"}]'
                  className="font-mono text-xs border-slate-200"
                />
                <p className="text-xs text-slate-500 mt-1">Cột hỗ trợ: TEXT, NUMBER, DATE, SELECT</p>
              </div>
            )}
          </div>
        ))}

        {fields.length === 0 && (
          <div className="text-center py-12 bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
            <Info className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="mt-2 text-sm font-semibold text-slate-900">Không có trường nào</h3>
            <p className="mt-1 text-sm text-slate-500 max-w-sm mx-auto">
              Nếu file Word chưa có sẵn cấu hình (ví dụ `{"{{biến}}"}`), hãy bấm <b>Visual Editor</b> ở góc trên để mở giao diện bôi đen chọn trường!
            </p>
          </div>
        )}
      </div>

      <Separator className="border-slate-100" />

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel} className="border-slate-200 text-slate-600 hover:bg-slate-50">
          Hủy
        </Button>
        <Button 
          type="submit"
          disabled={isPending}
          className="bg-[#21409A] hover:bg-[#1a337d] text-white shadow-xs font-medium transition-colors"
        >
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          <Save className="h-4 w-4 mr-2" />
          Lưu cấu hình
        </Button>
      </div>
    </form>
  );
}
