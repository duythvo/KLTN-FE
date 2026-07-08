import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import { useAuth } from "@/context/AuthContext";
import { profileKeys } from "@/features/profile/hooks/useProfile";
import type { ApiResponse } from "@/services/auth.types";
import type { UserUpdateRequest, UserResponse } from "@/services/user.types";

async function updateUser(
  userId: string,
  payload: UserUpdateRequest
): Promise<UserResponse> {
  const { data } = await apiClient.put<ApiResponse<UserResponse>>(
    `/users/${userId}`,
    payload
  );
  return data.result;
}

/**
 * Mutation hook for PUT /users/{userId}.
 * On success: invalidates the profile cache and refreshes AuthContext user.
 *
 * Usage:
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
      // Invalidate profile cache so the query re-fetches fresh data
      await queryClient.invalidateQueries({ queryKey: profileKeys.me() });
      // Also refresh the global AuthContext user object
      await refreshUser();
    },
  });
}
