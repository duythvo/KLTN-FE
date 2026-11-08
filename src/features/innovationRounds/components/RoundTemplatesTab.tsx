import { useState, useMemo, useEffect } from "react";
import { isCompiledEngine } from "@/services/formTemplate.types";
import { useNavigate } from "react-router-dom";
import {
  FileSpreadsheet,
  Plus,
  BookOpen,
  FileText,
  Upload,
  CheckCircle2,
  Info,
  Eye,
  Trash2,
  Edit,
  AlertTriangle,
  FolderOpen,
  FileUp,
  Loader2,
  History,
  Copy,
  Star,
  Check,
  Search,
  Layers,
  ArrowRight,
  Filter,
  Building2,
  User,
  Calendar,
  ClipboardCheck,
  ListChecks,
} from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { useInnovationRounds } from "../hooks/useInnovationRounds";
import {
  useFormTemplates,
  useDeleteTemplate,
  useLibraryTemplates,
  useToggleLibraryTemplate,
  useCloneTemplateToRound,
  useCloneTemplate,
} from "@/features/formTemplates/hooks/useFormTemplates";
import { formTemplateApi } from "@/features/formTemplates/api";
import { TemplatePreviewDialog } from "@/features/formTemplates/components/TemplatePreviewDialog";
import { TemplateTestFormDialog } from "@/features/formTemplates/components/TemplateTestFormDialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { FormTemplateListResponse } from "@/services/formTemplate.types";

// ── 5 Predefined Standard Template Types & Themes ────────────────────────────

export interface StandardTemplateDef {
  code: string;
  name: string;
  description: string;
  defaultTargetAudience: string;
  suggestedPlaceholders: string[];
}

export const normalizeAudience = (str?: string) =>
  str ? str.replace(/\s*\/\s*/g, "/").trim().toLowerCase() : "";

export const formatTemplateDate = (dateString?: string, fallback: string = "Chưa cấu hình") => {
  if (!dateString) return fallback;
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return fallback;
    return format(d, "dd/MM/yyyy");
  } catch {
    return fallback;
  }
};

export const STANDARD_TEMPLATE_TYPES: StandardTemplateDef[] = [
  {
    code: "MAU_1",
    name: "Mẫu 1 - Đề nghị xét công nhận sáng kiến",
    description: "Đơn của cá nhân hoặc nhóm tác giả gửi Hội đồng sáng kiến đơn vị đề nghị xét công nhận.",
    defaultTargetAudience: "Viên chức/Người lao động",
    suggestedPlaceholders: [
      "[kinh_gui]",
      "[ho_va_ten_tac_gia]",
      "[don_vi_cong_tac]",
      "[chuc_danh]",
      "[ten_sang_kien]",
      "[linh_vuc_ap_dung]",
      "[tinh_moi_tom_tat]",
      "[hieu_qua_ap_dung]",
      "[cam_ket_tac_gia]",
      "[ngay_nop_don]",
      "[chu_ky_so]",
    ],
  },
  {
    code: "MAU_2",
    name: "Mẫu 2 - Báo cáo mô tả sáng kiến",
    description: "Thuyết minh chi tiết tình trạng giải pháp cũ, bản chất giải pháp mới, tính sáng tạo và khả năng áp dụng.",
    defaultTargetAudience: "Viên chức/Người lao động",
    suggestedPlaceholders: [
      "[ten_sang_kien]",
      "[linh_vuc]",
      "[tac_gia_chinh]",
      "[dong_tac_gia]",
      "[tinh_trang_giai_phap_cu]",
      "[muc_dich_giai_phap]",
      "[ban_chat_giai_phap]",
      "[tinh_moi_sang_tao]",
      "[kha_nang_ap_dung]",
      "[hieu_qua_kinh_te]",
      "[hieu_qua_xa_hoi]",
      "[tai_lieu_dinh_kem]",
      "[ngay_bao_cao]",
      "[chu_ky_so]",
    ],
  },
  {
    code: "MAU_3",
    name: "Mẫu 3 - Biên bản họp đơn vị đánh giá sáng kiến",
    description: "Biên bản họp Hội đồng/Ban đánh giá sáng kiến cấp đơn vị/Khoa/Viện thẩm định sáng kiến.",
    defaultTargetAudience: "Đơn vị/Khoa/Viện",
    suggestedPlaceholders: [
      "[ten_don_vi]",
      "[thoi_gian_hop]",
      "[dia_diem_hop]",
      "[chu_tri_hop]",
      "[thu_ky_hop]",
      "[thanh_vien_tham_du]",
      "[tong_so_sang_kien]",
      "[ket_qua_danh_gia_bang]",
      "[y_kien_thao_luan]",
      "[ket_luan_cuoc_hop]",
      "[chu_ky_thu_ky]",
      "[chu_ky_truong_don_vi]",
      "[ngay_lap_bien_ban]",
    ],
  },
  {
    code: "MAU_4",
    name: "Mẫu 4 - Tổng hợp đề nghị công nhận sáng kiến",
    description: "Bảng tổng hợp danh sách các sáng kiến đủ điều kiện đề nghị Hội đồng sáng kiến cấp Trường công nhận.",
    defaultTargetAudience: "Đơn vị/Khoa/Viện",
    suggestedPlaceholders: [
      "[kinh_gui]",
      "[ten_don_vi]",
      "[nam_hoc]",
      "[danh_sach_de_nghi_bang]",
      "[chu_ky_truong_don_vi]",
    ],
  },
  {
    code: "MAU_5",
    name: "Mẫu 5 - Tổng hợp có chấm điểm",
    description: "Bảng tổng hợp kết quả đánh giá, chấm điểm sáng kiến của Hội đồng đơn vị/Khoa/Viện.",
    defaultTargetAudience: "Đơn vị/Khoa/Viện",
    suggestedPlaceholders: [
      "[kinh_gui]",
      "[ten_don_vi]",
      "[nam_hoc]",
      "[danh_sach_cham_diem_bang]",
      "[chu_ky_truong_don_vi]",
    ],
  },
];

export const STANDARD_TEMPLATE_CONFIG: Record<
  string,
  {
    border: string;
    bg: string;
    badgeBg: string;
    badgeText: string;
    accentText: string;
    btnClass: string;
    iconBg: string;
    iconColor: string;
    icon: any;
  }
> = {
  MAU_1: {
    border: "border-blue-200 hover:border-blue-400",
    bg: "bg-blue-50/40",
    badgeBg: "bg-blue-100",
    badgeText: "text-blue-800",
    accentText: "text-blue-700",
    btnClass: "bg-[#2563eb] hover:bg-[#1d4ed8] text-white",
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
    icon: FileText,
  },
  MAU_2: {
    border: "border-emerald-200 hover:border-emerald-400",
    bg: "bg-emerald-50/40",
    badgeBg: "bg-emerald-100",
    badgeText: "text-emerald-800",
    accentText: "text-emerald-700",
    btnClass: "bg-[#16a34a] hover:bg-[#15803d] text-white",
    iconBg: "bg-emerald-100",
    iconColor: "text-emerald-600",
    icon: FileText,
  },
  MAU_3: {
    border: "border-amber-200 hover:border-amber-400",
    bg: "bg-amber-50/40",
    badgeBg: "bg-amber-100",
    badgeText: "text-amber-800",
    accentText: "text-amber-700",
    btnClass: "bg-[#eab308] hover:bg-[#ca8a04] text-white",
    iconBg: "bg-amber-100",
    iconColor: "text-amber-600",
    icon: ListChecks,
  },
  MAU_4: {
    border: "border-rose-200 hover:border-rose-400",
    bg: "bg-rose-50/40",
    badgeBg: "bg-rose-100",
    badgeText: "text-rose-800",
    accentText: "text-rose-700",
    btnClass: "bg-[#dc2626] hover:bg-[#b91c1c] text-white",
    iconBg: "bg-rose-100",
    iconColor: "text-rose-600",
    icon: FileSpreadsheet,
  },
  MAU_5: {
    border: "border-purple-200 hover:border-purple-400",
    bg: "bg-purple-50/40",
    badgeBg: "bg-purple-100",
    badgeText: "text-purple-800",
    accentText: "text-purple-700",
    btnClass: "bg-[#7c3aed] hover:bg-[#6d28d9] text-white",
    iconBg: "bg-purple-100",
    iconColor: "text-purple-600",
    icon: ClipboardCheck,
  },
};

export const TARGET_AUDIENCE_OPTIONS = [
  "Viên chức/Người lao động",
  "Đơn vị/Khoa/Viện",
  "Phòng QLKH & HTQT",
  "Giảng viên",
  "Sinh viên",
];

interface RoundTemplatesTabProps {
  selectedRoundId?: string;
  onSelectRoundId: (id: string) => void;
  onNavigateToWizard?: () => void;
}

export function RoundTemplatesTab({
  selectedRoundId,
  onSelectRoundId,
}: RoundTemplatesTabProps) {
  const navigate = useNavigate();

  // Mode: "library" (Thư viện mẫu hệ thống - không cần chọn đợt) hoặc "round" (Cấu hình mẫu cho đợt cụ thể)
  const [viewMode, setViewMode] = useState<"library" | "round">(() => {
    return selectedRoundId ? "round" : "library";
  });

  // Sync viewMode when selectedRoundId changes from external trigger
  useEffect(() => {
    if (selectedRoundId) {
      setViewMode("round");
    }
  }, [selectedRoundId]);

  // Tự động tải lại danh sách mẫu khi vào tab hoặc thay đổi viewMode
  useEffect(() => {
    void refetchLibrary();
    if (selectedRoundId) {
      void refetchRoundTemplates();
    }
  }, [viewMode, selectedRoundId]);

  // Queries
  const { rounds, isLoading: loadingRounds } = useInnovationRounds({ size: 100 });
  const draftRounds = useMemo(
    () => rounds.filter((r) => r.innovationRoundStatus === "DRAFT"),
    [rounds]
  );

  const activeRound = useMemo(() => {
    return rounds.find((r) => r.id === selectedRoundId);
  }, [rounds, selectedRoundId]);

  const isDraftRound = activeRound?.innovationRoundStatus === "DRAFT";

  const {
    data: templates = [],
    isLoading: loadingTemplates,
    refetch: refetchRoundTemplates,
  } = useFormTemplates(selectedRoundId || "");

  const {
    data: libraryTemplates = [],
    isLoading: loadingLibrary,
    refetch: refetchLibrary,
  } = useLibraryTemplates();

  const { mutate: deleteTemplate } = useDeleteTemplate();
  const { mutate: toggleLibrary } = useToggleLibraryTemplate();
  const { mutate: cloneTemplateToRound, isPending: isCloning } = useCloneTemplateToRound();
  const { mutate: cloneTemplate, isPending: isDuplicating } = useCloneTemplate();

  // Modals state
  const [showLibraryModal, setShowLibraryModal] = useState(false);
  const [showInheritModal, setShowInheritModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(null);
  const [testFormTemplate, setTestFormTemplate] = useState<{ id: string; name: string } | null>(null);

  // Apply to Round modal state (khi ở Thư viện bấm "Áp dụng vào đợt")
  const [applyModalTemplate, setApplyModalTemplate] = useState<FormTemplateListResponse | null>(null);
  const [targetRoundIdForApply, setTargetRoundIdForApply] = useState<string>("");

  // Clear fields modal state
  const queryClient = useQueryClient();
  const [clearFieldsConfirmTemplate, setClearFieldsConfirmTemplate] = useState<FormTemplateListResponse | null>(null);
  const [isClearingFields, setIsClearingFields] = useState(false);

  const handleClearFields = async () => {
    if (!clearFieldsConfirmTemplate) return;
    setIsClearingFields(true);
    try {
      if (isCompiledEngine(clearFieldsConfirmTemplate.engineVersion)) {
        try {
          await formTemplateApi.clearAllRunFields(clearFieldsConfirmTemplate.id);
        } catch {
          await formTemplateApi.delete(clearFieldsConfirmTemplate.id);
        }
      } else {
        await formTemplateApi.clearAllRunFields(clearFieldsConfirmTemplate.id);
      }
      queryClient.invalidateQueries({ queryKey: ["run-fields"] });
      queryClient.invalidateQueries({ queryKey: ["preview-runs"] });
      queryClient.invalidateQueries({ queryKey: ["form-templates"] });
      queryClient.invalidateQueries({ queryKey: ["form-templates-library"] });
      await Promise.all([refetchLibrary(), refetchRoundTemplates()]);
      toast.success(
        `Đã xóa cấu hình và file mẫu "${clearFieldsConfirmTemplate.name}". Vui lòng tải file mới để cấu hình lại!`
      );
      setClearFieldsConfirmTemplate(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Không thể xóa cấu hình biểu mẫu");
    } finally {
      setIsClearingFields(false);
    }
  };

  // useEffect để tải lại và reset giao diện khi danh sách mẫu thay đổi
  useEffect(() => {
    if (
      previewTemplateId &&
      !libraryTemplates.some((t) => t.id === previewTemplateId) &&
      !templates.some((t) => t.id === previewTemplateId)
    ) {
      setPreviewTemplateId(null);
    }
    if (
      testFormTemplate &&
      !libraryTemplates.some((t) => t.id === testFormTemplate.id) &&
      !templates.some((t) => t.id === testFormTemplate.id)
    ) {
      setTestFormTemplate(null);
    }
    if (applyModalTemplate && !libraryTemplates.some((t) => t.id === applyModalTemplate.id)) {
      setApplyModalTemplate(null);
    }
  }, [libraryTemplates, templates, previewTemplateId, testFormTemplate, applyModalTemplate]);

  // Inherit modal state
  const [selectedSourceRoundId, setSelectedSourceRoundId] = useState<string>("");
  const { data: sourceRoundTemplates = [], isLoading: loadingSourceTemplates } = useFormTemplates(
    selectedSourceRoundId || ""
  );

  // Upload modal fields
  const [uploadTargetMode, setUploadTargetMode] = useState<"LIBRARY" | "ROUND">("LIBRARY");
  const [selectedTemplateType, setSelectedTemplateType] = useState<string>(
    STANDARD_TEMPLATE_TYPES[0].code
  );
  const [selectedAudience, setSelectedAudience] = useState<string>(
    TARGET_AUDIENCE_OPTIONS[0]
  );
  const [customAudienceInput, setCustomAudienceInput] = useState<string>("");
  const [customTemplateName, setCustomTemplateName] = useState<string>("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // Filters
  const [libraryAudienceFilter, setLibraryAudienceFilter] = useState<string>("ALL");
  const [librarySearchKeyword, setLibrarySearchKeyword] = useState<string>("");

  // Open upload modal with appropriate defaults
  const handleOpenUploadModal = (target: "LIBRARY" | "ROUND", templateType?: string) => {
    setUploadTargetMode(target);
    const def = STANDARD_TEMPLATE_TYPES.find((t) => t.code === templateType) || STANDARD_TEMPLATE_TYPES[0];
    setSelectedTemplateType(def.code);
    setSelectedAudience(def.defaultTargetAudience);
    setCustomAudienceInput("");
    setCustomTemplateName(def.name);
    setUploadFile(null);
    setShowUploadModal(true);
  };

  // Handle template upload
  const handleUploadSubmit = () => {
    const isTargetRound = uploadTargetMode === "ROUND";

    if (isTargetRound) {
      if (!selectedRoundId) {
        toast.error("Vui lòng chọn đợt sáng kiến trước khi tải mẫu cho đợt!");
        return;
      }
      if (!isDraftRound) {
        toast.error("Chỉ có thể tải mẫu vào đợt sáng kiến đang ở trạng thái Bản nháp (DRAFT).");
        return;
      }
    }

    const templateDef = STANDARD_TEMPLATE_TYPES.find((t) => t.code === selectedTemplateType);
    const finalName = customTemplateName.trim() || templateDef?.name || "Biểu mẫu mới";
    const finalAudience =
      selectedAudience === "CUSTOM"
        ? (customAudienceInput.trim() || "Chung")
        : selectedAudience;

    if (!uploadFile) {
      toast.error("Vui lòng chọn file Word (.docx) biểu mẫu");
      return;
    }

    navigate("/templates/new", { state: {
        innovationRoundId: isTargetRound ? selectedRoundId : undefined,
        name: finalName,
        file: uploadFile,
        templateType: selectedTemplateType,
        targetAudience: finalAudience,
      } });
    setShowUploadModal(false);
  };

  // Handle clone a template into current round
  const handleCloneTemplateToActiveRound = (sourceTemplateId: string, templateName: string) => {
    if (!selectedRoundId) {
      toast.error("Vui lòng chọn đợt sáng kiến trước");
      return;
    }
    if (!isDraftRound) {
      toast.error("Chỉ có thể sao chép mẫu vào đợt đang ở trạng thái Bản nháp (DRAFT).");
      return;
    }
    cloneTemplateToRound(
      { templateId: sourceTemplateId, targetRoundId: selectedRoundId },
      {
        onSuccess: () => {
          toast.success(`Đã sao chép biểu mẫu "${templateName}" vào đợt thành công!`);
          refetchRoundTemplates();
          refetchLibrary();
        },
        onError: () => {
          toast.error("Không thể sao chép biểu mẫu vào đợt");
        },
      }
    );
  };

  // Handle use template from Library modal
  const handleUseTemplate = (std: StandardTemplateDef, matchingLibTpl?: FormTemplateListResponse) => {
    if (selectedRoundId) {
      if (!isDraftRound) {
        toast.warning("Chỉ đợt ở trạng thái Bản nháp (DRAFT) mới có thể thêm biểu mẫu.");
        return;
      }
      if (matchingLibTpl) {
        handleCloneTemplateToActiveRound(matchingLibTpl.id, matchingLibTpl.name);
        setShowLibraryModal(false);
      } else {
        setShowLibraryModal(false);
        handleOpenUploadModal("ROUND", std.code);
      }
    } else {
      if (matchingLibTpl) {
        if (draftRounds.length > 0) {
          setApplyModalTemplate(matchingLibTpl);
          setTargetRoundIdForApply(draftRounds[0]?.id || "");
          setShowLibraryModal(false);
        } else {
          setShowLibraryModal(false);
          navigate(`/templates/${matchingLibTpl.id}/visual-editor`);
        }
      } else {
        setShowLibraryModal(false);
        handleOpenUploadModal("LIBRARY", std.code);
      }
    }
  };

  // Handle apply library template to a selected round from Library view
  const handleConfirmApplyToRound = () => {
    if (!applyModalTemplate || !targetRoundIdForApply) {
      toast.error("Vui lòng chọn đợt sáng kiến đích");
      return;
    }
    const targetRound = rounds.find((r) => r.id === targetRoundIdForApply);
    if (targetRound?.innovationRoundStatus !== "DRAFT") {
      toast.error("Chỉ đợt ở trạng thái Bản nháp (DRAFT) mới có thể áp dụng biểu mẫu");
      return;
    }

    cloneTemplateToRound(
      { templateId: applyModalTemplate.id, targetRoundId: targetRoundIdForApply },
      {
        onSuccess: (res) => {
          toast.success(`Đã áp dụng mẫu "${applyModalTemplate.name}" vào đợt "${targetRound.name}"!`);
          setApplyModalTemplate(null);
          onSelectRoundId(targetRoundIdForApply);
          setViewMode("round");
          refetchRoundTemplates();
          refetchLibrary();
          if (res.data.result?.id) {
            toast.info("Bạn có thể tùy biến các trường biến cho riêng đợt này.", {
              action: {
                label: "Cấu hình biến ngay",
                onClick: () => navigate(`/templates/${res.data.result.id}/visual-editor`),
              },
            });
          }
        },
        onError: () => {
          toast.error("Áp dụng biểu mẫu vào đợt thất bại");
        },
      }
    );
  };

  // Duplicate a template within the library
  const handleDuplicateInLibrary = (template: FormTemplateListResponse) => {
    cloneTemplate(
      { templateId: template.id, targetRoundId: null },
      {
        onSuccess: () => {
          toast.success(`Đã tạo bản sao biểu mẫu "${template.name}" trong Thư viện!`);
          refetchLibrary();
        },
        onError: () => toast.error("Không thể nhân bản biểu mẫu"),
      }
    );
  };

  // Handle clone all templates from source round
  const handleCloneAllTemplates = async () => {
    if (!selectedRoundId || !sourceRoundTemplates.length) return;
    if (!isDraftRound) {
      toast.error("Chỉ có thể kế thừa mẫu vào đợt đang ở trạng thái Bản nháp (DRAFT).");
      return;
    }
    let successCount = 0;
    for (const t of sourceRoundTemplates) {
      try {
        await formTemplateApi.cloneToRound(t.id, selectedRoundId);
        successCount++;
      } catch (e) {
        console.error("Clone error:", e);
      }
    }
    toast.success(`Đã sao chép thành công ${successCount}/${sourceRoundTemplates.length} biểu mẫu!`);
    refetchRoundTemplates();
    setShowInheritModal(false);
  };

  // Filtered library templates
  const filteredLibraryTemplates = useMemo(() => {
    return libraryTemplates.filter((t) => {
      const matchAudience =
        libraryAudienceFilter === "ALL" ||
        normalizeAudience(t.targetAudience).includes(normalizeAudience(libraryAudienceFilter)) ||
        normalizeAudience(libraryAudienceFilter).includes(normalizeAudience(t.targetAudience));
      const matchKeyword =
        !librarySearchKeyword.trim() ||
        t.name.toLowerCase().includes(librarySearchKeyword.toLowerCase()) ||
        (t.templateType && t.templateType.toLowerCase().includes(librarySearchKeyword.toLowerCase()));
      return matchAudience && matchKeyword;
    });
  }, [libraryTemplates, libraryAudienceFilter, librarySearchKeyword]);

  return (
    <div className="space-y-4">
      {/* ── Mode Switcher & Navigation Header ── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-[#21409A]" />
              Quản lý & Cấu hình Biểu mẫu Sáng kiến
            </h2>
          </div>

          {/* Segmented Control Buttons - shrink-0, nowrap to prevent word break */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 shrink-0 flex-nowrap">
            <button
              type="button"
              onClick={() => setViewMode("library")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0",
                viewMode === "library"
                  ? "bg-white text-[#21409A] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">Thư viện mẫu hệ thống</span>
              <Badge variant="secondary" className="text-[10px] py-0 px-1.5 bg-blue-50 text-[#21409A] font-medium shrink-0">
                {libraryTemplates.length}
              </Badge>
            </button>

            <button
              type="button"
              onClick={() => setViewMode("round")}
              className={cn(
                "flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0",
                viewMode === "round"
                  ? "bg-white text-[#21409A] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Layers className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">Biểu mẫu theo Đợt sáng kiến</span>
              {selectedRoundId && (
                <Badge variant="secondary" className="text-[10px] py-0 px-1.5 bg-blue-50 text-[#21409A] font-medium shrink-0">
                  {templates.length}
                </Badge>
              )}
            </button>
          </div>
        </div>

        {/* ── Sub-bar depending on View Mode ── */}
        {viewMode === "library" ? (
          /* Sub-bar for Library Mode: Search, Audience Filters & Upload Button */
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between pt-1">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              {/* Search box */}
              <div className="relative min-w-[220px] max-w-xs">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                <Input
                  value={librarySearchKeyword}
                  onChange={(e) => setLibrarySearchKeyword(e.target.value)}
                  placeholder="Tìm theo tên hoặc mã mẫu..."
                  className="h-8 pl-8 text-xs bg-gray-50 border-gray-200"
                />
              </div>

              {/* Filter pills */}
              <div className="flex flex-wrap items-center gap-1">
                {["ALL", ...TARGET_AUDIENCE_OPTIONS].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setLibraryAudienceFilter(opt)}
                    className={cn(
                      "px-2.5 py-1 text-[11px] rounded-lg border transition-colors cursor-pointer",
                      libraryAudienceFilter === opt
                        ? "bg-[#21409A] text-white border-[#21409A] font-semibold"
                        : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                    )}
                  >
                    {opt === "ALL" ? "Tất cả đối tượng" : opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Upload directly to Library */}
            <div className="flex items-center gap-2">
              <Button
                onClick={() => handleOpenUploadModal("LIBRARY")}
                size="sm"
                className="bg-[#21409A] hover:bg-[#21409A]/90 text-white font-medium text-xs h-8 gap-1.5 shadow-2xs whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                Tải mẫu mới vào Thư viện (.docx)
              </Button>
            </div>
          </div>
        ) : (
          /* Sub-bar for Round Mode: Select Round, Round Status & Actions */
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between pt-1">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-gray-700 whitespace-nowrap">
                  Đợt sáng kiến:
                </label>
                <Select
                  value={selectedRoundId || ""}
                  onValueChange={(val) => onSelectRoundId(val)}
                >
                  <SelectTrigger className="h-8.5 min-w-[280px] bg-gray-50 font-medium text-gray-900 border-gray-300 text-xs">
                    <SelectValue
                      placeholder={
                        loadingRounds ? "Đang tải danh sách..." : "Chọn đợt sáng kiến để cấu hình mẫu"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {rounds.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        <span className="font-semibold text-gray-900 text-xs">{r.name}</span>
                        {r.innovationRoundStatus === "DRAFT" ? (
                          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-bold text-amber-800">
                            Bản nháp
                          </span>
                        ) : (
                          <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.2 text-[10px] font-bold text-blue-800">
                            {r.innovationRoundStatus}
                          </span>
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Status Badge */}
              {activeRound && (
                <div>
                  {isDraftRound ? (
                    <Badge className="bg-emerald-50 text-emerald-800 border-emerald-300 text-[11px] gap-1 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      Cho phép cấu hình & tùy biến (Bản nháp)
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-gray-100 text-gray-700 border-gray-300 text-[11px] gap-1 whitespace-nowrap shrink-0">
                      <Info className="h-3 w-3 text-gray-500 shrink-0" />
                      Chỉ đọc (Đợt đã kích hoạt mở)
                    </Badge>
                  )}
                </div>
              )}
            </div>

            {/* Action buttons for Round */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!selectedRoundId) {
                    toast.error("Vui lòng chọn đợt sáng kiến trước");
                    return;
                  }
                  if (!isDraftRound) {
                    toast.warning("Chỉ đợt ở trạng thái Bản nháp (DRAFT) mới có thể thêm biểu mẫu.");
                  }
                  setShowLibraryModal(true);
                }}
                disabled={!selectedRoundId || !isDraftRound}
                className="gap-1.5 border-[#21409A]/30 text-[#21409A] hover:bg-blue-50 font-medium text-xs h-8 whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                Chọn từ Thư viện mẫu
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!selectedRoundId) {
                    toast.error("Vui lòng chọn đợt sáng kiến trước");
                    return;
                  }
                  if (!isDraftRound) {
                    toast.warning("Chỉ đợt ở trạng thái Bản nháp (DRAFT) mới có thể kế thừa biểu mẫu.");
                  }
                  setShowInheritModal(true);
                }}
                disabled={!selectedRoundId || !isDraftRound}
                className="gap-1.5 border-emerald-300 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-100 font-medium text-xs h-8 whitespace-nowrap shrink-0"
              >
                <History className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                Kế thừa từ đợt trước
              </Button>

              <Button
                size="sm"
                onClick={() => {
                  if (!selectedRoundId) {
                    toast.error("Vui lòng chọn đợt sáng kiến trước");
                    return;
                  }
                  if (!isDraftRound) {
                    toast.error("Đợt này không ở trạng thái Bản nháp, không thể tải mẫu mới.");
                    return;
                  }
                  handleOpenUploadModal("ROUND");
                }}
                disabled={!selectedRoundId || !isDraftRound}
                className="bg-[#21409A] hover:bg-[#21409A]/90 text-white font-medium text-xs h-8 gap-1.5 shadow-2xs whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                Tải mẫu riêng cho đợt này (.docx)
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* ── 1. GIAO DIỆN CHẾ ĐỘ 1: THƯ VIỆN MẪU HỆ THỐNG (KHÔNG CẦN CHỌN ĐỢT) ────── */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {viewMode === "library" && (
        <div className="space-y-4">
          {/* Section: 5 Mẫu biểu chuẩn quy định IUH */}
          <div className="rounded-2xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#21409A]" />
                  Danh mục 5 Biểu mẫu chuẩn theo quy định IUH
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Các mẫu chuẩn ban hành theo Quy định hoạt động sáng kiến IUH (Mẫu 1 đến Mẫu 5). Quản trị viên có thể cấu hình biến hoặc tải lên bản cập nhật.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {STANDARD_TEMPLATE_TYPES.map((std) => {
                const theme = STANDARD_TEMPLATE_CONFIG[std.code] || STANDARD_TEMPLATE_CONFIG.MAU_1;
                const matchedInLib = libraryTemplates.find((lt) => {
                  const tType = (lt.templateType || "").trim().toUpperCase();
                  const sCode = std.code.trim().toUpperCase();
                  const sNum = std.code.replace("MAU_", "").trim();
                  const nameLower = lt.name.toLowerCase();
                  return (
                    tType === sCode ||
                    tType === `MAU_${sNum}` ||
                    tType === `MAU${sNum}` ||
                    nameLower.includes(`mẫu ${sNum}`) ||
                    nameLower.includes(`mau_${sNum}`) ||
                    nameLower.includes(std.name.toLowerCase())
                  );
                });
                const IconComp = theme.icon || FileText;
                // 3 thông tin Ngày, Số trường, và Dành cho đối tượng nào lấy hoàn toàn từ biểu mẫu do người dùng tạo ra
                const targetAudience = matchedInLib?.targetAudience || std.defaultTargetAudience;
                const isIndividual =
                  targetAudience.toLowerCase().includes("viên chức") ||
                  targetAudience.toLowerCase().includes("người lao động") ||
                  targetAudience.toLowerCase().includes("cá nhân") ||
                  targetAudience.toLowerCase().includes("sinh viên");

                const dateStr = matchedInLib?.createdAt
                  ? formatTemplateDate(matchedInLib.createdAt)
                  : "Chưa cấu hình";

                const fieldCountText = matchedInLib
                  ? `${matchedInLib.fieldCount ?? 0} trường`
                  : "0 trường";

                return (
                  <div
                    key={std.code}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-4.5 rounded-xl border border-gray-100 bg-white hover:border-gray-200 hover:shadow-xs transition-all gap-4"
                  >
                    {/* Left: Round Pastel Icon + Title + Metadata Row (Exactly like Image 2) */}
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className={cn("w-12 h-12 rounded-full flex items-center justify-center shrink-0", theme.iconBg)}>
                        <IconComp className={cn("h-6 w-6", theme.iconColor)} />
                      </div>

                      <div className="min-w-0 space-y-1">
                        <h4 className="text-sm sm:text-base font-bold text-gray-900 leading-snug">
                          {matchedInLib?.name || std.name}
                        </h4>

                        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-gray-500">
                          <span className="flex items-center gap-1.5 font-medium text-gray-600">
                            {isIndividual ? (
                              <User className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            ) : (
                              <Building2 className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            )}
                            {targetAudience}
                          </span>
                          <span className="flex items-center gap-1.5 text-gray-500">
                            <Calendar className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            {dateStr}
                          </span>
                          <span className="flex items-center gap-1.5 text-gray-500 font-medium">
                            <Layers className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            {fieldCountText}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Action buttons */}
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {matchedInLib ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/templates/${matchedInLib.id}/visual-editor`)}
                            className="h-8.5 px-3 text-xs text-[#21409A] border-blue-200 hover:bg-blue-50 font-medium gap-1.5 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                            title="Mở trình soạn thảo trực quan để thêm/sửa biến"
                          >
                            <Edit className="h-3.5 w-3.5 shrink-0" />
                            Cấu hình biến
                          </Button>

                          <Button
                            size="sm"
                            onClick={() => {
                              setApplyModalTemplate(matchedInLib);
                              setTargetRoundIdForApply(draftRounds[0]?.id || "");
                            }}
                            className={cn(
                              "text-white font-medium text-xs gap-1.5 h-8.5 px-3.5 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer",
                              theme.btnClass
                            )}
                            title="Sao chép mẫu này vào một đợt sáng kiến"
                          >
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                            Áp dụng vào đợt
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/templates/${matchedInLib.id}/test-form`)}
                            className="h-8.5 px-2.5 text-xs text-slate-700 border-slate-200 bg-white hover:bg-slate-50 font-medium gap-1.5 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                            title="Mở form thử nghiệm điền dữ liệu"
                          >
                            <FileText className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                            Thử form
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDuplicateInLibrary(matchedInLib)}
                            disabled={isDuplicating}
                            className="h-8.5 w-8.5 p-0 text-slate-600 hover:text-slate-900 border-slate-200 hover:bg-slate-50 shrink-0 shadow-2xs cursor-pointer"
                            title="Tạo bản sao mẫu này trong thư viện"
                          >
                            <Copy className="h-3.5 w-3.5 shrink-0" />
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setPreviewTemplateId(matchedInLib.id)}
                            className="h-8.5 w-8.5 p-0 text-slate-600 hover:text-slate-900 border-slate-200 hover:bg-slate-50 shrink-0 shadow-2xs cursor-pointer"
                            title="Xem trước mẫu Word"
                          >
                            <Eye className="h-3.5 w-3.5 shrink-0" />
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setClearFieldsConfirmTemplate(matchedInLib)}
                            className="h-8.5 w-8.5 p-0 text-rose-600 border-rose-200 hover:bg-rose-50 hover:border-rose-300 shrink-0 shadow-2xs cursor-pointer"
                            title="Xóa tất cả các cấu hình biến đã gán trên mẫu này"
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" />
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenUploadModal("LIBRARY", std.code)}
                          className="h-9 px-4 text-xs font-semibold gap-2 text-[#21409A] border-[#21409A]/30 hover:bg-blue-50 hover:border-[#21409A] whitespace-nowrap shrink-0 shadow-2xs cursor-pointer rounded-lg"
                        >
                          <Upload className="h-4 w-4 shrink-0 text-[#21409A]" />
                          <span>Tải lên file Word</span>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section: Tất cả các mẫu đã tải trong Thư viện (Bao gồm mẫu tùy biến) */}
          <div className="rounded-2xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                  Toàn bộ biểu mẫu trong Thư viện hệ thống ({filteredLibraryTemplates.length})
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Các mẫu đã được lưu vào thư viện, sẵn sàng để tái sử dụng và tùy biến cho các đợt sáng kiến khác nhau
                </p>
              </div>
            </div>

            {loadingLibrary ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-40 rounded-xl bg-gray-100 animate-pulse" />
                ))}
              </div>
            ) : filteredLibraryTemplates.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-gray-200">
                <FolderOpen className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                <p className="text-xs font-semibold text-gray-700">Chưa có biểu mẫu nào phù hợp bộ lọc</p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Bạn có thể tải file .docx lên để tạo mẫu mới cho thư viện.
                </p>
                <Button
                  size="sm"
                  onClick={() => handleOpenUploadModal("LIBRARY")}
                  className="mt-3 text-xs bg-[#21409A] text-white"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Tải mẫu mới vào Thư viện
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredLibraryTemplates.map((tpl) => (
                  <Card
                    key={tpl.id}
                    className="border border-gray-200/90 hover:border-blue-300 transition-all shadow-2xs flex flex-col justify-between"
                  >
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            {tpl.templateType && (
                              <Badge variant="outline" className="text-[10px] font-mono font-bold bg-blue-50 text-[#21409A]">
                                {tpl.templateType}
                              </Badge>
                            )}
                            {tpl.targetAudience && (
                              <span className="text-[10px] text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded font-medium truncate">
                                {tpl.targetAudience}
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-xs sm:text-sm text-gray-900 line-clamp-2">
                            {tpl.name}
                          </h4>
                        </div>
                        <Badge variant="secondary" className="text-[10px] bg-amber-50 text-amber-800 border-amber-200 shrink-0">
                          Thư viện
                        </Badge>
                      </div>

                      <div className="text-[11px] text-gray-500 space-y-1">
                        <p className="truncate">File: <span className="font-mono text-gray-700">{tpl.originalFileName || "template.docx"}</span></p>
                        <p className="flex items-center justify-between font-medium">
                          <span>Số trường biến:</span>
                          <span className="text-[#21409A] font-bold font-mono">{tpl.fieldCount ?? 0} biến</span>
                        </p>
                      </div>

                      {/* Action buttons on card */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-gray-100">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/templates/${tpl.id}/visual-editor`)}
                          className="h-7.5 px-2.5 text-xs text-[#21409A] border-blue-200 hover:bg-blue-50 font-medium gap-1 whitespace-nowrap shrink-0"
                        >
                          <Edit className="h-3 w-3 shrink-0" />
                          Cấu hình biến
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/templates/${tpl.id}/test-form`)}
                          className="h-7.5 px-2 text-xs text-slate-700 border-slate-200 bg-white hover:bg-slate-50 font-medium gap-1 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                          title="Mở form thử nghiệm điền dữ liệu"
                        >
                          <FileText className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          Thử form
                        </Button>

                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setClearFieldsConfirmTemplate(tpl)}
                          className="h-7.5 w-7.5 p-0 text-rose-600 border-rose-200 hover:bg-rose-50 hover:border-rose-300 shrink-0 shadow-2xs cursor-pointer"
                          title="Xóa tất cả các cấu hình biến đã gán trên mẫu này"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (confirm(`Xóa biểu mẫu "${tpl.name}" khỏi thư viện?`)) {
                              deleteTemplate(tpl.id, {
                                onSuccess: () => {
                                  toast.success("Đã xóa biểu mẫu khỏi thư viện");
                                  refetchLibrary();
                                },
                                onError: () => toast.error("Xóa thất bại"),
                              });
                            }
                          }}
                          className="h-7.5 w-7.5 text-gray-400 hover:text-red-600 ml-auto"
                          title="Xóa mẫu"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* ── 2. GIAO DIỆN CHẾ ĐỘ 2: BIỂU MẪU THEO ĐỢT SÁNG KIẾN ───────────────────── */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {viewMode === "round" && (
        <div className="space-y-4">
          {/* Warning Banner if Round is NOT Draft */}
          {selectedRoundId && activeRound && !isDraftRound && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-800 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong className="font-bold">Lưu ý quản trị:</strong> Đợt sáng kiến{" "}
                <strong>&quot;{activeRound.name}&quot;</strong> hiện đang ở trạng thái{" "}
                <Badge variant="outline" className="font-bold text-blue-800 bg-blue-50 border-blue-200 ml-1 py-0 px-1.5">
                  {activeRound.innovationRoundStatus}
                </Badge>
                . Để đảm bảo tính minh bạch, các biểu mẫu của đợt đã mở ở chế độ chỉ đọc.
                Chỉ các đợt ở trạng thái <strong>Bản nháp (DRAFT)</strong> mới được phép thêm mẫu mới, tùy biến trường dữ liệu hoặc xóa biểu mẫu.
              </div>
            </div>
          )}

          {/* Danh sách mẫu của đợt */}
          <div className="rounded-2xl border border-gray-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                  <FileSpreadsheet className="h-4.5 w-4.5 text-[#21409A]" />
                  Danh sách biểu mẫu đã gán cho đợt ({templates.length})
                </h3>
                <p className="mt-0.5 text-xs text-gray-500">
                  {activeRound ? `Đợt: "${activeRound.name}"` : "Vui lòng chọn đợt sáng kiến ở trên"} — Mỗi biểu mẫu có thể được tùy biến biến riêng cho đợt này
                </p>
              </div>
            </div>

            {loadingTemplates ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-44 rounded-xl bg-gray-100 animate-pulse" />
                ))}
              </div>
            ) : !selectedRoundId ? (
              <div className="py-12 text-center text-gray-400">
                <FolderOpen className="mx-auto h-12 w-12 text-gray-300 mb-2" />
                <p className="text-sm font-semibold text-gray-700">Chưa chọn đợt sáng kiến</p>
                <p className="text-xs text-gray-400 mt-1">
                  Chọn một đợt sáng kiến ở thanh trên hoặc chuyển sang tab <strong>Thư viện mẫu hệ thống</strong> để cấu hình mẫu tự do.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setViewMode("library")}
                  className="mt-3 text-xs text-[#21409A] border-blue-200"
                >
                  <BookOpen className="h-3.5 w-3.5 mr-1" />
                  Mở Thư viện mẫu hệ thống
                </Button>
              </div>
            ) : templates.length === 0 ? (
              <div className="py-12 text-center rounded-xl border border-dashed border-gray-300">
                <FileText className="mx-auto h-10 w-10 text-gray-300 mb-2" />
                <p className="text-sm font-semibold text-gray-700">Chưa có biểu mẫu nào trong đợt này</p>
                <p className="text-xs text-gray-400 mt-1 max-w-md mx-auto">
                  Bạn có thể chọn nhanh từ Thư viện mẫu chuẩn, kế thừa từ đợt trước hoặc tải lên file .docx biểu mẫu mới.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowLibraryModal(true)}
                    disabled={!isDraftRound}
                    className="text-xs gap-1.5 text-[#21409A] border-[#21409A]/30 hover:bg-blue-50"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Chọn từ Thư viện mẫu
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowInheritModal(true)}
                    disabled={!isDraftRound}
                    className="text-xs gap-1.5 border-emerald-300 text-emerald-800 hover:bg-emerald-50"
                  >
                    <History className="h-3.5 w-3.5 text-emerald-700" />
                    Kế thừa từ đợt trước
                  </Button>
                  {isDraftRound && (
                    <Button
                      size="sm"
                      onClick={() => handleOpenUploadModal("ROUND")}
                      className="bg-[#21409A] text-white text-xs gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tải mẫu mới lên (.docx)
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {templates.map((tpl) => {
                  const matchedDef = STANDARD_TEMPLATE_TYPES.find(
                    (d) => d.code === tpl.templateType || tpl.name.includes(d.code)
                  );
                  const theme = matchedDef ? STANDARD_TEMPLATE_CONFIG[matchedDef.code] : null;

                  return (
                    <Card
                      key={tpl.id}
                      className={cn(
                        "group border shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between overflow-hidden",
                        theme ? theme.border : "border-gray-200 hover:border-[#21409A]/40"
                      )}
                    >
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1 mb-1">
                              {matchedDef && (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "text-[10px] font-bold px-1.5 py-0",
                                    theme ? `${theme.badgeBg} ${theme.badgeText}` : "bg-blue-50 text-blue-700"
                                  )}
                                >
                                  {matchedDef.code}
                                </Badge>
                              )}
                              {tpl.targetAudience && (
                                <span className="text-[10px] text-gray-500 font-medium bg-gray-100 px-1.5 py-0.5 rounded truncate">
                                  {tpl.targetAudience}
                                </span>
                              )}
                            </div>
                            <h4 className="font-bold text-xs sm:text-sm text-gray-900 group-hover:text-[#21409A] transition-colors line-clamp-2 leading-snug">
                              {tpl.name}
                            </h4>
                          </div>
                          <Badge
                            variant="secondary"
                            className={`shrink-0 text-[10px] font-semibold ${
                              tpl.status === "ACTIVE"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {tpl.status === "ACTIVE" ? "Áp dụng" : "Bản nháp"}
                          </Badge>
                        </div>

                        <div className="space-y-1 text-xs text-gray-500">
                          <p className="truncate">
                            File: <span className="font-mono text-gray-700">{tpl.originalFileName || "template.docx"}</span>
                          </p>
                          <p className="flex items-center justify-between">
                            <span>Số trường biến cho đợt này:</span>
                            <strong className="text-blue-700 font-bold font-mono">
                              {tpl.fieldCount ?? 0} trường
                            </strong>
                          </p>
                        </div>

                        {/* Toggle Library Status */}
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              toggleLibrary(
                                { templateId: tpl.id, isLibrary: !tpl.isLibraryTemplate },
                                {
                                  onSuccess: () => {
                                    toast.success(
                                      tpl.isLibraryTemplate
                                        ? "Đã gỡ khỏi Thư viện mẫu dùng chung"
                                        : "Đã lưu mẫu đã tùy biến này vào Thư viện mẫu dùng chung!"
                                    );
                                    refetchRoundTemplates();
                                    refetchLibrary();
                                  },
                                }
                              )
                            }
                            className={cn(
                              "w-full flex items-center justify-center gap-1.5 py-1 px-2 rounded-md text-[11px] font-medium border transition-colors cursor-pointer",
                              tpl.isLibraryTemplate
                                ? "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100"
                                : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                            )}
                            title="Lưu mẫu này vào Thư viện hệ thống để các đợt khác có thể tái sử dụng"
                          >
                            <Star
                              className={cn(
                                "h-3 w-3",
                                tpl.isLibraryTemplate
                                  ? "fill-amber-500 text-amber-500"
                                  : "text-gray-400"
                              )}
                            />
                            {tpl.isLibraryTemplate ? "Đã lưu vào Thư viện mẫu" : "Lưu vào Thư viện mẫu dùng chung"}
                          </button>
                        </div>

                        {/* Actions for this template */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-gray-100">
                          {/* Visual Editor */}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/templates/${tpl.id}/visual-editor`)}
                            className="h-7.5 gap-1 text-xs text-[#21409A] border-blue-200 hover:bg-blue-50 font-medium whitespace-nowrap shrink-0"
                            title="Tùy biến các biến cho riêng đợt này"
                          >
                            <Edit className="h-3 w-3 shrink-0" />
                            {isDraftRound ? "Tùy biến biến" : "Xem biến"}
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/templates/${tpl.id}/test-form`)}
                            className="h-7.5 px-2 text-xs text-slate-700 border-slate-200 bg-white hover:bg-slate-50 font-medium gap-1 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                            title="Mở form thử nghiệm điền dữ liệu"
                          >
                            <FileText className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                            Thử form
                          </Button>

                          {/* Preview */}
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => setPreviewTemplateId(tpl.id)}
                            className="h-7.5 w-7.5 p-0 text-slate-600 hover:text-slate-900 border-slate-200 hover:bg-slate-50 shrink-0"
                            title="Xem trước"
                          >
                            <Eye className="h-3.5 w-3.5 shrink-0" />
                          </Button>

                          {isDraftRound && (
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => setClearFieldsConfirmTemplate(tpl)}
                              className="h-7.5 w-7.5 p-0 text-rose-600 border-rose-200 hover:bg-rose-50 hover:border-rose-300 shrink-0"
                              title="Xóa tất cả các cấu hình biến đã gán trên mẫu này"
                            >
                              <Trash2 className="h-3.5 w-3.5 shrink-0" />
                            </Button>
                          )}

                          {/* Delete (Draft only) */}
                          {isDraftRound && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                if (confirm(`Xóa biểu mẫu "${tpl.name}" khỏi đợt này?`)) {
                                  deleteTemplate(tpl.id, {
                                    onSuccess: () => {
                                      toast.success("Đã xóa biểu mẫu");
                                      refetchRoundTemplates();
                                    },
                                    onError: () => toast.error("Xóa thất bại"),
                                  });
                                }
                              }}
                              className="h-7.5 w-7.5 text-gray-400 hover:text-red-600 ml-auto"
                              title="Xóa biểu mẫu khỏi đợt"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* ── MODAL: ÁP DỤNG BIỂU MẪU VÀO ĐỢT SÁNG KIẾN (TỪ THƯ VIỆN) ─────────────── */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      <Dialog
        open={!!applyModalTemplate}
        onOpenChange={(open) => !open && setApplyModalTemplate(null)}
      >
        <DialogContent className="sm:max-w-md max-h-[85vh] flex flex-col p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-5 pb-3 border-b shrink-0 bg-white">
            <DialogTitle className="text-base font-bold text-[#21409A] flex items-center gap-2">
              <Layers className="h-5 w-5 shrink-0" />
              Áp dụng Biểu mẫu vào Đợt sáng kiến
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500">
              Sao chép biểu mẫu từ Thư viện vào đợt sáng kiến để tác giả nộp hồ sơ
            </DialogDescription>
          </DialogHeader>

          {applyModalTemplate && (
            <div className="space-y-3 p-5 overflow-y-auto flex-1 min-h-0 text-xs">
              <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-200/70 space-y-1">
                <span className="font-bold text-gray-800 text-xs">Mẫu được chọn:</span>
                <p className="font-bold text-[#21409A]">{applyModalTemplate.name}</p>
                <p className="text-[11px] text-gray-500">
                  Đối tượng: {applyModalTemplate.targetAudience} • {applyModalTemplate.fieldCount ?? 0} trường biến đã cấu hình
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-gray-700">
                  Chọn Đợt sáng kiến đích:
                </Label>
                {draftRounds.length === 0 ? (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                    Hiện chưa có Đợt sáng kiến nào ở trạng thái <strong>Bản nháp (DRAFT)</strong>.
                    Chỉ các đợt Bản nháp mới được phép thêm biểu mẫu.
                  </div>
                ) : (
                  <Select
                    value={targetRoundIdForApply}
                    onValueChange={setTargetRoundIdForApply}
                  >
                    <SelectTrigger className="bg-white">
                      <SelectValue placeholder="Chọn đợt sáng kiến..." />
                    </SelectTrigger>
                    <SelectContent>
                      {draftRounds.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name} (Bản nháp)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <p className="text-[11px] text-gray-500 leading-relaxed bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                💡 <strong>Ghi chú:</strong> Sau khi áp dụng vào đợt, biểu mẫu trở thành bản sao độc lập của đợt đó. Bạn có thể tự do chỉnh sửa, thêm/bớt biến mà không làm ảnh hưởng đến mẫu gốc trong thư viện.
              </p>
            </div>
          )}

          <DialogFooter className="p-4 border-t bg-gray-50/80 shrink-0 flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setApplyModalTemplate(null)}
              className="text-xs whitespace-nowrap shrink-0"
            >
              Hủy
            </Button>
            <Button
              size="sm"
              onClick={handleConfirmApplyToRound}
              disabled={isCloning || !targetRoundIdForApply || draftRounds.length === 0}
              className="text-xs bg-[#21409A] hover:bg-[#21409A]/90 text-white font-semibold gap-1.5 whitespace-nowrap shrink-0"
            >
              {isCloning ? <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" /> : <Check className="h-3.5 w-3.5 shrink-0" />}
              Xác nhận áp dụng vào đợt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* ── MODAL: THƯ VIỆN MẪU CÓ SẴN (GIAO DIỆN THEO CHUẨN THIẾT KẾ) ────────────── */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      <Dialog open={showLibraryModal} onOpenChange={setShowLibraryModal}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden shadow-2xl rounded-2xl border-0">
          {/* Header */}
          <DialogHeader className="px-6 py-4 border-b shrink-0 bg-white flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200/60 flex items-center justify-center text-[#21409A] shrink-0">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-gray-900 leading-snug">
                  Thư viện mẫu có sẵn
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Danh sách biểu mẫu quy chuẩn có sẵn trong thư viện hệ thống
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Filter Bar */}
          <div className="px-6 py-4 border-b shrink-0 bg-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            {/* Filter by Target Audience */}
            <div className="space-y-1.5 flex-1 max-w-sm">
              <label className="text-xs sm:text-sm font-semibold text-gray-700 flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 text-gray-600 fill-gray-600" />
                Lọc theo đối tượng sử dụng
              </label>
              <Select
                value={libraryAudienceFilter}
                onValueChange={(val) => setLibraryAudienceFilter(val)}
              >
                <SelectTrigger className="w-full bg-white border-gray-300 rounded-lg text-xs sm:text-sm h-10 font-normal focus:ring-1 focus:ring-[#21409A]">
                  <SelectValue placeholder="Tất cả đối tượng" />
                </SelectTrigger>
                <SelectContent className="rounded-lg">
                  <SelectItem value="ALL">Tất cả đối tượng</SelectItem>
                  {TARGET_AUDIENCE_OPTIONS.map((aud) => (
                    <SelectItem key={aud} value={aud}>
                      {aud}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Right side: Count Badge and Add template to library button */}
            <div className="flex items-center gap-2.5 self-start sm:self-end">
              <div className="flex items-center gap-1.5 bg-sky-50 text-slate-700 border border-sky-200/60 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium">
                <Info className="h-4 w-4 text-sky-500 fill-sky-100 shrink-0" />
                <span>
                  {
                    STANDARD_TEMPLATE_TYPES.filter((std) => {
                      if (libraryAudienceFilter === "ALL") return true;
                      const matchedInLib = libraryTemplates.find(
                        (t) => t.templateType === std.code || t.name.includes(std.code)
                      );
                      const aud = matchedInLib?.targetAudience || std.defaultTargetAudience;
                      return (
                        normalizeAudience(aud).includes(normalizeAudience(libraryAudienceFilter)) ||
                        normalizeAudience(libraryAudienceFilter).includes(normalizeAudience(aud))
                      );
                    }).length +
                    libraryTemplates.filter((t) => {
                      const isStd = STANDARD_TEMPLATE_TYPES.some((std) => std.code === t.templateType || t.name.includes(std.code));
                      if (isStd) return false;
                      if (libraryAudienceFilter === "ALL") return true;
                      return (
                        normalizeAudience(t.targetAudience).includes(normalizeAudience(libraryAudienceFilter)) ||
                        normalizeAudience(libraryAudienceFilter).includes(normalizeAudience(t.targetAudience))
                      );
                    }).length
                  }{" "}
                  mẫu được tìm thấy
                </span>
              </div>

              <Button
                size="sm"
                onClick={() => {
                  setShowLibraryModal(false);
                  handleOpenUploadModal("LIBRARY");
                }}
                className="bg-[#21409A] hover:bg-[#1a337a] text-white text-xs font-semibold gap-1.5 h-9 px-3 rounded-lg shadow-xs cursor-pointer shrink-0"
                title="Tải biểu mẫu .docx mới lên Thư viện dùng chung"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Thêm mẫu vào thư viện</span>
                <span className="sm:hidden">Thêm mẫu</span>
              </Button>
            </div>
          </div>

          {/* 5 Template Cards List matching user screenshot */}
          <div className="space-y-3.5 p-6 overflow-y-auto flex-1 min-h-0 bg-[#f9fafb]/50">
            {STANDARD_TEMPLATE_TYPES.filter((std) => {
              if (libraryAudienceFilter === "ALL") return true;
              const matchingLibTpl = libraryTemplates.find(
                (lt) => lt.templateType === std.code || lt.name.includes(std.code)
              );
              const aud = matchingLibTpl?.targetAudience || std.defaultTargetAudience;
              return (
                normalizeAudience(aud).includes(normalizeAudience(libraryAudienceFilter)) ||
                normalizeAudience(libraryAudienceFilter).includes(normalizeAudience(aud))
              );
            }).map((std) => {
              const theme = STANDARD_TEMPLATE_CONFIG[std.code] || STANDARD_TEMPLATE_CONFIG.MAU_1;
              const matchingLibTpl = libraryTemplates.find(
                (lt) => lt.templateType === std.code || lt.name.includes(std.code)
              );
              const IconComp = theme.icon || FileText;

              // 3 thông tin Ngày, Số trường, và Dành cho đối tượng nào lấy hoàn toàn từ biểu mẫu do người dùng tạo ra
              const targetAudience = matchingLibTpl?.targetAudience || std.defaultTargetAudience;
              const isIndividual =
                targetAudience.toLowerCase().includes("viên chức") ||
                targetAudience.toLowerCase().includes("người lao động") ||
                targetAudience.toLowerCase().includes("cá nhân") ||
                targetAudience.toLowerCase().includes("sinh viên");

              const dateStr = matchingLibTpl?.createdAt
                ? formatTemplateDate(matchingLibTpl.createdAt)
                : "Chưa cấu hình";

              const fieldCountText = matchingLibTpl
                ? `${matchingLibTpl.fieldCount ?? 0} trường`
                : "0 trường";

              return (
                <div
                  key={std.code}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-4.5 rounded-xl border border-gray-100 bg-white hover:border-gray-200 hover:shadow-sm transition-all gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className={cn("w-12 h-12 rounded-full flex items-center justify-center shrink-0", theme.iconBg)}>
                      <IconComp className={cn("h-6 w-6", theme.iconColor)} />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <h4 className="text-sm sm:text-base font-bold text-gray-900 leading-snug">
                        {matchingLibTpl?.name || std.name}
                      </h4>

                      <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1.5 font-medium text-gray-600">
                          {isIndividual ? (
                            <User className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                          ) : (
                            <Building2 className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                          )}
                          {targetAudience}
                        </span>
                        <span className="flex items-center gap-1.5 text-gray-500">
                          <Calendar className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                          {dateStr}
                        </span>
                        <span className="flex items-center gap-1.5 text-gray-500 font-medium">
                          <Layers className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                          {fieldCountText}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <Button
                      size="sm"
                      disabled={isCloning}
                      onClick={() => handleUseTemplate(std, matchingLibTpl)}
                      className={cn(
                        "text-white font-semibold text-xs sm:text-sm h-9 px-4 sm:px-5 gap-1.5 rounded-lg shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0",
                        theme.btnClass
                      )}
                    >
                      {isCloning ? (
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      ) : (
                        <Check className="h-4 w-4 shrink-0" />
                      )}
                      <span>Sử dụng</span>
                    </Button>
                  </div>
                </div>
              );
            })}

            {/* Custom Library Templates (if any custom templates were uploaded to library) */}
            {libraryTemplates
              .filter((t) => {
                const isStd = STANDARD_TEMPLATE_TYPES.some(
                  (std) => std.code === t.templateType || t.name.includes(std.code)
                );
                if (isStd) return false;
                if (libraryAudienceFilter === "ALL") return true;
                return (
                  normalizeAudience(t.targetAudience).includes(normalizeAudience(libraryAudienceFilter)) ||
                  normalizeAudience(libraryAudienceFilter).includes(normalizeAudience(t.targetAudience))
                );
              })
              .map((tpl) => {
                const isIndividual =
                  tpl.targetAudience?.includes("Viên chức") ||
                  tpl.targetAudience?.includes("Người lao động");
                const dateStr = formatTemplateDate(tpl.createdAt, "Hôm nay");

                return (
                  <div
                    key={tpl.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-4.5 rounded-xl border border-indigo-100 bg-white hover:border-indigo-200 hover:shadow-sm transition-all gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <FileText className="h-6 w-6" />
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm sm:text-base font-bold text-gray-900 leading-snug">
                            {tpl.name}
                          </h4>
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-indigo-50 text-indigo-700 border-indigo-200"
                          >
                            Mẫu thêm
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-gray-500">
                          <span className="flex items-center gap-1.5 font-medium text-gray-600">
                            {isIndividual ? (
                              <User className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            ) : (
                              <Building2 className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            )}
                            {tpl.targetAudience || "Chung"}
                          </span>
                          <span className="flex items-center gap-1.5 text-gray-500">
                            <Calendar className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            {dateStr}
                          </span>
                          <span className="flex items-center gap-1.5 text-gray-500 font-medium">
                            <Layers className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            {tpl.fieldCount ?? 0} trường
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <Button
                        size="sm"
                        disabled={isCloning}
                        onClick={() => {
                          if (selectedRoundId) {
                            handleCloneTemplateToActiveRound(tpl.id, tpl.name);
                            setShowLibraryModal(false);
                          } else {
                            setApplyModalTemplate(tpl);
                            setTargetRoundIdForApply(draftRounds[0]?.id || "");
                            setShowLibraryModal(false);
                          }
                        }}
                        className="bg-[#21409A] hover:bg-[#1a337a] text-white font-semibold text-xs sm:text-sm h-9 px-4 sm:px-5 gap-1.5 rounded-lg shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isCloning ? (
                          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                        ) : (
                          <Check className="h-4 w-4 shrink-0" />
                        )}
                        <span>Sử dụng</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
          </div>

          <DialogFooter className="p-4 border-t bg-gray-50/80 shrink-0 flex items-center justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowLibraryModal(false)}
              className="text-xs whitespace-nowrap shrink-0"
            >
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* ── MODAL: KẾ THỪA BIỂU MẪU TỪ ĐỢT TRƯỚC ─────────────────────────────────── */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      <Dialog open={showInheritModal} onOpenChange={setShowInheritModal}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-5 pb-3 border-b shrink-0 bg-white">
            <DialogTitle className="text-base sm:text-lg font-bold text-emerald-800 flex items-center gap-2">
              <History className="h-5 w-5 text-emerald-600 shrink-0" />
              Kế thừa biểu mẫu từ đợt sáng kiến trước
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500">
              Chọn đợt sáng kiến nguồn để sao chép nguyên trạng file .docx cùng toàn bộ cấu hình trường vào đợt &quot;
              {activeRound?.name}&quot;
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 p-5 overflow-y-auto flex-1 min-h-0">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-800">
                Chọn đợt sáng kiến nguồn:
              </Label>
              <Select
                value={selectedSourceRoundId}
                onValueChange={setSelectedSourceRoundId}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Chọn đợt sáng kiến đã có biểu mẫu..." />
                </SelectTrigger>
                <SelectContent>
                  {rounds
                    .filter((r) => r.id !== selectedRoundId)
                    .map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name} ({r.innovationRoundStatus})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            {selectedSourceRoundId && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-700">
                    Danh sách biểu mẫu nguồn ({sourceRoundTemplates.length}):
                  </span>
                  {sourceRoundTemplates.length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleCloneAllTemplates}
                      className="text-xs h-7 text-emerald-700 border-emerald-300 hover:bg-emerald-50 gap-1 whitespace-nowrap shrink-0"
                    >
                      <Copy className="h-3 w-3 shrink-0" />
                      Sao chép tất cả ({sourceRoundTemplates.length} mẫu)
                    </Button>
                  )}
                </div>

                {loadingSourceTemplates ? (
                  <div className="py-8 text-center">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-emerald-600" />
                  </div>
                ) : sourceRoundTemplates.length === 0 ? (
                  <div className="p-6 text-center text-xs text-gray-400 border border-dashed rounded-lg">
                    Đợt sáng kiến này chưa có biểu mẫu nào.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {sourceRoundTemplates.map((srcTpl) => (
                      <div
                        key={srcTpl.id}
                        className="flex items-center justify-between p-3 rounded-lg border border-gray-200 bg-gray-50/60 hover:bg-white transition-all"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-semibold text-gray-800 truncate">
                            {srcTpl.name}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {srcTpl.fieldCount ?? 0} trường • {srcTpl.originalFileName || "template.docx"}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          disabled={isCloning}
                          onClick={() => handleCloneTemplateToActiveRound(srcTpl.id, srcTpl.name)}
                          className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 gap-1 whitespace-nowrap"
                        >
                          <Copy className="h-3 w-3 shrink-0" />
                          Sao chép vào đợt
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="p-4 border-t bg-gray-50/80 shrink-0 flex items-center justify-end">
            <Button variant="outline" size="sm" onClick={() => setShowInheritModal(false)} className="text-xs whitespace-nowrap shrink-0">
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* ── MODAL: TẢI LÊN MẪU MỚI & THIẾT LẬP THUỘC TÍNH ────────────────────────── */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      <Dialog open={showUploadModal} onOpenChange={setShowUploadModal}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] flex flex-col p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-5 pb-3 border-b shrink-0 bg-white">
            <DialogTitle className="text-base sm:text-lg font-bold text-[#21409A] flex items-center gap-2">
              <Upload className="h-5 w-5 shrink-0" />
              <span className="truncate">
                {uploadTargetMode === "LIBRARY"
                  ? "Tải lên biểu mẫu mới vào Thư viện hệ thống"
                  : `Tải biểu mẫu cho đợt: "${activeRound?.name}"`}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500">
              {uploadTargetMode === "LIBRARY"
                ? "Biểu mẫu sẽ được lưu vào kho thư viện chung, có thể tái sử dụng cho bất kỳ đợt nào"
                : "Biểu mẫu sẽ được gắn riêng cho đợt sáng kiến đang chọn"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 p-5 overflow-y-auto flex-1 min-h-0">
            {/* Target mode selection */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-800">
                Lưu trữ biểu mẫu vào:
              </Label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setUploadTargetMode("LIBRARY")}
                  className={cn(
                    "p-2.5 rounded-lg border text-left flex items-start gap-2 cursor-pointer transition-colors",
                    uploadTargetMode === "LIBRARY"
                      ? "border-[#21409A] bg-blue-50/70 text-[#21409A] font-bold"
                      : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  )}
                >
                  <BookOpen className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="block font-medium">Thư viện mẫu hệ thống</span>
                    <p className="text-[10px] font-normal text-gray-500">Dùng chung toàn trường, không cần đợt</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!selectedRoundId) {
                      toast.warning("Chưa có đợt sáng kiến nào được chọn");
                    }
                    setUploadTargetMode("ROUND");
                  }}
                  className={cn(
                    "p-2.5 rounded-lg border text-left flex items-start gap-2 cursor-pointer transition-colors",
                    uploadTargetMode === "ROUND"
                      ? "border-[#21409A] bg-blue-50/70 text-[#21409A] font-bold"
                      : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  )}
                >
                  <Layers className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="block font-medium">Gán vào Đợt sáng kiến</span>
                    <p className="text-[10px] font-normal text-gray-500 truncate">
                      {activeRound ? activeRound.name : "Yêu cầu chọn đợt"}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Loại mẫu biểu (5 mẫu chuẩn hoặc mẫu tự do) */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-800">
                1. Loại mẫu biểu chuẩn <span className="text-red-500">*</span>
              </Label>
              <Select
                value={selectedTemplateType}
                onValueChange={(val) => {
                  setSelectedTemplateType(val);
                  const found = STANDARD_TEMPLATE_TYPES.find((t) => t.code === val);
                  if (found) {
                    setCustomTemplateName(found.name);
                    setSelectedAudience(found.defaultTargetAudience);
                  } else {
                    setCustomTemplateName("Biểu mẫu tùy biến mới");
                  }
                }}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Chọn loại mẫu biểu" />
                </SelectTrigger>
                <SelectContent>
                  {STANDARD_TEMPLATE_TYPES.map((std) => (
                    <SelectItem key={std.code} value={std.code}>
                      {std.name}
                    </SelectItem>
                  ))}
                  <SelectItem value="CUSTOM">Mẫu tự do / Mẫu tùy biến khác</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Đối tượng áp dụng */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-800">
                2. Đối tượng áp dụng <span className="text-red-500">*</span>
              </Label>
              <Select
                value={selectedAudience}
                onValueChange={(val) => {
                  setSelectedAudience(val);
                  if (val !== "CUSTOM") {
                    setCustomAudienceInput("");
                  }
                }}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder="Chọn đối tượng" />
                </SelectTrigger>
                <SelectContent>
                  {TARGET_AUDIENCE_OPTIONS.map((aud) => (
                    <SelectItem key={aud} value={aud}>
                      {aud}
                    </SelectItem>
                  ))}
                  <SelectItem value="CUSTOM">Khác (Tự nhập đối tượng)...</SelectItem>
                </SelectContent>
              </Select>
              {selectedAudience === "CUSTOM" && (
                <Input
                  value={customAudienceInput}
                  onChange={(e) => setCustomAudienceInput(e.target.value)}
                  placeholder="Nhập đối tượng áp dụng (VD: Ban Giám hiệu, Hội đồng, Sinh viên...)"
                  className="bg-white mt-1.5 text-xs"
                />
              )}
            </div>

            {/* Tên biểu mẫu tùy chỉnh */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-800">
                Tên hiển thị biểu mẫu
              </Label>
              <Input
                value={customTemplateName}
                onChange={(e) => setCustomTemplateName(e.target.value)}
                placeholder="VD: Mẫu 1 – Đề nghị xét công nhận sáng kiến"
                className="bg-white"
              />
            </div>

            {/* File .docx */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-800">
                File Word biểu mẫu (.docx) <span className="text-red-500">*</span>
              </Label>
              <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 p-5 text-center hover:bg-gray-50 transition-colors">
                <FileUp className="h-7 w-7 text-[#21409A] mb-1.5" />
                <p className="text-xs font-medium text-gray-700">
                  {uploadFile ? uploadFile.name : "Kéo thả file .docx hoặc click để duyệt file"}
                </p>
                <p className="text-[11px] text-gray-400 mt-1">
                  Chỉ chấp nhận định dạng Microsoft Word (.docx), tối đa 15MB
                </p>
                <input
                  type="file"
                  accept=".docx"
                  className="hidden"
                  id="template-file-upload"
                  onChange={(e) => {
                    if (e.target.files?.[0]) setUploadFile(e.target.files[0]);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => document.getElementById("template-file-upload")?.click()}
                  className="mt-2 text-xs whitespace-nowrap shrink-0"
                >
                  Duyệt file từ máy tính
                </Button>
              </div>
            </div>

            {/* Interactive feature tips */}
            <div className="rounded-lg bg-blue-50/60 p-3 text-[11px] text-blue-900 space-y-1 border border-blue-200/60">
              <p className="font-bold flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-[#21409A]" />
                Tính năng cấu hình tương tác trực quan ngay sau khi tải lên:
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-blue-800">
                <li><strong>Bôi đen text:</strong> Giữ nguyên chữ đã quét và tự động tạo thẻ biến màu xanh <code className="bg-sky-200 px-1 rounded">[tên_biến]</code> ngay cạnh</li>
                <li><strong>Kéo thả thẻ biến:</strong> Di chuyển vị trí của biến trực tiếp trên giao diện tài liệu</li>
                <li><strong>Chữ ký số:</strong> Thẻ hình ảnh chuẩn 3×4 cm kéo thả vào khu vực ký tên</li>
                <li><strong>Shift + Click bảng:</strong> Cấu hình tự động nhân bản dòng bảng dữ liệu</li>
              </ul>
            </div>
          </div>

          <DialogFooter className="p-4 border-t bg-gray-50/80 shrink-0 flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowUploadModal(false)} className="text-xs whitespace-nowrap shrink-0">
              Hủy
            </Button>
            <Button
              size="sm"
              onClick={handleUploadSubmit}
              className="bg-[#21409A] hover:bg-[#21409A]/90 text-white font-medium text-xs whitespace-nowrap shrink-0"
            >
              <Upload className="mr-2 h-4 w-4 shrink-0" />
              Quét & Cấu hình biến
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Confirm Clear All Fields Dialog ── */}
      <Dialog
        open={!!clearFieldsConfirmTemplate}
        onOpenChange={(open) => !open && setClearFieldsConfirmTemplate(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-rose-600 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
              Xác nhận xóa cấu hình & File biểu mẫu
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-600 mt-2 space-y-2">
              <p>
                Bạn có chắc chắn muốn xóa cấu hình và file của biểu mẫu{" "}
                <strong className="text-gray-900">{clearFieldsConfirmTemplate?.name}</strong>?
              </p>
              <p className="text-rose-600 font-semibold bg-rose-50 border border-rose-200 p-2 rounded-lg">
                ⚠️ Lưu ý: File Word của biểu mẫu sẽ bị xóa hoàn toàn khỏi hệ thống. Bạn sẽ bắt buộc phải tải lên file Word mới để tiến hành cấu hình lại.
              </p>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setClearFieldsConfirmTemplate(null)}
              disabled={isClearingFields}
            >
              Hủy
            </Button>
            <Button
              size="sm"
              className="bg-rose-600 hover:bg-rose-700 text-white font-medium gap-1.5"
              onClick={handleClearFields}
              disabled={isClearingFields}
            >
              {isClearingFields && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Xác nhận xóa cấu hình
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Preview Dialog ── */}
      {previewTemplateId && (
        <TemplatePreviewDialog
          templateId={previewTemplateId}
          isOpen={!!previewTemplateId}
          onClose={() => setPreviewTemplateId(null)}
        />
      )}

      {/* ── Test Form Generation Dialog ── */}
      {testFormTemplate && (
        <TemplateTestFormDialog
          templateId={testFormTemplate.id}
          templateName={testFormTemplate.name}
          isOpen={!!testFormTemplate}
          onClose={() => setTestFormTemplate(null)}
        />
      )}
    </div>
  );
}
