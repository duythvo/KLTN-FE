import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";

/**
 * Wraps AuthContext.logout() in a React Query mutation.
 * Handles isPending state so the UI can show a loading indicator while
 * the POST /auth/logout call is in-flight.
 *
 * Usage:
 *   const { mutate: logout, isPending } = useLogout();
 *   <button onClick={() => logout()}>Đăng xuất</button>
 */
export function useLogout() {
  const { logout } = useAuth();

  return useMutation({
    mutationFn: () => logout(),
  });
}
