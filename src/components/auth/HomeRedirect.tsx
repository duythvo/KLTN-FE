import { PageLoading } from "@/components/common/PageLoading";
import { useAuth } from "@/context/AuthContext";
import { useActivePeriod } from "@/features/evaluation/useActivePeriod";
import { canAccessPath } from "@/lib/routeAccess";
import { Navigate } from "react-router-dom";

/** Trang đầu sau đăng nhập: có đợt đánh giá đang mở thì vào thẳng Tổng quan Đánh giá, không thì Trang chủ như trước. */
export function HomeRedirect() {
  const { user, isLoadingUser } = useAuth();
  const { activePeriod, loading } = useActivePeriod();
  if (!user) return isLoadingUser ? <PageLoading /> : <Navigate to="/dashboard" replace />; // chưa đăng nhập: trang chủ tự chuyển về đăng nhập
  if (loading) return <PageLoading />;
  return <Navigate to={activePeriod && canAccessPath(user, "/evaluation/dashboard") ? "/evaluation/dashboard" : "/dashboard"} replace />;
}
