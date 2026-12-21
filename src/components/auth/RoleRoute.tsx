import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { getUserRoleNames, isAdmin } from "@/lib/roleUtils";

interface RoleRouteProps {
  children?: React.ReactNode;
  allowedRoles?: string[];
  check?: (roles: string[], user: any) => boolean;
  redirectTo?: string;
}

/**
 * Chặn route theo vai trò (RBAC).
 * Người không có quyền bị chuyển về trang an toàn (mặc định /dashboard) kèm thông báo 403 / Không có quyền.
 */
export function RoleRoute({ children, allowedRoles, check, redirectTo = "/dashboard" }: RoleRouteProps) {
  const { user, isAuthenticated, isLoadingUser } = useAuth();
  const location = useLocation();

  if (isLoadingUser) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const userRoles = getUserRoleNames(user);
  const isSuper = isAdmin(user) || userRoles.includes("ADMIN");

  let hasPermission = isSuper;
  if (!hasPermission) {
    if (allowedRoles && allowedRoles.length > 0) {
      hasPermission = allowedRoles.some((r) => userRoles.includes(r));
    } else if (check) {
      hasPermission = check(userRoles, user);
    } else {
      hasPermission = true;
    }
  }

  if (!hasPermission) {
    // id toast cố định: sonner chỉ giữ một toast dù component render hai lần
    toast.warning("Truy cập bị từ chối: Bạn không có quyền truy cập trang này", {
      id: "rbac-access-denied",
      description: "Yêu cầu quyền quản trị hoặc vai trò phù hợp.",
      duration: 4000,
    });
    return <Navigate to={redirectTo} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

export default RoleRoute;
