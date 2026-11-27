import { useAuth } from "@/context/AuthContext";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { loginTarget } from "@/lib/sessionGuard";
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
// Real IUH official logos
import iuhLogoFull from "@/assets/1. Logo chính thức/Logo chính thức.webp";
import iuhLogoMark from "@/assets/2. Logo rút gọn/Logo rút gọn.webp";

/**
 * LoginPage
 * Full-screen IUH-branded login page using real university logos.
 * Default export enables React.lazy() code-splitting.
 */
function LoginPage() {
  const { isAuthenticated, isLoadingUser } = useAuth();
  const navigate = useNavigate();
  const { search } = useLocation();

  useEffect(() => {
    // Preload dashboard page chunk in background so navigation after login is instant
    import("@/pages/DashboardStatisticsPage");
  }, []);

  useEffect(() => {
    if (!isLoadingUser && isAuthenticated) {
      navigate(loginTarget(search), { replace: true });
    }
  }, [isAuthenticated, isLoadingUser, navigate, search]);

  return (
    <div className="auth-page relative flex min-h-screen overflow-hidden">

      {/* ── Left decorative panel (desktop only) ───────────────────────── */}
      <div className="hidden lg:flex lg:w-[45%] flex-col items-center justify-center bg-[#21409A] px-10 py-12 2xl:px-16 relative overflow-hidden">
        {/* Background pattern blobs */}
        <div className="absolute -top-24 -left-24 h-72 w-72 2xl:h-96 2xl:w-96 rounded-full bg-white/5" />
        <div className="absolute bottom-0 right-0 h-64 w-64 2xl:h-80 2xl:w-80 2xl:translate-x-1/4 2xl:translate-y-1/4 rounded-full bg-[#FDB924]/10" />
        <div className="absolute top-1/2 -left-10 h-40 w-40 rounded-full bg-white/5" />

        {/* Logo mark (yellow-white variant works on dark bg) */}
        <img
          src={iuhLogoMark}
          alt="IUH Logo"
          className="relative z-10 mb-8 h-28 2xl:mb-10 2xl:h-36 w-auto object-contain brightness-0 invert"
        />

        <div className="relative z-10 text-center">
          <h2 className="text-2xl 2xl:text-3xl font-bold text-white leading-snug">
            Hệ thống Quản lý Sáng kiến
            <br />
            và Đánh giá Viên chức IUH
          </h2>
          <p className="mt-3 text-sm 2xl:mt-4 2xl:text-base text-white/60 max-w-xs 2xl:max-w-md mx-auto leading-relaxed">
            Nền tảng quản lý sáng kiến và đánh giá, xếp loại viên chức
            của Đại học Công nghiệp TP. Hồ Chí Minh.
          </p>
        </div>

        {/* Bottom university name */}
        <div className="relative z-10 mt-12 text-center">
          <p className="text-xs 2xl:text-sm text-white/40 uppercase tracking-widest">
            Industrial University of Ho Chi Minh City
          </p>
        </div>
      </div>

      {/* ── Right login panel ───────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col items-center justify-center bg-[#F4F6FB] px-4 py-8 sm:px-8">

        {/* Card */}
        <div className="w-full max-w-md 2xl:max-w-lg rounded-2xl bg-white shadow-lg ring-1 ring-slate-200">

          {/* Card header — IUH official logo */}
          <div className="flex flex-col items-center border-b border-slate-100 px-8 pt-8 pb-6 2xl:px-10 2xl:pt-10">
            <img
              src={iuhLogoFull}
              alt="Industrial University of Ho Chi Minh City"
              className="h-16 2xl:h-20 w-auto object-contain"
            />
            <p className="mt-3 text-center text-xs text-slate-400 leading-relaxed">
              Hệ thống Quản lý Sáng kiến và Đánh giá Viên chức IUH
            </p>
          </div>

          {/* Form body */}
          <div className="px-8 py-7 2xl:px-10 2xl:py-9">
            <div className="mb-6">
              <h1 className="text-xl 2xl:text-2xl font-bold text-slate-900">Đăng nhập</h1>
            </div>
            <LoginForm />
          </div>

          {/* Card footer */}
          <div className="border-t border-slate-100 px-8 py-4 2xl:px-10 2xl:py-5 text-center">
            <p className="text-xs text-slate-400">
              © {new Date().getFullYear()} Đại học Công nghiệp TP.HCM
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
