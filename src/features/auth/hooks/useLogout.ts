import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";

/**
 * Bọc AuthContext.logout() trong mutation React Query.
 * Có trạng thái isPending để giao diện hiện đang xử lý
 * trong lúc gọi POST /auth/logout.
 *
 * Cách dùng:
 *   const { mutate: logout, isPending } = useLogout();
 *   <button onClick={() => logout()}>Đăng xuất</button>
 */
export function useLogout() {
  const { logout } = useAuth();

  return useMutation({
    mutationFn: () => logout(),
  });
}
