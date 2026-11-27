import { Link } from "react-router-dom";
import { CheckCircle2, Vote } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { VoteSessionResponseDto } from "@/services/evaluation.types";
import { COUNTDOWN_SECONDS, ROUND_TITLES, timeLeftLabel, useOpenVotes, useSecondsLeft } from "./api";

/** Shows every vote that is open for the signed-in user (unit meeting rounds and the school council vote). */
export function OpenVoteBanner() {
  const votes = useOpenVotes();
  if (!votes.data?.length) return null;
  return (
    <div className="space-y-2">
      {votes.data.map(s => <OpenVoteRow key={s.id} session={s} />)}
    </div>
  );
}

function OpenVoteRow({ session }: { session: VoteSessionResponseDto }) {
  const left = useSecondsLeft(session.expiresAt);
  const href = session.departmentId ? "/evaluation/unit-voting" : "/council/voting-room";
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <Vote className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Đang bỏ phiếu: {session.kind ? ROUND_TITLES[session.kind] : session.title}
          </p>
          <p className="text-xs text-slate-600">
            {session.title}{session.expiresAt ? ` · ${left >= COUNTDOWN_SECONDS ? "kết thúc" : "còn"} ${timeLeftLabel(left, session.expiresAt)}` : ""}
          </p>
        </div>
      </div>
      {session.hasVoted ? (
        <span className="flex items-center gap-1 text-sm font-medium text-emerald-700"><CheckCircle2 className="h-4 w-4" />Bạn đã bỏ phiếu</span>
      ) : (
        <Button asChild size="sm" className="bg-[#21409A] text-white hover:bg-[#1b347d]">
          <Link to={href}>Vào bỏ phiếu</Link>
        </Button>
      )}
    </div>
  );
}
