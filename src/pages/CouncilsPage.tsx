import { useNavigate } from "react-router-dom";
import { Plus, Users, History, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CouncilList } from "@/features/councils/components/CouncilList";
import { useAuth } from "@/context/AuthContext";
import { canManageCouncils } from "@/lib/roleUtils";

export default function CouncilsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canCreate = canManageCouncils(user);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý Hội đồng Khoa & Trường
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Danh sách hội đồng thẩm định hiện tại, quá khứ và kết quả đánh giá sáng kiến
          </p>
        </div>
        {canCreate && (
          <Button
            id="btn-create-council"
            onClick={() => navigate("/councils/create")}
            className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs whitespace-nowrap shrink-0 text-xs gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Thành lập hội đồng mới
          </Button>
        )}
      </div>

      {/* ── Main Content: Danh sách hiện tại & quá khứ ── */}
      <Tabs defaultValue="active" className="w-full space-y-4">
        <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-xl">
          <TabsTrigger value="active" className="rounded-lg text-xs font-semibold gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#21409A]" />
            Hội đồng hiện tại (Đang hoạt động)
          </TabsTrigger>
          <TabsTrigger value="past" className="rounded-lg text-xs font-semibold gap-1.5">
            <History className="h-3.5 w-3.5 text-slate-500" />
            Hội đồng quá khứ (Đã kết thúc)
          </TabsTrigger>
          <TabsTrigger value="my-councils" className="rounded-lg text-xs font-semibold gap-1.5">
            <Users className="h-3.5 w-3.5 text-blue-600" />
            Hội đồng của tôi
          </TabsTrigger>
          <TabsTrigger value="all" className="rounded-lg text-xs font-semibold">
            Tất cả hội đồng
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Hội đồng hiện tại */}
        <TabsContent value="active" className="mt-0">
          <CouncilList
            activeFilter={true}
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
            onCreateClick={() => navigate("/councils/create")}
          />
        </TabsContent>

        {/* Tab 2: Hội đồng quá khứ */}
        <TabsContent value="past" className="mt-0">
          <CouncilList
            statusFilter="COMPLETED"
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
          />
        </TabsContent>

        {/* Tab 3: Hội đồng của tôi */}
        <TabsContent value="my-councils" className="mt-0">
          <CouncilList
            isMyCouncils={true}
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
          />
        </TabsContent>

        {/* Tab 4: Tất cả */}
        <TabsContent value="all" className="mt-0">
          <CouncilList
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
            onCreateClick={() => navigate("/councils/create")}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
