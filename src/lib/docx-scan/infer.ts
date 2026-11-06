import type { MarkerFieldType } from "../../services/formTemplate.types";
import { slug } from "./markers";

export function inferType(label: string): MarkerFieldType {
  const key = slug(label);
  const rules: [RegExp, MarkerFieldType][] = [
    [/(chu_ky|ky_ten|nguoi_ky|signature)/, "signature"],
    [/(dien_thoai|di_dong|phone|(^|_)sdt($|_)|(^|_)tel($|_))/, "tel"],
    [/(email|e_mail|thu_dien_tu)/, "email"],
    [/(cccd|cmnd|can_cuoc|chung_minh|id_number)/, "idNumber"],
    [/(ngay|date|sinh_nhat)/, "date"],
    [/(kinh_phi|so_tien|thanh_tien|don_gia|muc_luong|currency)/, "currency"],
    [/(so_luong|so_nam|so_gio|ty_le|diem|number)/, "number"],
    [/(mo_ta|noi_dung|ghi_chu|tom_tat|textarea)/, "textarea"],
  ];
  return rules.find(([pattern]) => pattern.test(key))?.[1] ?? "text";
}
