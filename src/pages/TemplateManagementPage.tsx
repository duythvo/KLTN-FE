import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Plus, FileText as FileIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TemplateList } from "@/features/formTemplates/components/TemplateList";
import { TemplateUploadDialog } from "@/features/formTemplates/components/TemplateUploadDialog";
import { TemplatePreviewDialog } from "@/features/formTemplates/components/TemplatePreviewDialog";


import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function TemplateManagementPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedRoundId, setSelectedRoundId] = useState<string>(
    (location.state as any)?.selectedRoundId || ""
  );

  // Dialog states
  const [showUpload, setShowUpload] = useState(false);
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(
    null
  );



  // Fetch rounds for the dropdown selector
  const { rounds, isLoading: loadingRounds } = useInnovationRounds({
    size: 100,
  });



  const handleUploadSuccess = (res: any) => {
    setShowUpload(false);
    navigate(`/templates/${res.id}/visual-editor`);
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 md:text-3xl">
            Quản lý Mẫu Biểu
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Tải lên và cấu hình form cho các biểu mẫu sáng kiến động (.docx)
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => navigate("/documents/generate")}
            className="text-green-700 border-green-200 hover:bg-green-50"
          >
            <FileIcon className="mr-2 h-4 w-4" />
            Tạo tài liệu
          </Button>
          <Button
            onClick={() => setShowUpload(true)}
            disabled={!selectedRoundId}
            className="bg-[#21409A] hover:bg-[#21409A]/90 text-white shadow-sm"
          >
            <Plus className="mr-2 h-4 w-4" />
            Tải mẫu mới lên
          </Button>
        </div>
      </div>

      {/* ── Round Selector ── */}
      <div className="max-w-md bg-white p-4 rounded-xl border shadow-sm">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Chọn Đợt sáng kiến để xem biểu mẫu
        </label>
        <Select value={selectedRoundId} onValueChange={setSelectedRoundId}>
          <SelectTrigger
            className={!selectedRoundId ? "text-gray-500" : ""}
          >
            <SelectValue
              placeholder={
                loadingRounds ? "Đang tải..." : "Chọn đợt sáng kiến"
              }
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

      {/* ── Template List ── */}
      {selectedRoundId ? (
        <TemplateList
          innovationRoundId={selectedRoundId}
          onPreview={(id) => setPreviewTemplateId(id)}
        />
      ) : (
        <div className="text-center py-16 bg-white rounded-xl border border-dashed">
          <h3 className="mt-2 text-sm font-medium text-gray-900">
            Chưa chọn đợt sáng kiến
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            Vui lòng chọn đợt sáng kiến ở trên để xem hoặc thêm biểu mẫu.
          </p>
        </div>
      )}

      {/* ── Modals ── */}
      {showUpload && selectedRoundId && (
        <TemplateUploadDialog
          innovationRoundId={selectedRoundId}
          isOpen={showUpload}
          onClose={() => setShowUpload(false)}
          onSuccess={handleUploadSuccess}
        />
      )}

      {previewTemplateId && (
        <TemplatePreviewDialog
          templateId={previewTemplateId}
          isOpen={!!previewTemplateId}
          onClose={() => setPreviewTemplateId(null)}
        />
      )}
    </div>
  );
}
