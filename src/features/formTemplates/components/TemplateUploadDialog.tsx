import { useState, useRef } from "react";
import { Upload, X, FileText, Loader2, Info } from "lucide-react";
import { useUploadTemplate } from "../hooks/useFormTemplates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import type { FormTemplateUploadResponse } from "@/services/formTemplate.types";

interface TemplateUploadDialogProps {
  innovationRoundId: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (res: FormTemplateUploadResponse) => void;
}

export function TemplateUploadDialog({
  innovationRoundId,
  isOpen,
  onClose,
  onSuccess,
}: TemplateUploadDialogProps) {
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { mutate: upload, isPending } = useUploadTemplate();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith(".docx")) {
        toast.error("Vui lòng chọn file .docx");
        return;
      }
      if (selectedFile.size > 10 * 1024 * 1024) {
        toast.error("File tải lên không được vượt quá 10MB");
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleUpload = () => {
    if (!name.trim()) {
      toast.error("Vui lòng nhập tên template");
      return;
    }
    if (!file) {
      toast.error("Vui lòng chọn file template");
      return;
    }

    upload(
      { innovationRoundId, name, file },
      {
        onSuccess: (res) => {
          toast.success("Tải template thành công. Vui lòng cấu hình các trường.");
          onSuccess(res.data.result);
          // reset
          setName("");
          setFile(null);
        },
        onError: () => {
          toast.error("Lỗi khi tải template lên");
        },
      }
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[#21409A] flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Tải lên Template Mới
          </DialogTitle>
          <DialogDescription>
            Tải lên file .docx chứa các placeholder (vd: {'{{Tên sáng kiến}}'} hoặc [Tên sáng kiến])
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-1.5">
            <Label htmlFor="templateName" className="font-medium text-sm">
              Tên biểu mẫu (Template) <span className="text-red-500">*</span>
            </Label>
            <Input
              id="templateName"
              placeholder="VD: Đơn xin công nhận sáng kiến..."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="font-medium text-sm">
              File đính kèm (.docx) <span className="text-red-500">*</span>
            </Label>
            <div 
              className={`mt-1 flex justify-center rounded-lg border border-dashed px-6 py-8 ${
                file ? "border-[#21409A]/50 bg-[#21409A]/5" : "border-gray-900/25"
              }`}
            >
              <div className="text-center">
                {file ? (
                  <div className="flex flex-col items-center">
                    <FileText className="mx-auto h-12 w-12 text-[#21409A]" />
                    <div className="mt-4 flex items-center text-sm leading-6 text-gray-600">
                      <span className="font-medium text-[#21409A] truncate max-w-[200px]">
                        {file.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => setFile(null)}
                        className="ml-2 rounded-full p-1 hover:bg-gray-200"
                      >
                        <X className="h-4 w-4 text-gray-500" />
                      </button>
                    </div>
                    <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                ) : (
                  <>
                    <Upload className="mx-auto h-12 w-12 text-gray-300" aria-hidden="true" />
                    <div className="mt-4 flex text-sm leading-6 text-gray-600 justify-center">
                      <label
                        htmlFor="file-upload"
                        className="relative cursor-pointer rounded-md bg-white font-semibold text-[#21409A] focus-within:outline-none focus-within:ring-2 focus-within:ring-[#21409A] focus-within:ring-offset-2 hover:text-[#21409A]/80"
                      >
                        <span>Tải file lên</span>
                        <input
                          id="file-upload"
                          name="file-upload"
                          type="file"
                          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                          className="sr-only"
                          ref={fileInputRef}
                          onChange={handleFileChange}
                        />
                      </label>
                      <p className="pl-1">hoặc kéo thả vào đây</p>
                    </div>
                    <p className="text-xs leading-5 text-gray-500">Chỉ chấp nhận file .docx (Tối đa 10MB)</p>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-md bg-blue-50 p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <Info className="h-5 w-5 text-blue-400" aria-hidden="true" />
              </div>
              <div className="ml-3 flex-1 md:flex md:justify-between">
                <p className="text-sm text-blue-700">
                  Hệ thống sẽ tự động quét các placeholder có dạng {'{{key}}'} hoặc [key] trong file .docx của bạn.
                </p>
              </div>
            </div>
          </div>

        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button 
            onClick={handleUpload} 
            disabled={isPending || !name || !file}
            className="bg-[#21409A] text-white hover:bg-[#21409A]/90"
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Tải lên và Quét
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
