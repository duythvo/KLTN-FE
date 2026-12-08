import { PageLoading } from "@/components/common/PageLoading";
import { useAuth } from "@/context/AuthContext";
import { useActivePeriod } from "@/features/evaluation/useActivePeriod";
import { canUseEvaluation, canUseInnovation } from "@/lib/roleUtils";
import { canAccessPath } from "@/lib/routeAccess";
import { Navigate } from "react-router-dom";

/**
 * Trang đầu sau đăng nhập: chỉ vào được một phân hệ thì vào thẳng phân hệ đó; vào được cả hai thì có đợt đánh giá
 * đang mở → Tổng quan Đánh giá, không thì Trang chủ như trước.
 */
export function HomeRedirect() {
  const { user, isLoadingUser } = useAuth();
  const { activePeriod, loading } = useActivePeriod(canUseEvaluation(user));
  if (!user) return isLoadingUser ? <PageLoading /> : <Navigate to="/dashboard" replace />; // chưa đăng nhập: trang chủ tự chuyển về đăng nhập
  if (!canUseEvaluation(user)) return <Navigate to="/dashboard" replace />;
  if (!canUseInnovation(user)) return <Navigate to="/evaluation/dashboard" replace />;
  if (loading) return <PageLoading />;
  return <Navigate to={activePeriod && canAccessPath(user, "/evaluation/dashboard") ? "/evaluation/dashboard" : "/dashboard"} replace />;
}
