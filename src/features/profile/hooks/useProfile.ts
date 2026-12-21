import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/services/auth.types";
import type { UserResponse } from "@/services/user.types";

/** Query key của hồ sơ cá nhân. */
export const profileKeys = {
  all: ["profile"] as const,
  me: () => [...profileKeys.all, "me"] as const,
};

async function fetchMyInfo(): Promise<UserResponse> {
  const { data } = await apiClient.get<ApiResponse<UserResponse>>("/users/my-info");
  return data.result;
}

/**
 * Lấy hồ sơ của chính người đang đăng nhập.
 *
 * Cách dùng:
 *   const { data: profile, isLoading } = useProfile();
 */
export function useProfile() {
  return useQuery({
    queryKey: profileKeys.me(),
    queryFn: fetchMyInfo,
    staleTime: 5 * 60 * 1000,
  });
}
