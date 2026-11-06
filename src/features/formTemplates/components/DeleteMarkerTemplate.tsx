import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { formTemplateApi } from "../api";

export function DeleteMarkerTemplate({ id, name, disabled, onDeleted }: { id:string; name:string; disabled?:boolean; onDeleted:()=>void }) {
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const cache=useQueryClient();
  return <><Button variant="outline" className="border-red-300 text-red-700 hover:bg-red-50" disabled={disabled} onClick={()=>{setError("");setOpen(true);}}><Trash2 className="mr-2 size-4"/>Xóa template</Button>
    <Dialog open={open} onOpenChange={value=>{if(!busy)setOpen(value);}}><DialogContent className="min-w-0 sm:max-w-lg">
      <DialogHeader><DialogTitle>Xóa template đã cấu hình?</DialogTitle><DialogDescription className="break-words [overflow-wrap:anywhere]">Template “{name}”, các phiên bản, dữ liệu điền và tài liệu đã tạo liên quan sẽ bị xóa. Thao tác này không thể hoàn tác.</DialogDescription></DialogHeader>
      {error&&<p role="alert" className="text-red-700">{error}</p>}
      <DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setOpen(false)}>Hủy</Button><Button className="bg-red-700 text-white hover:bg-red-800" disabled={busy} onClick={()=>{setBusy(true);setError("");void formTemplateApi.delete(id).then(async()=>{await cache.invalidateQueries();setOpen(false);onDeleted();}).catch(()=>setError("Không xóa được template. Vui lòng thử lại.")).finally(()=>setBusy(false));}}>{busy?"Đang xóa…":"Xác nhận xóa"}</Button></DialogFooter>
    </DialogContent></Dialog>
  </>;
}
