import { PageHeader } from "@/components/common/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { formTemplateApi } from "@/features/formTemplates/api";
import { rememberReturnPath } from "@/lib/sessionGuard";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";

function filename(disposition: string): string {
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
  if (utf8) {
    try {
      return decodeURIComponent(utf8);
    } catch {
      /* dùng tên file thường */
    }
  }
  return /filename="([^"]+)"/i.exec(disposition)?.[1] || "Tệp đính kèm";
}

/** Trang mở file đính kèm theo token (cần đăng nhập). */
export default function FormAttachmentPage() {
  const { token = "" } = useParams();
  const { isAuthenticated, isLoadingUser } = useAuth();
  const location = useLocation();
  const [objectUrl, setObjectUrl] = useState<{ token: string; url: string } | null>(null);
  const file = useQuery({
    queryKey: ["form-attachment", token],
    enabled: isAuthenticated && !isLoadingUser && !!token,
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const response = await formTemplateApi.downloadAttachment(token, signal);
      return { blob: response.data, name: filename(String(response.headers["content-disposition"] || "")) };
    },
  });
  useEffect(() => {
    if (!isLoadingUser && !isAuthenticated) rememberReturnPath(location.pathname);
  }, [isLoadingUser, isAuthenticated, location.pathname]);
  useEffect(() => {
    if (!file.data) return;
    const url = URL.createObjectURL(file.data.blob);
    setObjectUrl({ token, url });
    return () => URL.revokeObjectURL(url);
  }, [file.data, token]);

  if (!isLoadingUser && !isAuthenticated) return <Navigate to="/login" replace />;
  const url = objectUrl?.token === token ? objectUrl.url : null;
  const type = file.data?.blob.type.split(";")[0];
  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-5 bg-white p-5 md:p-8">
      <PageHeader
        title={file.data?.name || "Tệp đính kèm"}
        breadcrumbs={[{ label: file.data?.name || "Tệp đính kèm" }]}
      />
      {(isLoadingUser || file.isPending || (file.isSuccess && !url)) && (
        <p role="status" className="text-slate-600">
          Đang mở tệp…
        </p>
      )}
      {file.isError && (
        <p role="alert" className="text-red-700">
          Không mở được tệp. Liên kết có thể không hợp lệ hoặc tệp đã bị xoá.
        </p>
      )}
      {url && file.data && (
        <>
          <a
            href={url}
            download={file.data.name}
            className="inline-block rounded-md bg-[#21409A] px-4 py-2.5 font-medium text-white"
          >
            Tải tệp xuống
          </a>
          {type === "application/pdf" ? (
            <iframe
              src={url}
              title={`Xem ${file.data.name}`}
              className="h-[78vh] w-full rounded border border-slate-200"
            />
          ) : type === "image/png" || type === "image/jpeg" ? (
            <img src={url} alt={file.data.name} className="block max-h-[78vh] max-w-full object-contain" />
          ) : (
            <p className="text-slate-600">Tải tệp xuống để mở bằng ứng dụng phù hợp.</p>
          )}
        </>
      )}
    </main>
  );
}
