import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Award,
  CheckCircle2,
  XCircle,
  Plus,
  Loader2,
  ArrowLeft,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useCouncil,
  useCouncilInnovations,
  useAssignInnovations,
  useCompleteCouncil,
  useMakeCouncilDecision,
} from "@/features/councils/hooks/useCouncils";
import { ScoreDialog } from "@/features/councils/components/ScoreDialog";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { canManageCouncils } from "@/lib/roleUtils";

export default function CouncilDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManage = canManageCouncils(user);

  const { data: council, isLoading, isError } = useCouncil(id);
  const { data: innovationsData, isLoading: isInnovationsLoading } = useCouncilInnovations(id);

  const { mutate: assignInnovations, isPending: isAssigning } = useAssignInnovations(id);
  const { mutate: completeCouncil, isPending: isCompleting } = useCompleteCouncil(id);
  const { mutate: makeDecision, isPending: isDecisionPending } = useMakeCouncilDecision(id, "");

  // Modal states
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [innovationIdsInput, setInnovationIdsInput] = useState("");

  const [scoreModalState, setScoreModalState] = useState<{
    open: boolean;
    innovationId: string;
    innovationName: string;
  }>({ open: false, innovationId: "", innovationName: "" });

  const [decisionModalState, setDecisionModalState] = useState<{
    open: boolean;
    innovationId: string;
    innovationName: string;
    decision: "APPROVED" | "REJECTED";
    note: string;
  }>({ open: false, innovationId: "", innovationName: "", decision: "APPROVED", note: "" });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#21409A]" />
      </div>
    );
  }

  if (isError || !council) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-600">
          Không tìm thấy thông tin hội đồng hoặc không có quyền truy cập.
        </div>
      </div>
    );
  }

  const isCompleted = council.status === "COMPLETED";
  const innovations = innovationsData?.content ?? [];

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ids = innovationIdsInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (ids.length === 0) {
      toast.error("Vui lòng nhập ít nhất 1 mã Sáng kiến ID");
      return;
    }

    assignInnovations(ids, {
      onSuccess: () => {
        toast.success("Phân công sáng kiến vào hội đồng thành công");
        setInnovationIdsInput("");
        setShowAssignModal(false);
      },
      onError: () => toast.error("Phân công sáng kiến thất bại"),
    });
  };

  const handleCompleteCouncil = () => {
    if (confirm("Bạn có chắc chắn muốn ĐÓNG HỘI ĐỒNG này? Sau khi đóng sẽ không thể thay đổi điểm.")) {
      completeCouncil(undefined, {
        onSuccess: () => toast.success("Đã đóng hội đồng thành công"),
        onError: () => toast.error("Đóng hội đồng thất bại"),
      });
    }
  };

  const handleDecisionSubmit = () => {
    const { innovationId, decision, note } = decisionModalState;
    if (!innovationId) return;

    makeDecision(
      { decision, note },
      {
        onSuccess: () => {
          toast.success(
            `Đã ban hành quyết định ${decision === "APPROVED" ? "Phê duyệt" : "Từ chối"} thành công`
          );
          setDecisionModalState((prev) => ({ ...prev, open: false }));
        },
        onError: () => toast.error("Ban hành quyết định thất bại"),
      }
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      {/* Back button & Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => navigate("/councils")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">{council.name}</h1>
              {council.code && (
                <Badge variant="outline" className="text-xs">
                  {council.code}
                </Badge>
              )}
              {isCompleted ? (
                <Badge className="bg-emerald-50 text-emerald-700 border-0">
                  <CheckCircle2 className="mr-1 h-3 w-3" /> Đã đóng
                </Badge>
              ) : (
                <Badge className="bg-blue-50 text-blue-700 border-0">Đang hoạt động</Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-gray-500">
              {council.reviewCouncilLevel === "KHOA" ? "Hội đồng Cấp Khoa" : "Hội đồng Cấp Trường"}{" "}
              {council.departmentName ? `• ${council.departmentName}` : ""}
            </p>
          </div>
        </div>

        {canManage && !isCompleted && (
          <div className="flex gap-2">
            <Button
              onClick={() => setShowAssignModal(true)}
              variant="outline"
              className="border-[#21409A] text-[#21409A] hover:bg-[#21409A] hover:text-white"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Phân công sáng kiến
            </Button>
            <Button
              onClick={handleCompleteCouncil}
              disabled={isCompleting}
              className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
            >
              {isCompleting ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Lock className="mr-1.5 h-4 w-4" />
              )}
              Đóng Hội đồng
            </Button>
          </div>
        )}
      </div>

      {/* Info Card */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Members breakdown */}
        <Card className="border-gray-200 shadow-sm md:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-gray-900">
              Thành viên hội đồng ({council.members?.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {council.members?.map((m) => (
                <div key={m.userId} className="flex items-center gap-3 rounded-lg border border-gray-100 p-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#21409A]/10 text-xs font-bold text-[#21409A]">
                    {m.fullName?.charAt(0) ?? "U"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900">{m.fullName}</p>
                    <p className="text-xs text-gray-400">
                      {m.role === "CHU_TICH"
                        ? "Chủ tịch"
                        : m.role === "THU_KY"
                        ? "Thư ký"
                        : "Ủy viên"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Details Summary */}
        <Card className="border-gray-200 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-gray-900">Thông tin chi tiết</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Cấp hội đồng:</span>
              <span className="font-medium text-gray-900">{council.reviewCouncilLevel}</span>
            </div>
            {council.finishAt && (
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Hạn hoàn thành:</span>
                <span className="font-medium text-gray-900">
                  {format(new Date(council.finishAt), "dd/MM/yyyy", { locale: vi })}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Sáng kiến đã gán:</span>
              <span className="font-semibold text-[#21409A]">
                {council.assignedInnovationsCount ?? innovations.length} bài
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assigned Innovations Table */}
      <Card className="border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-gray-900">
            Danh sách Sáng kiến cần Thẩm định ({innovations.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isInnovationsLoading ? (
            <div className="py-8 text-center text-sm text-gray-400">Đang tải danh sách sáng kiến...</div>
          ) : innovations.length === 0 ? (
            <div className="py-8 text-center text-sm text-gray-400">Chưa có sáng kiến nào được phân công</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="font-semibold text-gray-700">Tên sáng kiến</TableHead>
                  <TableHead className="font-semibold text-gray-700">Trạng thái</TableHead>
                  <TableHead className="text-right font-semibold text-gray-700">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {innovations.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium text-gray-900">{item.innovationName}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{item.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      {/* Score Button */}
                      {!isCompleted && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setScoreModalState({
                              open: true,
                              innovationId: item.id,
                              innovationName: item.innovationName,
                            })
                          }
                          className="border-[#21409A] text-[#21409A] hover:bg-[#21409A] hover:text-white"
                        >
                          <Award className="mr-1 h-3.5 w-3.5" />
                          Chấm điểm
                        </Button>
                      )}

                      {/* Decision Buttons for Council Admin */}
                      {canManage && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-emerald-600 text-emerald-600 hover:bg-emerald-600 hover:text-white"
                            onClick={() =>
                              setDecisionModalState({
                                open: true,
                                innovationId: item.id,
                                innovationName: item.innovationName,
                                decision: "APPROVED",
                                note: "",
                              })
                            }
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                            Duyệt
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-red-500 text-red-500 hover:bg-red-500 hover:text-white"
                            onClick={() =>
                              setDecisionModalState({
                                open: true,
                                innovationId: item.id,
                                innovationName: item.innovationName,
                                decision: "REJECTED",
                                note: "",
                              })
                            }
                          >
                            <XCircle className="mr-1 h-3.5 w-3.5" />
                            Từ chối
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Assign Modal */}
      <Dialog open={showAssignModal} onOpenChange={setShowAssignModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#21409A]">Phân công Sáng kiến vào Hội đồng</DialogTitle>
            <DialogDescription>
              Nhập danh sách mã ID Sáng kiến (mỗi ID một dòng hoặc phân cách bởi dấu phẩy).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAssignSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="innovation-ids" className="text-sm font-medium">
                Mã Sáng kiến (Innovation IDs) <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="innovation-ids"
                rows={4}
                placeholder="f1111111-1111-1111-1111-111111111111&#10;f2222222-2222-2222-2222-222222222222"
                value={innovationIdsInput}
                onChange={(e) => setInnovationIdsInput(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setShowAssignModal(false)}>
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={isAssigning}
                className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
              >
                {isAssigning && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Xác nhận phân công
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Score Modal */}
      <ScoreDialog
        open={scoreModalState.open}
        onOpenChange={(open) => setScoreModalState((prev) => ({ ...prev, open }))}
        councilId={id}
        innovationId={scoreModalState.innovationId}
        innovationName={scoreModalState.innovationName}
      />

      {/* Decision Modal */}
      <Dialog
        open={decisionModalState.open}
        onOpenChange={(open) => setDecisionModalState((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#21409A]">
              Ban hành Quyết định: {decisionModalState.decision === "APPROVED" ? "Phê duyệt" : "Từ chối"}
            </DialogTitle>
            <DialogDescription>{decisionModalState.innovationName}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="decision-note" className="text-sm font-medium">
                Ghi chú / Lý do ban hành
              </Label>
              <Textarea
                id="decision-note"
                rows={3}
                placeholder="Nhập ghi chú ban hành..."
                value={decisionModalState.note}
                onChange={(e) =>
                  setDecisionModalState((prev) => ({ ...prev, note: e.target.value }))
                }
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDecisionModalState((prev) => ({ ...prev, open: false }))}
              >
                Hủy
              </Button>
              <Button
                type="button"
                disabled={isDecisionPending}
                onClick={handleDecisionSubmit}
                className={
                  decisionModalState.decision === "APPROVED"
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "bg-red-600 hover:bg-red-700 text-white"
                }
              >
                {isDecisionPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Ban hành quyết định
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
