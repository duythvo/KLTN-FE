import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import type { AuthenticationRequest } from "@/services/auth.types";

/**
 * Wraps the AuthContext login() in a React Query mutation so components
 * get isPending / isError / error states for free.
 *
 * Usage:
 *   const { mutate: login, isPending, error } = useLogin();
 *   login({ personalId, password });
 */
export function useLogin() {
  const { login } = useAuth();

  return useMutation({
    mutationFn: (credentials: AuthenticationRequest) => login(credentials),
  });
}
