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
          <h3 className="text-lg font-medium text-gray-900">Cấu hình các trường (Fields)</h3>
          <p className="text-sm text-gray-500">
            Hệ thống đã quét được {initialPlaceholders.length} placeholders từ file template. 
            Hãy định nghĩa kiểu dữ liệu cho từng trường để hiển thị form nhập liệu.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button 
            type="button" 
            variant="outline"
            onClick={() => navigate(`/templates/${templateId}/visual-editor`)}
            className="text-purple-600 border-purple-200 hover:bg-purple-50"
          >
            <FileText className="h-4 w-4 mr-2" />
            Visual Editor (Bôi đen để tạo)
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
            className="text-[#21409A] border-[#21409A]/30 hover:bg-[#21409A]/5"
          >
            <Plus className="h-4 w-4 mr-2" />
            Thêm thủ công
          </Button>
        </div>
      </div>

      <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2">
        {fields.map((field, index) => (
          <div key={field.id} className="p-4 bg-white border rounded-lg shadow-sm space-y-4 relative group">
            <button
              type="button"
              onClick={() => remove(index)}
              className="absolute top-4 right-4 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <Trash2 className="h-5 w-5" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pr-8">
              <div className="space-y-2">
                <Label>Mã trường (Field Key) <span className="text-red-500">*</span></Label>
                <Input 
                  {...register(`fields.${index}.fieldKey`, { required: true })} 
                  placeholder="VD: tenSangKien"
                  className="font-mono text-sm bg-gray-50"
                />
              </div>
              <div className="space-y-2">
                <Label>Tên hiển thị (Label) <span className="text-red-500">*</span></Label>
                <Input 
                  {...register(`fields.${index}.label`, { required: true })} 
                  placeholder="VD: Tên sáng kiến"
                />
              </div>

              <div className="space-y-2">
                <Label>Kiểu dữ liệu <span className="text-red-500">*</span></Label>
                <Select
                  value={watch(`fields.${index}.fieldType`)}
                  onValueChange={(val) => setValue(`fields.${index}.fieldType`, val as FieldType)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn kiểu dữ liệu" />
                  </SelectTrigger>
                  <SelectContent>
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

              <div className="space-y-2">
                <Label>Placeholder gốc (Docx)</Label>
                <Input 
                  {...register(`fields.${index}.placeholder`)} 
                  placeholder="VD: {{tenSangKien}}"
                  className="font-mono text-sm bg-gray-50"
                />
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Switch 
                checked={watch(`fields.${index}.required`)} 
                onCheckedChange={(val) => setValue(`fields.${index}.required`, val)} 
                id={`req-${index}`} 
              />
              <Label htmlFor={`req-${index}`} className="cursor-pointer">Bắt buộc nhập</Label>
            </div>
            
            {/* Extended Configs based on FieldType */}
            {watch(`fields.${index}.fieldType`) === "SELECT" && (
              <div className="pt-2">
                <Label className="text-xs text-gray-500 mb-1 block">Tùy chọn (JSON Array)</Label>
                <Input 
                  {...register(`fields.${index}.options`)} 
                  placeholder='VD: [{"value": "1", "label": "Lựa chọn 1"}, ...]'
                  className="font-mono text-xs"
                />
              </div>
            )}
            {watch(`fields.${index}.fieldType`) === "TABLE" && (
              <div className="pt-2">
                <Label className="text-xs text-gray-500 mb-1 block">Cấu hình cột (JSON Array)</Label>
                <Input 
                  {...register(`fields.${index}.tableColumns`)} 
                  placeholder='VD: [{"key": "name", "label": "Họ tên", "type": "TEXT"}]'
                  className="font-mono text-xs"
                />
                <p className="text-[10px] text-gray-400 mt-1">Cột hỗ trợ: TEXT, NUMBER, DATE, SELECT</p>
              </div>
            )}
          </div>
        ))}

        {fields.length === 0 && (
          <div className="text-center py-12 bg-gray-50 rounded-lg border border-dashed">
            <Info className="mx-auto h-8 w-8 text-gray-400" />
            <h3 className="mt-2 text-sm font-semibold text-gray-900">Không có trường nào</h3>
            <p className="mt-1 text-sm text-gray-500">
              Nếu file Word chưa có sẵn cấu hình (ví dụ `{"{{biến}}"}`), hãy bấm <b>Visual Editor</b> ở góc trên để mở giao diện bôi đen chọn trường!
            </p>
          </div>
        )}
      </div>

      <Separator />

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button 
          type="submit"
          disabled={isPending}
          className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
        >
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          <Save className="h-4 w-4 mr-2" />
          Lưu cấu hình
        </Button>
      </div>
    </form>
  );
}
