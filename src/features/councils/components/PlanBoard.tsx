import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { AlertTriangle, FileText, MoreHorizontal, Plus, Users } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MultiSelectList, type MultiSelectOption } from "@/components/ui/multi-select";
import { cn } from "@/lib/utils";
import type { CouncilMemberRole, PlannedCouncil, PlannedInnovation, PlannedMember } from "@/services/council.types";

const ROLE_CHIP: Partial<Record<CouncilMemberRole, { label: string; className: string }>> = {
  CHU_TICH: { label: "CT", className: "border-purple-200 bg-purple-50 text-purple-700" },
  THU_KY: { label: "TK", className: "border-blue-200 bg-blue-50 text-blue-700" },
};

/** Lý do hội đồng chưa hợp lệ (dưới 3 người / thiếu Chủ tịch / thiếu Thư ký), hoặc null. */
/** Thả theo vị trí con trỏ (tab nhỏ, thẻ rộng: so diện tích giao nhau thì thẻ luôn "trúng" tab đang mở); bàn phím không có con trỏ thì dùng giao nhau. */
const dropAtPointer: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);

function councilProblem(c: PlannedCouncil): string | null {
  if (c.members.length < 3) return "Cần ≥ 3 người";
  if (!c.members.some((m) => m.role === "CHU_TICH")) return "Thiếu Chủ tịch";
  if (!c.members.some((m) => m.role === "THU_KY")) return "Thiếu Thư ký";
  return null;
}

interface Props {
  councils: PlannedCouncil[];
  /** innovationId → tác giả + đồng tác giả (để báo "Có tác giả" theo phương án hiện tại, kể cả sau khi kéo thả). */
  authoredBy: Map<string, Set<string>>;
  /** Giảng viên chưa ngồi hội đồng nào trong phương án (thêm nhiều người một lần). */
  memberOptions: MultiSelectOption[];
  /** Sáng kiến chưa xếp vào hội đồng nào (gỡ ra hoặc chưa chia). */
  unassigned: PlannedInnovation[];
  onRename: (ci: number, name: string) => void;
  onMoveMember: (from: number, userId: string, to: number) => void;
  onMoveInnovation: (from: number, innovationId: string, to: number) => void;
  onSetRole: (ci: number, userId: string, role: CouncilMemberRole) => void;
  onRemoveMember: (ci: number, userId: string) => void;
  onAddMembers: (ci: number, userIds: string[]) => void;
  onAddInnovations: (ci: number, innovationIds: string[]) => void;
  onRemoveInnovation: (ci: number, innovationId: string) => void;
  /** Nút đặt bên phải thanh tab (kiểm tra, lịch, tạo) — như vùng nút cạnh tab của Chrome. */
  actions?: ReactNode;
  /** Đặt dưới thanh tab, cùng hàng với tên hội đồng (trạng thái, lịch). */
  toolbar?: ReactNode;
}

/** Số bài nằm trong hội đồng có tác giả / đồng tác giả của chính bài đó. */
function conflictsOf(c: PlannedCouncil, authoredBy: Map<string, Set<string>>) {
  return c.innovations.filter((i) => c.members.some((m) => authoredBy.get(i.innovationId)?.has(m.userId))).length;
}

/**
 * Sắp xếp phương án kiểu danh sách + chi tiết: trái là danh sách hội đồng gọn (số người, số bài, hợp lệ hay chưa),
 * phải là hội đồng đang chọn với thành viên và sáng kiến đủ rộng. Chuyển người / bài: kéo thẻ thả lên tên hội đồng
 * bên trái, hoặc nút ⋯ → Chuyển sang (dùng được bằng bàn phím). Có bao nhiêu hội đồng cũng không phải cuộn ngang.
 */
export function PlanBoard({
  councils,
  authoredBy,
  memberOptions,
  unassigned,
  onRename,
  onMoveMember,
  onMoveInnovation,
  onSetRole,
  onRemoveMember,
  onAddMembers,
  onAddInnovations,
  onRemoveInnovation,
  actions,
  toolbar,
}: Props) {
  const [adding, setAdding] = useState<"members" | "innovations" | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );
  const [picked, setPicked] = useState(0);
  const ci = Math.min(picked, Math.max(0, councils.length - 1));
  const strip = useRef<HTMLDivElement>(null);
  // tab đang mở luôn nằm trong vùng nhìn thấy
  useEffect(() => {
    strip.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [ci]);
  const council = councils[ci];

  // thẻ đang kéo vẽ ở lớp phủ (DragOverlay) để không bị cắt khi rời vùng có thanh cuộn
  const [dragging, setDragging] = useState<string | null>(null);
  const onDragStart = ({ active }: DragStartEvent) => setDragging(String(active.data.current?.label ?? ""));
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    if (!over) return;
    const [kind, from, id] = String(active.id).split("|");
    const to = String(over.id).split("|")[1];
    if (from === to) return;
    if (kind === "m") onMoveMember(Number(from), id, Number(to));
    else onMoveInnovation(Number(from), id, Number(to));
  };

  const others = councils.map((_, i) => i).filter((i) => i !== ci);
  if (!council) return null;
  const problem = councilProblem(council);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={dropAtPointer}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragging(null)}
    >
      {/* tab kiểu Chrome: mỗi hội đồng một tab, tab đang mở liền với khung nội dung bên dưới */}
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-center gap-x-2 border-b border-slate-200 bg-slate-50 px-3 py-2 max-sm:flex-wrap">
          {/* một hàng ngang, nhiều hội đồng thì cuộn ngang (lăn chuột cũng cuộn); !flex-nowrap: index.css cho tablist xuống dòng */}
          <div
            ref={strip}
            role="tablist"
            aria-label="Các hội đồng"
            title="Kéo thẻ thả lên tab hội đồng khác để chuyển"
            onWheel={(e) => {
              if (e.deltaY && strip.current) strip.current.scrollLeft += e.deltaY;
            }}
            className="flex min-w-0 flex-1 !flex-nowrap items-center gap-1.5 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {councils.map((c, i) => (
              <CouncilTab
                key={c.key}
                index={i}
                council={c}
                active={i === ci}
                dragging={!!dragging}
                conflicts={conflictsOf(c, authoredBy)}
                onSelect={() => setPicked(i)}
              />
            ))}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>

        <section
          role="tabpanel"
          aria-label={`Hội đồng ${ci + 1}`}
          className="flex min-h-0 flex-1 flex-col gap-2.5 bg-white p-3"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Input
              aria-label={`Tên hội đồng ${ci + 1}`}
              className="h-9 min-w-0 flex-1 basis-72 bg-white text-sm font-semibold"
              value={council.name}
              onChange={(e) => onRename(ci, e.target.value)}
            />
            {problem && (
              <span className="flex items-center gap-1 text-xs font-medium text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                {problem}
              </span>
            )}
            {toolbar && <div className="ml-auto flex shrink-0 items-center gap-2">{toolbar}</div>}
          </div>

          <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto lg:grid-cols-2 lg:overflow-visible">
            <Zone
              label={`Thành viên (${council.members.length})`}
              action={
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs text-[#21409A]"
                  disabled={!memberOptions.length}
                  onClick={() => setAdding("members")}
                  title={memberOptions.length ? undefined : "Đã xếp hết giảng viên đã chọn"}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm giảng viên
                </Button>
              }
            >
              {council.members.map((m) => (
                <Card key={m.userId} id={`m|${ci}|${m.userId}`} label={m.fullName}>
                  <MemberLine member={m} />
                  <CardMenu label={`Thao tác với ${m.fullName}`}>
                    {(["CHU_TICH", "THU_KY", "UY_VIEN"] as const)
                      .filter((r) => r !== m.role)
                      .map((r) => (
                        <DropdownMenuItem key={r} onSelect={() => onSetRole(ci, m.userId, r)}>
                          Đặt {r === "CHU_TICH" ? "Chủ tịch" : r === "THU_KY" ? "Thư ký" : "Ủy viên"}
                        </DropdownMenuItem>
                      ))}
                    <MoveItems targets={others} councils={councils} onMove={(to) => onMoveMember(ci, m.userId, to)} />
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-red-600" onSelect={() => onRemoveMember(ci, m.userId)}>
                      Gỡ khỏi hội đồng
                    </DropdownMenuItem>
                  </CardMenu>
                </Card>
              ))}
            </Zone>

            <Zone
              label={`Sáng kiến (${council.innovations.length})`}
              note={unassigned.length ? `${unassigned.length} bài chưa xếp` : undefined}
              action={
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs text-[#21409A]"
                  disabled={!unassigned.length}
                  onClick={() => setAdding("innovations")}
                  title={unassigned.length ? undefined : "Mọi sáng kiến đã có hội đồng"}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm sáng kiến
                </Button>
              }
            >
              {council.innovations.length === 0 && (
                <p className="py-2 text-center text-xs text-slate-400">Chưa có sáng kiến</p>
              )}
              {council.innovations.map((i) => (
                <Card key={i.innovationId} id={`i|${ci}|${i.innovationId}`} label={i.innovationName}>
                  <InnovationLine
                    item={i}
                    hasAuthor={council.members.some((m) => authoredBy.get(i.innovationId)?.has(m.userId))}
                  />
                  <CardMenu label={`Thao tác với ${i.innovationName}`}>
                    <MoveItems
                      targets={others}
                      councils={councils}
                      authors={authoredBy.get(i.innovationId)}
                      onMove={(to) => onMoveInnovation(ci, i.innovationId, to)}
                    />
                    {others.length > 0 && <DropdownMenuSeparator />}
                    <DropdownMenuItem className="text-red-600" onSelect={() => onRemoveInnovation(ci, i.innovationId)}>
                      Gỡ khỏi hội đồng
                    </DropdownMenuItem>
                  </CardMenu>
                </Card>
              ))}
            </Zone>
          </div>
        </section>
      </div>
      {adding && (
        <PickDialog
          key={`${ci}-${adding}`}
          title={adding === "members" ? `Thêm giảng viên vào ${council.name}` : `Thêm sáng kiến vào ${council.name}`}
          searchPlaceholder={adding === "members" ? "Tìm giảng viên" : "Tìm sáng kiến"}
          options={
            adding === "members"
              ? memberOptions
              : unassigned.map((i) => ({
                  value: i.innovationId,
                  label: i.innovationName,
                  sublabel: i.departmentName ?? undefined,
                  // tác giả / đồng tác giả đang ngồi hội đồng này: chỉ cảnh báo, vẫn chọn được
                  badge: council.members.some((m) => authoredBy.get(i.innovationId)?.has(m.userId))
                    ? "Có tác giả"
                    : undefined,
                }))
          }
          onClose={() => setAdding(null)}
          onConfirm={(ids) => {
            if (adding === "members") onAddMembers(ci, ids);
            else onAddInnovations(ci, ids);
            setAdding(null);
          }}
        />
      )}
      <DragOverlay>
        {dragging && (
          <div className="w-64 cursor-grabbing truncate rounded-md border border-[#21409A]/40 bg-white px-2.5 py-1.5 text-sm shadow-lg">
            {dragging}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

/** Một tab hội đồng (kiểu Chrome); cũng là chỗ thả thẻ người / bài để chuyển sang hội đồng này. */
function CouncilTab({
  index,
  council,
  active,
  dragging,
  conflicts,
  onSelect,
}: {
  index: number;
  council: PlannedCouncil;
  active: boolean;
  dragging: boolean;
  conflicts: number;
  onSelect: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `c|${index}` });
  const problem = councilProblem(council) ?? (conflicts ? `${conflicts} bài có tác giả` : null);
  return (
    <button
      ref={setNodeRef}
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onSelect}
      title={`${council.name} — ${council.members.length} người, ${council.innovations.length} bài${problem ? ` · ${problem}` : ""}`}
      // tab thường: khung trắng; tab đang chọn: khung xanh — nhìn là biết đang ở hội đồng nào
      className={cn(
        "group relative flex h-9 min-w-[150px] max-w-[220px] shrink-0 items-center gap-2 !whitespace-nowrap rounded-lg border px-3 text-left text-sm transition-colors",
        active
          ? "border-[#21409A] bg-[#21409A] font-semibold text-white shadow-sm"
          : "border-slate-200 bg-white text-slate-700 hover:border-[#21409A]/50 hover:bg-blue-50/50",
        dragging && !active && "border-dashed border-[#21409A]/50",
        isOver && "bg-blue-50 text-[#21409A] ring-2 ring-[#21409A]/50",
      )}
    >
      <span className="min-w-0 flex-1 truncate">Hội đồng {index + 1}</span>
      <span
        className={cn(
          "flex shrink-0 items-center gap-1.5 text-xs font-normal tabular-nums",
          active ? "text-white/85" : "text-slate-500",
        )}
      >
        <span className="flex items-center gap-0.5">
          <Users className="h-3.5 w-3.5" aria-label="người" />
          {council.members.length}
        </span>
        <span className="flex items-center gap-0.5">
          <FileText className="h-3.5 w-3.5" aria-label="bài" />
          {council.innovations.length}
        </span>
      </span>
      {/* chỉ hội đồng còn thiếu mới có dấu (vàng); hợp lệ thì để trống cho gọn */}
      {problem && (
        <AlertTriangle
          className={cn("h-4 w-4 shrink-0", active ? "text-amber-300" : "text-amber-600")}
          aria-label={problem}
        />
      )}
    </button>
  );
}

function Zone({
  label,
  note,
  action,
  children,
}: {
  label: string;
  note?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-0 space-y-1 rounded-lg bg-white/60 p-1.5 lg:overflow-y-auto">
      <div className="flex items-center gap-2 px-1">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {note && <span className="text-xs font-medium text-amber-700">· {note}</span>}
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {children}
    </div>
  );
}

/** Chọn nhiều giảng viên / sáng kiến một lần (có tìm kiếm, chọn tất cả). */
function PickDialog({
  title,
  searchPlaceholder,
  options,
  onClose,
  onConfirm,
}: {
  title: string;
  searchPlaceholder: string;
  options: MultiSelectOption[];
  onClose: () => void;
  onConfirm: (ids: string[]) => void;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[85dvh] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-[#21409A]">{title}</DialogTitle>
        </DialogHeader>
        <MultiSelectList
          label={title}
          searchPlaceholder={searchPlaceholder}
          className="min-h-64 flex-1"
          value={picked}
          onChange={setPicked}
          options={options}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button
            className="bg-[#21409A] text-white hover:bg-[#21409A]/90"
            disabled={!picked.size}
            onClick={() => onConfirm([...picked])}
          >
            Thêm {picked.size || ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Card({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, data: { label } });
  return (
    // cả thẻ là chỗ kéo (không chỉ biểu tượng ⋮⋮); kéo ≥ 5px mới bắt đầu nên bấm nút ⋯ vẫn bình thường
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      aria-label={`Kéo ${label}`}
      className={`flex cursor-grab touch-none select-none items-center gap-1.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-sm hover:border-slate-300 hover:bg-slate-50 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21409A]/40 ${isDragging ? "opacity-40" : ""}`}
    >
      {children}
    </div>
  );
}

function CardMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* chặn sự kiện lên thẻ: bấm / Enter vào ⋯ không bắt đầu kéo */}
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0 cursor-pointer text-slate-500"
          aria-label={label}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Chuyển người / bài sang hội đồng khác; với bài: hội đồng có tác giả được đánh dấu (chỉ cảnh báo, vẫn chuyển được). */
function MoveItems({
  targets,
  councils,
  onMove,
  authors,
}: {
  targets: number[];
  councils: PlannedCouncil[];
  onMove: (to: number) => void;
  authors?: Set<string>;
}) {
  if (targets.length === 0) return null;
  return (
    <>
      <DropdownMenuLabel className="text-xs font-normal text-slate-500">Chuyển sang</DropdownMenuLabel>
      {targets.map((t) => (
        <DropdownMenuItem key={t} onSelect={() => onMove(t)}>
          Hội đồng {t + 1}
          {authors && councils[t].members.some((m) => authors.has(m.userId)) && (
            <span
              className="ml-2 rounded border border-amber-200 bg-amber-50 px-1 text-[11px] text-amber-700"
              title="Tác giả của bài là thành viên hội đồng này — vẫn chuyển được"
            >
              Có tác giả
            </span>
          )}
          <span className="ml-auto pl-3 text-xs text-slate-400 tabular-nums">
            {councils[t].members.length} người · {councils[t].innovations.length} bài
          </span>
        </DropdownMenuItem>
      ))}
    </>
  );
}

function MemberLine({ member }: { member: PlannedMember }) {
  const chip = ROLE_CHIP[member.role];
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5">
      {chip && (
        <Badge variant="outline" className={`px-1.5 text-[11px] ${chip.className}`}>
          {chip.label}
        </Badge>
      )}
      <span
        className="min-w-0 flex-1 truncate"
        title={member.departmentName ? `${member.fullName} · ${member.departmentName}` : member.fullName}
      >
        {member.fullName}
        {member.departmentName && <span className="ml-1.5 text-xs text-slate-400">{member.departmentName}</span>}
      </span>
    </span>
  );
}

function InnovationLine({ item, hasAuthor }: { item: PlannedInnovation; hasAuthor: boolean }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1">
      <span
        className="min-w-0 flex-1 truncate"
        title={item.departmentName ? `${item.innovationName} · ${item.departmentName}` : item.innovationName}
      >
        {item.innovationName}
      </span>
      {hasAuthor && (
        <Badge variant="outline" className="shrink-0 border-amber-200 bg-amber-50 text-[11px] text-amber-700">
          Có tác giả
        </Badge>
      )}
    </span>
  );
}
