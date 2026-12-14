import { Navigate } from "react-router-dom";

/** Trang đầu sau đăng nhập: Trang chủ (chưa đăng nhập thì Trang chủ tự chuyển về đăng nhập). */
export function HomeRedirect() {
  return <Navigate to="/dashboard" replace />;
}
