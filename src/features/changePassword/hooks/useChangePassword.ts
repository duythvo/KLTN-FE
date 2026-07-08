import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type { PasswordCreationRequest } from "@/services/user.types";

async function createPassword(payload: PasswordCreationRequest): Promise<void> {
  await apiClient.post<ApiResponse<null>>("/users/create-password", payload);
}

/**
 * Mutation hook for POST /users/create-password.
 * Used when the user wants to set or change their password.
 * Password must be at least 6 characters (enforced by the API).
 *
 * Usage:
 *   const { mutate: changePassword, isPending, isSuccess } = useChangePassword();
 *   changePassword({ password: "newSecret" });
 */
export function useChangePassword() {
  return useMutation({
    mutationFn: createPassword,
  });
}
