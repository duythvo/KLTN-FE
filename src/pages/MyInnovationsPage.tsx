import { useNavigate } from "react-router-dom";
import { InnovationList } from "@/features/innovations/components/InnovationList";

export default function MyInnovationsPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 md:text-3xl">Sáng kiến của tôi</h1>
          <p className="mt-2 text-sm text-gray-500">
            Quản lý và theo dõi trạng thái các sáng kiến bạn đã đăng ký
          </p>
        </div>
      </div>

      <InnovationList
        onCreateClick={() => navigate("/innovations/create")}
        onRowClick={(id) => navigate(`/innovations/${id}`)}
      />
    </div>
  );
}
