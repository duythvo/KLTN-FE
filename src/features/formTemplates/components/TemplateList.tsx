import { useNavigate } from "react-router-dom";
import {
  useFormTemplates,
  useDeleteTemplate,
  useActivateTemplate,
} from "../hooks/useFormTemplates";
import {
  FileText,
  MoreHorizontal,
  Trash2,
  CheckCircle,
  Edit,
  ExternalLink,
  Eye,
  Download,
  FileDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { formTemplateApi } from "../api";
import { getStoredToken } from "@/lib/axios";
import type { TemplateStatus } from "@/services/formTemplate.types";

interface TemplateListProps {
  innovationRoundId: string;
  onPreview?: (templateId: string) => void;
}

export function TemplateList({
  innovationRoundId,
  onPreview,
}: TemplateListProps) {
  const navigate = useNavigate();
  const { data: templates = [], isLoading } =
    useFormTemplates(innovationRoundId);
  const { mutate: deleteTemplate } = useDeleteTemplate();
  const { mutate: activateTemplate } = useActivateTemplate();

  const getStatusBadge = (status: TemplateStatus) => {
    switch (status) {
      case "ACTIVE":
        return (
          <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
            Đang sử dụng
          </Badge>
        );
      case "DRAFT":
        return (
          <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100">
            Bản nháp
          </Badge>
        );
      case "ARCHIVED":
        return (
          <Badge className="bg-gray-100 text-gray-700 hover:bg-gray-100">
            Lưu trữ
          </Badge>
        );
      default:
        return null;
    }
  };

  const handleDelete = (id: string) => {
    if (
      confirm(
        "Bạn có chắc chắn muốn xóa biểu mẫu này? Toàn bộ file và cấu hình sẽ bị mất."
      )
    ) {
      deleteTemplate(id, {
        onSuccess: () => toast.success("Xóa biểu mẫu thành công"),
        onError: () => toast.error("Xóa biểu mẫu thất bại"),
      });
    }
  };

  const handleActivate = (id: string) => {
    activateTemplate(id, {
      onSuccess: () => toast.success("Đã kích hoạt biểu mẫu"),
      onError: (err: any) => {
        toast.error(
          err.response?.data?.message || "Không thể kích hoạt biểu mẫu"
        );
      },
    });
  };

  /** Download the .docx file */
  const handleDownloadDocx = async (id: string, fileName: string) => {
    try {
      const res = await formTemplateApi.download(id);
      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName || "template.docx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Đã tải file Word");
    } catch {
      toast.error("Không thể tải file Word");
    }
  };

  /** Download as PDF (via backend conversion) */
  const handleDownloadPdf = async (id: string, fileName: string) => {
    try {
      const token = getStoredToken();
      const baseURL =
        (import.meta as any).env?.VITE_API_BASE_URL ?? "http://localhost:8080";
      const res = await fetch(
        `${baseURL}/api/form-templates/${id}/download-pdf`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName.replace(/\.docx$/, ".pdf") || "template.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Đã tải file PDF");
    } catch {
      toast.error(
        "Không thể tải file PDF. Kiểm tra kết nối Gotenberg trên server."
      );
    }
  };

  if (isLoading) {
    return (
      <div className="text-center py-8 text-sm text-gray-500 animate-pulse">
        Đang tải danh sách biểu mẫu...
      </div>
    );
  }

  if (templates.length === 0) {
    return (
      <div className="text-center py-16 bg-gray-50 rounded-lg border border-dashed border-gray-300">
        <FileText className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-sm font-semibold text-gray-900">
          Chưa có biểu mẫu
        </h3>
        <p className="mt-1 text-sm text-gray-500">
          Bắt đầu bằng cách tải lên một file template .docx.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {templates.map((template) => (
        <div
          key={template.id}
          className="bg-white border rounded-xl shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col"
        >
          <div className="flex justify-between items-start mb-4">
            <div className="bg-[#21409A]/10 p-2.5 rounded-lg text-[#21409A]">
              <FileText className="h-6 w-6" />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 -mr-2 text-gray-500"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {/* View / Preview */}
                <DropdownMenuItem
                  onClick={() => onPreview?.(template.id)}
                  className="cursor-pointer"
                >
                  <Eye className="mr-2 h-4 w-4 text-cyan-500" />
                  Xem trên web
                </DropdownMenuItem>

                {/* Visual Editor */}
                <DropdownMenuItem
                  onClick={() =>
                    navigate(`/templates/${template.id}/visual-editor`)
                  }
                  className="cursor-pointer"
                >
                  <Edit className="mr-2 h-4 w-4 text-purple-500" />
                  Cấu hình biến (Visual Editor)
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                {/* Download Word */}
                <DropdownMenuItem
                  onClick={() =>
                    handleDownloadDocx(template.id, template.originalFileName)
                  }
                  className="cursor-pointer"
                >
                  <Download className="mr-2 h-4 w-4 text-blue-600" />
                  Tải về Word (.docx)
                </DropdownMenuItem>

                {/* Download PDF */}
                <DropdownMenuItem
                  onClick={() =>
                    handleDownloadPdf(template.id, template.originalFileName)
                  }
                  className="cursor-pointer"
                >
                  <FileDown className="mr-2 h-4 w-4 text-red-500" />
                  Tải về PDF
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                {/* Activate */}
                {template.status === "DRAFT" && template.fieldCount > 0 && (
                  <DropdownMenuItem
                    onClick={() => handleActivate(template.id)}
                    className="cursor-pointer"
                  >
                    <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
                    Kích hoạt sử dụng
                  </DropdownMenuItem>
                )}

                {/* Delete */}
                <DropdownMenuItem
                  onClick={() => handleDelete(template.id)}
                  className="text-red-600 focus:text-red-700 cursor-pointer"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Xóa biểu mẫu
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <h4
            className="font-semibold text-gray-900 line-clamp-2 min-h-[2.5rem]"
            title={template.name}
          >
            {template.name}
          </h4>

          <div className="mt-1 text-sm text-gray-500 flex items-center gap-1.5 truncate">
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate" title={template.originalFileName}>
              {template.originalFileName}
            </span>
          </div>

          {/* Quick action buttons */}
          <div className="mt-3 flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-7 px-2"
              onClick={() => onPreview?.(template.id)}
            >
              <Eye className="h-3 w-3 mr-1" />
              Xem
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-7 px-2"
              onClick={() =>
                handleDownloadDocx(template.id, template.originalFileName)
              }
            >
              <Download className="h-3 w-3 mr-1" />
              Word
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-7 px-2"
              onClick={() =>
                handleDownloadPdf(template.id, template.originalFileName)
              }
            >
              <FileDown className="h-3 w-3 mr-1" />
              PDF
            </Button>
          </div>

          <div className="mt-4 pt-4 border-t flex items-center justify-between mt-auto">
            <div className="flex flex-col">
              <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">
                Ngày tạo
              </span>
              <span className="text-xs font-medium text-gray-700">
                {format(new Date(template.createdAt), "dd/MM/yyyy", {
                  locale: vi,
                })}
              </span>
            </div>
            {getStatusBadge(template.status)}
          </div>
        </div>
      ))}
    </div>
  );
}
