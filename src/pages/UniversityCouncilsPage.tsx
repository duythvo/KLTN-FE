import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Plus, Clock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CouncilList } from "@/features/councils/components/CouncilList";

export default function UniversityCouncilsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState("list");

  const actionParam = searchParams.get("action");
  const tabParam = searchParams.get("tab");

  useEffect(() => {
    if (actionParam === "create") {
      navigate("/councils/create?level=TRUONG", { replace: true });
    }
    if (tabParam === "results") {
      setActiveTab("results");
    } else {
      setActiveTab("list");
    }
  }, [actionParam, tabParam, navigate]);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    const q = new URLSearchParams(searchParams);
    q.set("tab", val);
    q.delete("action");
    setSearchParams(q);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Hội đồng Thẩm định Cấp Trường
            </h1>
            <span className="rounded-full bg-purple-50 px-2.5 py-0.5 text-xs font-semibold text-purple-700 border border-purple-200">
              Cấp Toàn trường
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Quản lý các Hội đồng thẩm định cấp Trường, đánh giá và công nhận sáng kiến cấp cơ sở
          </p>
        </div>
        <Button
          onClick={() => navigate("/councils/create?level=TRUONG")}
          className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs gap-1.5 shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Thành lập hội đồng Trường
        </Button>
      </div>

      {/* ── Tabs Navigation ── */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-4">
        <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-xl">
          <TabsTrigger value="list" className="rounded-lg text-xs font-semibold gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#21409A]" />
            Danh sách Hội đồng Trường
          </TabsTrigger>
          <TabsTrigger value="results" className="rounded-lg text-xs font-semibold gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Kết quả thẩm định chung cuộc
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-0">
          <CouncilList
            level="TRUONG"
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
            onCreateClick={() => navigate("/councils/create?level=TRUONG")}
          />
        </TabsContent>

        <TabsContent value="results" className="mt-0">
          <CouncilList
            level="TRUONG"
            statusFilter="COMPLETED"
            onCouncilClick={(id) => navigate(`/councils/${id}`)}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
