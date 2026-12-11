import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { AlertTriangle, CheckCircle2, GripVertical, MoreHorizontal } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SearchableSelect, type SearchableSelectOption } from "@/components/ui/searchable-select";
import { cn } from "@/lib/utils";
import type { CouncilMemberRole, PlannedCouncil, PlannedInnovation, PlannedMember } from "@/services/council.types";

const ROLE_CHIP: Partial<Record<CouncilMemberRole, { label: string; className: string }>> = {
  CHU_TICH: { label: "CT", className: "border-purple-200 bg-purple-50 text-purple-700" },
  THU_KY: { label: "TK", className: "border-blue-200 bg-blue-50 text-blue-700" },
};

/** Lý do hội đồng chưa hợp lệ (dưới 3 người / thiếu Chủ tịch / thiếu Thư ký), hoặc null. */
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
  addOptions: SearchableSelectOption[];
  onRename: (ci: number, name: string) => void;
  onMoveMember: (from: number, userId: string, to: number) => void;
  onMoveInnovation: (from: number, innovationId: string, to: number) => void;
  onSetRole: (ci: number, userId: string, role: CouncilMemberRole) => void;
  onRemoveMember: (ci: number, userId: string) => void;
  onAddMember: (ci: number, userId: string) => void;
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
export function PlanBoard({ councils, authoredBy, addOptions, onRename, onMoveMember, onMoveInnovation, onSetRole, onRemoveMember, onAddMember }: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor));
  const [picked, setPicked] = useState(0);
  const ci = Math.min(picked, Math.max(0, councils.length - 1));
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
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
      <div className="grid h-full min-h-0 gap-3 md:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Danh sách hội đồng" className="min-h-0 space-y-1 overflow-y-auto pr-0.5 max-md:max-h-56">
          {councils.map((c, i) => (
            <CouncilRow key={c.key} index={i} council={c} active={i === ci} dragging={!!dragging}
              conflicts={conflictsOf(c, authoredBy)} onSelect={() => setPicked(i)} />
          ))}
        </nav>

        <section aria-label={`Hội đồng ${ci + 1}`}
          className={`flex min-h-0 flex-col gap-2.5 rounded-xl border bg-slate-50/40 p-3 ${problem ? "border-amber-300" : "border-slate-200"}`}>
          <div className="space-y-1">
            <Input aria-label={`Tên hội đồng ${ci + 1}`} className="h-9 bg-white text-sm font-semibold" value={council.name}
              onChange={(e) => onRename(ci, e.target.value)} />
            <p className="text-xs text-slate-500">
              Hội đồng {ci + 1} · {council.members.length} người · {council.innovations.length} bài
              {problem && <span className="ml-1 font-medium text-amber-700">· {problem}</span>}
            </p>
          </div>

          <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto lg:grid-cols-2 lg:overflow-visible">
            <Zone label={`Thành viên (${council.members.length})`}>
              {council.members.map((m) => (
                <Card key={m.userId} id={`m|${ci}|${m.userId}`} label={m.fullName}>
                  <MemberLine member={m} />
                  <CardMenu label={`Thao tác với ${m.fullName}`}>
                    {(["CHU_TICH", "THU_KY", "UY_VIEN"] as const).filter((r) => r !== m.role).map((r) => (
                      <DropdownMenuItem key={r} onSelect={() => onSetRole(ci, m.userId, r)}>
                        Đặt {r === "CHU_TICH" ? "Chủ tịch" : r === "THU_KY" ? "Thư ký" : "Ủy viên"}
                      </DropdownMenuItem>
                    ))}
                    <MoveItems targets={others} councils={councils} onMove={(to) => onMoveMember(ci, m.userId, to)} />
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-red-600" onSelect={() => onRemoveMember(ci, m.userId)}>Gỡ khỏi hội đồng</DropdownMenuItem>
                  </CardMenu>
                </Card>
              ))}
              <SearchableSelect value="" onChange={(v) => v && onAddMember(ci, v)} disabled={addOptions.length === 0}
                placeholder={addOptions.length ? "Thêm giảng viên" : "Đã xếp hết giảng viên"} searchPlaceholder="Tìm giảng viên"
                options={addOptions} />
            </Zone>

            <Zone label={`Sáng kiến (${council.innovations.length})`}>
              {council.innovations.length === 0 && <p className="py-2 text-center text-xs text-slate-400">Chưa có sáng kiến</p>}
              {council.innovations.map((i) => (
                <Card key={i.innovationId} id={`i|${ci}|${i.innovationId}`} label={i.innovationName}>
                  <InnovationLine item={i} hasAuthor={council.members.some((m) => authoredBy.get(i.innovationId)?.has(m.userId))} />
                  {councils.length > 1 && (
                    <CardMenu label={`Chuyển ${i.innovationName}`}>
                      <MoveItems targets={others} councils={councils} onMove={(to) => onMoveInnovation(ci, i.innovationId, to)} />
                    </CardMenu>
                  )}
                </Card>
              ))}
            </Zone>
          </div>
        </section>
      </div>
      <DragOverlay>
        {dragging && <div className="w-64 cursor-grabbing truncate rounded-md border border-[#21409A]/40 bg-white px-2.5 py-1.5 text-sm shadow-lg">{dragging}</div>}
      </DragOverlay>
    </DndContext>
  );
}

/** Một dòng trong danh sách hội đồng; cũng là chỗ thả thẻ người / bài để chuyển sang hội đồng này. */
function CouncilRow({ index, council, active, dragging, conflicts, onSelect }: {
  index: number; council: PlannedCouncil; active: boolean; dragging: boolean; conflicts: number; onSelect: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `c|${index}` });
  const problem = councilProblem(council) ?? (conflicts ? `${conflicts} bài có tác giả` : null);
  return (
    <button ref={setNodeRef} type="button" onClick={onSelect} aria-current={active ? "true" : undefined}
      className={cn("flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors",
        active ? "border-[#21409A] bg-blue-50/70" : "border-slate-200 bg-white hover:bg-slate-50",
        dragging && !active && "border-dashed",
        isOver && "ring-2 ring-[#21409A]/40 bg-blue-50")}>
      {problem
        ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-label={problem} />
        : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Hợp lệ" />}
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-sm", active ? "font-semibold text-[#21409A]" : "font-medium text-slate-800")} title={council.name}>
          Hội đồng {index + 1}
        </span>
        <span className="block text-xs text-slate-500 tabular-nums">{council.members.length} người · {council.innovations.length} bài</span>
        {problem && <span className="block truncate text-xs text-amber-700">{problem}</span>}
      </span>
    </button>
  );
}

function Zone({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-h-0 space-y-1 rounded-lg bg-white/60 p-1.5 lg:overflow-y-auto">
      <p className="px-1 text-xs font-medium text-slate-500">{label}</p>
      {children}
    </div>
  );
}

function Card({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, data: { label } });
  return (
    <div ref={setNodeRef}
      className={`flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-sm ${isDragging ? "opacity-40" : ""}`}>
      <button type="button" aria-label={`Kéo ${label}`} className="cursor-grab touch-none text-slate-400 hover:text-slate-600 active:cursor-grabbing"
        {...listeners} {...attributes}>
        <GripVertical className="h-4 w-4" />
      </button>
      {children}
    </div>
  );
}

function CardMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-slate-500" aria-label={label}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

function MoveItems({ targets, councils, onMove }: { targets: number[]; councils: PlannedCouncil[]; onMove: (to: number) => void }) {
  if (targets.length === 0) return null;
  return (
    <>
      <DropdownMenuLabel className="text-xs font-normal text-slate-500">Chuyển sang</DropdownMenuLabel>
      {targets.map((t) => <DropdownMenuItem key={t} onSelect={() => onMove(t)}>
        Hội đồng {t + 1}<span className="ml-auto pl-3 text-xs text-slate-400 tabular-nums">{councils[t].members.length} người · {councils[t].innovations.length} bài</span>
      </DropdownMenuItem>)}
    </>
  );
}

function MemberLine({ member }: { member: PlannedMember }) {
  const chip = ROLE_CHIP[member.role];
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5">
      {chip && <Badge variant="outline" className={`px-1.5 text-[11px] ${chip.className}`}>{chip.label}</Badge>}
      <span className="min-w-0 flex-1 truncate" title={member.departmentName ? `${member.fullName} · ${member.departmentName}` : member.fullName}>
        {member.fullName}
        {member.departmentName && <span className="ml-1.5 text-xs text-slate-400">{member.departmentName}</span>}
      </span>
    </span>
  );
}

function InnovationLine({ item, hasAuthor }: { item: PlannedInnovation; hasAuthor: boolean }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1">
      <span className="min-w-0 flex-1 truncate" title={item.departmentName ? `${item.innovationName} · ${item.departmentName}` : item.innovationName}>{item.innovationName}</span>
      {hasAuthor && <Badge variant="outline" className="shrink-0 border-amber-200 bg-amber-50 text-[11px] text-amber-700">Có tác giả</Badge>}
    </span>
  );
}
