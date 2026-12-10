import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, MoreHorizontal } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SearchableSelect, type SearchableSelectOption } from "@/components/ui/searchable-select";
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

/**
 * Bảng sắp xếp phương án: mỗi hội đồng một cột; kéo thẻ người / sáng kiến sang cột khác để chuyển
 * (người chỉ thả vào vùng người, bài chỉ thả vào vùng bài). Nút ⋯ trên mỗi thẻ làm được mọi việc bằng bàn phím.
 */
export function PlanBoard({ councils, authoredBy, addOptions, onRename, onMoveMember, onMoveInnovation, onSetRole, onRemoveMember, onAddMember }: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return;
    const [kind, from, id] = String(active.id).split("|");
    const [zone, to] = String(over.id).split("|");
    if (zone !== kind || from === to) return;
    if (kind === "m") onMoveMember(Number(from), id, Number(to));
    else onMoveInnovation(Number(from), id, Number(to));
  };

  const others = (ci: number) => councils.map((_, i) => i).filter((i) => i !== ci);

  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {councils.map((council, ci) => {
          const problem = councilProblem(council);
          return (
            <section key={council.key} aria-label={`Hội đồng ${ci + 1}`}
              className={`flex flex-col gap-3 rounded-xl border bg-white p-3 shadow-xs ${problem ? "border-amber-300" : "border-slate-200"}`}>
              <div className="space-y-1">
                <Input aria-label={`Tên hội đồng ${ci + 1}`} className="h-9 font-semibold" value={council.name}
                  onChange={(e) => onRename(ci, e.target.value)} />
                <p className="text-xs text-slate-500">
                  Hội đồng {ci + 1} · {council.members.length} người · {council.innovations.length} bài
                  {problem && <span className="ml-1 font-medium text-amber-700">· {problem}</span>}
                </p>
              </div>

              <Zone id={`m|${ci}`} label="Thành viên">
                {council.members.map((m) => (
                  <Card key={m.userId} id={`m|${ci}|${m.userId}`} label={m.fullName}>
                    <MemberLine member={m} />
                    <CardMenu label={`Thao tác với ${m.fullName}`}>
                      {(["CHU_TICH", "THU_KY", "UY_VIEN"] as const).filter((r) => r !== m.role).map((r) => (
                        <DropdownMenuItem key={r} onSelect={() => onSetRole(ci, m.userId, r)}>
                          Đặt {r === "CHU_TICH" ? "Chủ tịch" : r === "THU_KY" ? "Thư ký" : "Ủy viên"}
                        </DropdownMenuItem>
                      ))}
                      <MoveItems targets={others(ci)} onMove={(to) => onMoveMember(ci, m.userId, to)} />
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-red-600" onSelect={() => onRemoveMember(ci, m.userId)}>Gỡ khỏi hội đồng</DropdownMenuItem>
                    </CardMenu>
                  </Card>
                ))}
                <SearchableSelect value="" onChange={(v) => v && onAddMember(ci, v)} disabled={addOptions.length === 0}
                  placeholder={addOptions.length ? "Thêm giảng viên" : "Đã xếp hết giảng viên"} searchPlaceholder="Tìm giảng viên"
                  options={addOptions} />
              </Zone>

              <Zone id={`i|${ci}`} label="Sáng kiến">
                {council.innovations.length === 0 && <p className="py-2 text-center text-xs text-slate-400">Kéo sáng kiến vào đây</p>}
                {council.innovations.map((i) => (
                  <Card key={i.innovationId} id={`i|${ci}|${i.innovationId}`} label={i.innovationName}>
                    <InnovationLine item={i} hasAuthor={council.members.some((m) => authoredBy.get(i.innovationId)?.has(m.userId))} />
                    {councils.length > 1 && (
                      <CardMenu label={`Chuyển ${i.innovationName}`}>
                        <MoveItems targets={others(ci)} onMove={(to) => onMoveInnovation(ci, i.innovationId, to)} />
                      </CardMenu>
                    )}
                  </Card>
                ))}
              </Zone>
            </section>
          );
        })}
      </div>
    </DndContext>
  );
}

function Zone({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`space-y-1.5 rounded-lg p-1.5 transition-colors ${isOver ? "bg-blue-50 ring-2 ring-[#21409A]/30" : "bg-slate-50"}`}>
      <p className="px-1 text-xs font-medium text-slate-500">{label}</p>
      {children}
    </div>
  );
}

function Card({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform) }}
      className={`flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-sm ${isDragging ? "relative z-20 shadow-lg" : ""}`}>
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

function MoveItems({ targets, onMove }: { targets: number[]; onMove: (to: number) => void }) {
  if (targets.length === 0) return null;
  return (
    <>
      <DropdownMenuLabel className="text-xs font-normal text-slate-500">Chuyển sang</DropdownMenuLabel>
      {targets.map((t) => <DropdownMenuItem key={t} onSelect={() => onMove(t)}>Hội đồng {t + 1}</DropdownMenuItem>)}
    </>
  );
}

function MemberLine({ member }: { member: PlannedMember }) {
  const chip = ROLE_CHIP[member.role];
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5">
      {chip && <Badge variant="outline" className={`px-1.5 text-[11px] ${chip.className}`}>{chip.label}</Badge>}
      <span className="min-w-0 flex-1 truncate" title={member.departmentName ?? undefined}>
        {member.fullName}<span className="ml-1 text-xs text-slate-500">{member.departmentName ?? ""}</span>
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
