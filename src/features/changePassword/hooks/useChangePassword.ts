import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type { ChangePasswordRequest } from "@/services/user.types";

async function changePasswordApi(payload: ChangePasswordRequest): Promise<void> {
  await apiClient.put<ApiResponse<string>>("/users/change-password", payload);
}

/**
 * Hook mutation cho PUT /users/change-password.
 * Người đã đăng nhập đổi mật khẩu sau khi xác minh mật khẩu cũ.
 *
 * Cách dùng:
 *   const { mutate: changePassword, isPending, isSuccess } = useChangePassword();
 *   changePassword({ oldPassword: "old", newPassword: "new" });
 */
export function useChangePassword() {
  return useMutation({
    mutationFn: changePasswordApi,
  });
}
