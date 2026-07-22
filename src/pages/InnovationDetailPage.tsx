import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, FileText } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { innovationApi } from "@/features/innovations/api";
import { useFormTemplates } from "@/features/formTemplates/hooks/useFormTemplates";
import { DynamicForm } from "@/features/documents/components/DynamicForm";
import { Badge } from "@/components/ui/badge";

export default function InnovationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");

  const { data: innovationRes, isLoading } = useQuery({
    queryKey: ["innovations", "detail", id],
    queryFn: () => innovationApi.getById(id!),
    enabled: !!id,
  });

  const innovation = innovationRes?.data?.result;

  // Fetch templates for the innovation's round
  const { data: templates = [] } = useFormTemplates(innovation?.innovationRoundResponse?.id || "");

  // Only show active templates
  const activeTemplates = templates.filter(t => t.status === "ACTIVE");

  if (isLoading) {
    return <div className="text-center py-12 animate-pulse text-gray-500">Đang tải chi tiết...</div>;
  }

  if (!innovation) {
    return <div className="text-center py-12 text-red-500">Không tìm thấy sáng kiến</div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center gap-3 mb-8">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate("/innovations")}
          className="h-8 w-8 text-gray-500"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{innovation.innovationName}</h1>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700">
              {innovation.innovationRoundResponse?.name}
            </Badge>
            <span className="text-sm text-gray-500">
              Trạng thái: {innovation.status}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-4">
          <div className="bg-white p-5 rounded-xl border shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#21409A]" />
              Tài liệu đính kèm
            </h3>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Chọn mẫu biểu</label>
                <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                  <SelectTrigger>
                    <SelectValue placeholder="-- Chọn biểu mẫu --" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeTemplates.map(t => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {activeTemplates.length === 0 && (
                <p className="text-xs text-orange-500 italic">Không có biểu mẫu nào đang hoạt động trong đợt sáng kiến này.</p>
              )}
            </div>
          </div>
        </div>

        <div className="md:col-span-2">
          {selectedTemplateId ? (
            <DynamicForm innovationId={innovation.id} templateId={selectedTemplateId} />
          ) : (
            <div className="bg-gray-50 border border-dashed rounded-xl p-12 text-center text-gray-500 flex flex-col items-center justify-center">
              <FileText className="h-12 w-12 text-gray-300 mb-3" />
              <p>Chọn một biểu mẫu ở cột bên trái để bắt đầu điền thông tin và tạo tài liệu.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
