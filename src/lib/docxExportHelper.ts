import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { saveAs } from "file-saver";

/**
 * Utility hàm điền dữ liệu tự động vào file mẫu DOCX và tải về máy tính người dùng.
 * Bảo tồn 100% định dạng, căn lề, viền bảng và font Times New Roman theo thể thức NĐ 30/2020.
 *
 * @param templateUrl Đường dẫn URL tới file template docx (ví dụ: '/templates/01.MauVienChuc.docx')
 * @param data Đối tượng chứa các biến { key: value } tương ứng với placeholder {key} trong Word
 * @param outputFileName Tên file Word kết xuất khi tải về máy tính (ví dụ: '01_Phieu_danh_gia_NguyenVanA.docx')
 */
export async function exportDocxWithData(
  templateUrl: string,
  data: Record<string, unknown>,
  outputFileName: string
): Promise<void> {
  try {
    const response = await fetch(templateUrl);
    if (!response.ok) {
      throw new Error(`Không thể tải biểu mẫu gốc từ ${templateUrl}`);
    }
    const content = await response.arrayBuffer();
    const zip = new PizZip(content);
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    });

    doc.render(data);

    const outBlob = doc.getZip().generate({
      type: "blob",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    saveAs(outBlob, outputFileName);
  } catch (err: unknown) {
    console.error("Lỗi xuất file Word auto-fill:", err);
    throw err;
  }
}

