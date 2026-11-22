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
 * Route Guard for role-based access control (RBAC).
 * Blocks unauthorized users, redirects to safe page (default /dashboard),
 * and triggers an explicit 403 / Access Denied warning toast.
 */
export function RoleRoute({
  children,
  allowedRoles,
  check,
  redirectTo = "/dashboard",
}: RoleRouteProps) {
  const { user, isAuthenticated, isLoadingUser } = useAuth();
  const location = useLocation();

  if (isLoadingUser) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const userRoles = getUserRoleNames(user);
  const isSuper =
    isAdmin(user) ||
    userRoles.includes("ADMIN") ||
    userRoles.includes("QUAN_TRI_VIEN_HE_THONG");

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
    // fixed toast id: sonner keeps a single toast even if this renders twice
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
