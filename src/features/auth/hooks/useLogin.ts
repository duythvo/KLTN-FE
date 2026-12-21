import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import type { AuthenticationRequest } from "@/services/auth.types";

/**
 * Bọc login() của AuthContext trong mutation React Query để component có sẵn
 * trạng thái isPending / isError / error.
 *
 * Cách dùng:
 *   const { mutate: login, isPending, error } = useLogin();
 *   login({ personalId, password });
 */
export function useLogin() {
  const { login } = useAuth();

  return useMutation({
    mutationFn: (credentials: AuthenticationRequest) => login(credentials),
  });
}
