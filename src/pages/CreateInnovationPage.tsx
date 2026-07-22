import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InnovationForm } from "@/features/innovations/components/InnovationForm";

export default function CreateInnovationPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(-1)}
          className="h-8 w-8 text-gray-500"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tạo sáng kiến mới</h1>
          <p className="text-sm text-gray-500">Điền thông tin để đăng ký sáng kiến</p>
        </div>
      </div>

      <InnovationForm
        onSuccess={(id) => navigate(`/innovations/${id}`)}
        onCancel={() => navigate(-1)}
      />
    </div>
  );
}
