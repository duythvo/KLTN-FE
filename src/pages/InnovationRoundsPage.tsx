import { useState, useEffect } from "react";
import { NAV_GROUP, pageTitle } from "@/constants/navigation";
import { useSearchParams, useParams, useNavigate } from "react-router-dom";
import { CalendarRange, BarChart3, ListOrdered, FileSpreadsheet } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { RoundOverviewTab } from "@/features/innovationRounds/components/RoundOverviewTab";
import { RoundListTab } from "@/features/innovationRounds/components/RoundListTab";
import { RoundCreateWizard } from "@/features/innovationRounds/components/RoundCreateWizard";
import { RoundTemplatesTab } from "@/features/innovationRounds/components/RoundTemplatesTab";
import { RoundDetailModal } from "@/features/innovationRounds/components/RoundDetailModal";
import { useOptionalAuth } from "@/context/AuthContext";
import { canManageRounds } from "@/lib/roleUtils";
import type { InnovationRoundResponse } from "@/services/innovationRound.types";

/** Các tab của trang đợt sáng kiến. */
export type RoundTabId = "overview" | "list" | "create" | "templates";

const TAB_CONFIG: Record<
  RoundTabId,
  {
    title: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  overview: {
    title: pageTitle("roundsOverview"),
    //subtitle: "Bảng điều khiển thông tin đợt, dòng thời gian các giai đoạn và thống kê số liệu",
    icon: BarChart3,
  },
  list: {
    title: pageTitle("roundsList"),
    //subtitle: "Quản lý tất cả các đợt sáng kiến theo năm học, theo dõi trạng thái và tiến độ thẩm định",
    icon: ListOrdered,
  },
  create: {
    title: pageTitle("roundsCreate"),
    //subtitle: "Thiết lập thông tin đợt, quyết định ban hành, tiêu chí 100 điểm và phân chia các giai đoạn",
    icon: CalendarRange,
  },
  templates: {
    title: pageTitle("roundsTemplates"),
    //subtitle: "Thiết lập các mẫu biểu động, trường thông minh và tài liệu áp dụng cho đợt",
    icon: FileSpreadsheet,
  },
};

/** Trang quản lý đợt sáng kiến (các tab tổng quan, danh sách, tạo, biểu mẫu). */
export default function InnovationRoundsPage() {
  const canManage = canManageRounds(useOptionalAuth()?.user);
  const { subpage } = useParams<{ subpage?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Đọc tab và roundId ban đầu từ URL (hỗ trợ :subpage và ?tab=)
  const tabCandidate = (subpage || searchParams.get("tab") || "overview") as RoundTabId;
  const validTab: RoundTabId = ["overview", "list", "create", "templates"].includes(tabCandidate)
    ? tabCandidate
    : "overview";

  const [activeTab, setActiveTab] = useState<RoundTabId>(validTab);
  const [selectedRoundId, setSelectedRoundId] = useState<string>(searchParams.get("roundId") || "");

  // Trạng thái đợt đang sửa: khi sửa, chuyển sang tab "create" kèm editingRoundId
  const [editingRoundId, setEditingRoundId] = useState<string | null>(searchParams.get("editRoundId") || null);

  // Đồng bộ state khi tham số URL đổi (vd. từ dropdown của Sidebar)
  useEffect(() => {
    setActiveTab(validTab);
  }, [validTab]);

  useEffect(() => {
    const roundIdParam = searchParams.get("roundId");
    if (roundIdParam) {
      setSelectedRoundId(roundIdParam);
    }
    const editRoundIdParam = searchParams.get("editRoundId");
    if (editRoundIdParam) {
      setEditingRoundId(editRoundIdParam);
    } else if (validTab !== "create") {
      setEditingRoundId(null);
    }
  }, [searchParams, validTab]);

  // Hàm hỗ trợ chuyển giữa các tab
  const handleTabChange = (newTab: RoundTabId, roundId?: string) => {
    setActiveTab(newTab);
    if (newTab !== "create") {
      setEditingRoundId(null);
    }
    const rId = roundId || selectedRoundId;
    const q = new URLSearchParams();
    q.set("tab", newTab);
    if (rId) q.set("roundId", rId);
    navigate(`/innovation-rounds?${q.toString()}`);
  };

  const handleStartEditRound = (round: InnovationRoundResponse | string) => {
    const id = typeof round === "string" ? round : round.id;
    setEditingRoundId(id);
    setSelectedRoundId(id);
    setActiveTab("create");
    const q = new URLSearchParams();
    q.set("tab", "create");
    q.set("roundId", id);
    q.set("editRoundId", id);
    navigate(`/innovation-rounds?${q.toString()}`);
  };

  const handleCancelEdit = () => {
    setEditingRoundId(null);
    const q = new URLSearchParams();
    q.set("tab", "overview");
    if (selectedRoundId) q.set("roundId", selectedRoundId);
    navigate(`/innovation-rounds?${q.toString()}`);
    setActiveTab("overview");
  };

  const handleSelectRoundId = (roundId: string) => {
    setSelectedRoundId(roundId);
    const q = new URLSearchParams(searchParams);
    q.set("roundId", roundId);
    q.set("tab", activeTab);
    if (editingRoundId) q.set("editRoundId", editingRoundId);
    navigate(`/innovation-rounds?${q.toString()}`);
  };

  // Trạng thái hộp chi tiết đang xem (mở hộp thay vì rời khỏi danh sách)
  const [viewingDetailRoundId, setViewingDetailRoundId] = useState<string | null>(null);

  const handleViewDetail = (roundId: string) => {
    setViewingDetailRoundId(roundId);
  };

  const handleConfigureTemplates = (roundId: string) => {
    handleTabChange("templates", roundId);
  };

  const baseMeta = TAB_CONFIG[activeTab] || TAB_CONFIG.overview;
  const currentMeta = {
    ...baseMeta,
    title: activeTab === "create" && editingRoundId ? "Sửa đợt" : baseMeta.title,
  };

  // danh sách đợt cuộn theo trang (khung cố định chiều cao từng cắt mất bảng và phân trang)
  const isFixedViewportTab = false;

  return (
    <div
      className={`mx-auto max-w-7xl 2xl:max-w-[1760px] flex flex-col ${
        isFixedViewportTab ? "h-[calc(100vh-130px)] min-h-[550px] overflow-hidden" : "min-h-full overflow-visible pb-10"
      }`}
    >
      {/* ── Page Header Banner with Breadcrumb ── */}
      <PageHeader
        breadcrumbs={[{ label: NAV_GROUP.rounds }, { label: currentMeta.title }]}
        title={currentMeta.title}
        className="shrink-0 pb-3 mb-4"
      />

      {/* ── Main Tab Contents ── */}
      <div className={`flex-1 flex flex-col ${isFixedViewportTab ? "min-h-0 overflow-hidden" : "overflow-visible"}`}>
        {activeTab === "overview" && (
          <RoundOverviewTab
            selectedRoundId={selectedRoundId}
            onSelectRoundId={handleSelectRoundId}
            onNavigateToCreate={() => {
              setEditingRoundId(null);
              handleTabChange("create");
            }}
            onEditRound={canManage ? handleStartEditRound : undefined}
          />
        )}

        {activeTab === "list" && (
          <RoundListTab
            onViewDetail={handleViewDetail}
            onEditRound={canManage ? handleStartEditRound : undefined}
            onConfigureTemplates={handleConfigureTemplates}
            onCreateNew={() => {
              setEditingRoundId(null);
              handleTabChange("create");
            }}
          />
        )}

        {activeTab === "create" && !canManage && <p role="alert">Bạn không có quyền quản lý đợt sáng kiến.</p>}
        {activeTab === "create" && canManage && (
          <RoundCreateWizard
            editingRoundId={editingRoundId || undefined}
            onSuccess={(savedId) => {
              setEditingRoundId(null);
              const targetId = savedId || editingRoundId || selectedRoundId;
              if (targetId) {
                handleSelectRoundId(targetId);
              }
              handleTabChange("list", targetId);
            }}
            onCancel={handleCancelEdit}
          />
        )}

        {activeTab === "templates" && (
          <RoundTemplatesTab
            selectedRoundId={selectedRoundId}
            onSelectRoundId={handleSelectRoundId}
            onNavigateToWizard={() => handleTabChange("create")}
          />
        )}
      </div>

      {/* ── Round Detail Modal (Dialog containing full round info) ── */}
      <RoundDetailModal
        roundId={viewingDetailRoundId}
        isOpen={!!viewingDetailRoundId}
        onClose={() => setViewingDetailRoundId(null)}
        onEdit={
          canManage
            ? (round) => {
                setViewingDetailRoundId(null);
                handleStartEditRound(round);
              }
            : undefined
        }
        onConfigureTemplates={(roundId) => {
          setViewingDetailRoundId(null);
          handleConfigureTemplates(roundId);
        }}
      />
    </div>
  );
}
