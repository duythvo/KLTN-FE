import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import { useAuth } from "@/context/AuthContext";
import { profileKeys } from "@/features/profile/hooks/useProfile";
import type { ApiResponse } from "@/services/auth.types";
import type { UserUpdateRequest, UserResponse } from "@/services/user.types";

async function updateUser(userId: string, payload: UserUpdateRequest): Promise<UserResponse> {
  const { data } = await apiClient.put<ApiResponse<UserResponse>>(`/users/${userId}`, payload);
  return data.result;
}

/**
 * Hook mutation cho PUT /users/{userId}.
 * Thành công: làm mới cache hồ sơ và cập nhật user trong AuthContext.
 *
 * Cách dùng:
 *   const { mutate: updateProfile, isPending } = useUpdateProfile();
 *   updateProfile({ fullName, email, phoneNumber });
 */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { user, refreshUser } = useAuth();

  return useMutation({
    mutationFn: (payload: UserUpdateRequest) => {
      if (!user?.id) throw new Error("User ID not available");
      return updateUser(user.id, payload);
    },
    onSuccess: async () => {
      // Làm mới cache hồ sơ để query lấy lại dữ liệu mới
      await queryClient.invalidateQueries({ queryKey: profileKeys.me() });
      // Đồng thời cập nhật user trong AuthContext
      await refreshUser();
    },
  });
}
