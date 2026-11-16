import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
// @ts-ignore
import ImageModule from "docxtemplater-image-module-free";
import { saveAs } from "file-saver";

const TRANSPARENT_1X1_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

function base64ToUint8Array(base64: string): Uint8Array {
  try {
    if (!base64 || typeof base64 !== "string") {
      return base64ToUint8Array(TRANSPARENT_1X1_PNG);
    }
    const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, "").trim();
    // Validate base64 string format (no XML tags, no special chars)
    if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      console.warn("Dữ liệu ảnh không phải base64 hợp lệ, chuyển về ảnh trong suốt");
      const fallbackClean = TRANSPARENT_1X1_PNG.split(",")[1];
      const binaryString = window.atob(fallbackClean);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      return bytes;
    }
    const binaryString = window.atob(cleanBase64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  } catch (err) {
    console.warn("Lỗi decode base64, sử dụng ảnh rỗng an toàn:", err);
    const fallbackClean = TRANSPARENT_1X1_PNG.split(",")[1];
    const binaryString = window.atob(fallbackClean);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }
}

export async function convertImageUrlToDataUrl(url: string): Promise<string> {
  if (!url) return "";
  if (url.startsWith("data:image")) return url;
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.warn("Could not convert image URL to data URL:", url, e);
    return "";
  }
}

/**
 * Utility hàm điền dữ liệu tự động vào file mẫu DOCX và tải về máy tính người dùng.
 * Hỗ trợ chèn ảnh chữ ký điện tử trực tiếp vào khối chữ ký.
 * Bảo tồn 100% định dạng, căn lề, viền bảng và font Times New Roman theo thể thức NĐ 30/2020.
 *
 * @param templateUrl Đường dẫn URL tới file template docx (ví dụ: '/templates/01.MauVienChuc_template.docx')
 * @param data Đối tượng chứa các biến { key: value } tương ứng với placeholder {key} hoặc {%key} trong Word
 * @param outputFileName Tên file Word kết xuất khi tải về máy tính (ví dụ: '01_Phieu_danh_gia_NguyenVanA.docx')
 */
/**
 * Sinh Blob file Word (.docx) từ template và dữ liệu mà không tự động tải xuống.
 * Dùng khi cần đóng gói file vào file ZIP hoặc xử lý nhị phân.
 */
export async function generateDocxBlobWithData(
  templateUrl: string,
  data: Record<string, unknown>
): Promise<Blob> {
  const response = await fetch(templateUrl);
  if (!response.ok) {
    throw new Error(`Không thể tải biểu mẫu gốc từ ${templateUrl}`);
  }
  const content = await response.arrayBuffer();
  const zip = new PizZip(content);

  // Xử lý các trường ảnh chữ ký nếu là URL thì fetch sang Base64
  const resolvedData: Record<string, unknown> = { ...data };
  for (const key of Object.keys(resolvedData)) {
    const val = resolvedData[key];
    if (typeof val === "string" && (key.toLowerCase().includes("signature") || key.toLowerCase().includes("photo"))) {
      if (val.startsWith("http://") || val.startsWith("https://") || val.startsWith("/api/")) {
        resolvedData[key] = await convertImageUrlToDataUrl(val);
      }
    }
  }

  const TRANSPARENT_1X1_PNG =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

  const imageOpts = {
    centered: false,
    getImage: (tagValue: string) => {
      if (!tagValue || typeof tagValue !== "string" || !tagValue.startsWith("data:image")) {
        return base64ToUint8Array(TRANSPARENT_1X1_PNG);
      }
      return base64ToUint8Array(tagValue);
    },
    getSize: (_img: unknown, tagValue: string) => {
      if (!tagValue || tagValue === TRANSPARENT_1X1_PNG) {
        return [1, 1];
      }
      return [160, 65];
    },
  };

  const imageModule = new ImageModule(imageOpts);

  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    modules: [imageModule],
  });

  doc.render(resolvedData);

  return doc.getZip().generate({
    type: "blob",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

/**
 * Xuất file Word (.docx) từ template có sẵn trên public folder và tự động kích hoạt tải về máy tính.
 * @param templateUrl Đường dẫn đến file template Word (ví dụ: '/templates/Mau_01_template.docx')
 * @param data Đối tượng chứa các biến { key: value } tương ứng với placeholder {key} hoặc {%key} trong Word
 * @param outputFileName Tên file Word kết xuất khi tải về máy tính (ví dụ: '01_Phieu_danh_gia_NguyenVanA.docx')
 */
export async function exportDocxWithData(
  templateUrl: string,
  data: Record<string, unknown>,
  outputFileName: string
): Promise<void> {
  try {
    const outBlob = await generateDocxBlobWithData(templateUrl, data);
    saveAs(outBlob, outputFileName);
  } catch (err: unknown) {
    console.error("Lỗi xuất file Word auto-fill:", err);
    throw err;
  }
}
