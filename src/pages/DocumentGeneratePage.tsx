import { useState } from "react";
import { FileText, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { useFormTemplates } from "@/features/formTemplates/hooks/useFormTemplates";
import { DynamicForm } from "@/features/documents/components/DynamicForm";
import { Badge } from "@/components/ui/badge";

export default function DocumentGeneratePage() {
  const navigate = useNavigate();

  const [selectedRoundId, setSelectedRoundId] = useState<string>("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");

  const { rounds, isLoading: loadingRounds } = useInnovationRounds({
    size: 100,
  });

  const { data: templates = [], isLoading: loadingTemplates } = useFormTemplates(
    selectedRoundId
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4 border-b pb-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Tạo Tài Liệu Động
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Chọn sáng kiến và mẫu biểu để tạo tài liệu
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Selection sidebar */}
        <div className="space-y-4 md:col-span-1 border-r pr-6">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-gray-700">
              1. Chọn đợt sáng kiến
            </label>
            <Select
              value={selectedRoundId}
              onValueChange={(val) => {
                setSelectedRoundId(val);
                setSelectedTemplateId("");
              }}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={loadingRounds ? "Đang tải..." : "Chọn đợt"}
                />
              </SelectTrigger>
              <SelectContent>
                {rounds.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-gray-700">
              2. Chọn biểu mẫu
            </label>
            <Select
              value={selectedTemplateId}
              onValueChange={setSelectedTemplateId}
              disabled={!selectedRoundId}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    loadingTemplates
                      ? "Đang tải..."
                      : !selectedRoundId
                      ? "Vui lòng chọn đợt trước"
                      : "Chọn biểu mẫu"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {templates.filter((t) => t.status === "ACTIVE").map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    <div className="flex items-center gap-2">
                      <span>{t.name}</span>
                      <Badge variant="outline" className="text-[10px] ml-1">
                        {t.fieldCount} trường
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
                {templates.filter((t) => t.status === "ACTIVE").length === 0 && (
                  <div className="p-2 text-sm text-gray-500 text-center">
                    Chưa có biểu mẫu ACTIVE nào
                  </div>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Form area */}
        <div className="md:col-span-3">
          {!selectedTemplateId ? (
            <div className="flex flex-col items-center justify-center p-12 text-gray-400 bg-gray-50 rounded-xl border border-dashed">
              <FileText className="h-12 w-12 mb-3 text-gray-300" />
              <p>Vui lòng chọn đợt và biểu mẫu để tiếp tục</p>
            </div>
          ) : (
            <DynamicForm
              key={selectedTemplateId}
              innovationId={selectedTemplateId}
              templateId={selectedTemplateId}
            />
          )}
        </div>
      </div>
    </div>
  );
}
