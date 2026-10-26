import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type { ChangePasswordRequest } from "@/services/user.types";

async function changePasswordApi(payload: ChangePasswordRequest): Promise<void> {
  await apiClient.put<ApiResponse<string>>("/users/change-password", payload);
}

/**
 * Mutation hook for PUT /users/change-password.
 * Allows an authenticated user to change their password by verifying their old password first.
 *
 * Usage:
 *   const { mutate: changePassword, isPending, isSuccess } = useChangePassword();
 *   changePassword({ oldPassword: "old", newPassword: "new" });
 */
export function useChangePassword() {
  return useMutation({
    mutationFn: changePasswordApi,
  });
}
