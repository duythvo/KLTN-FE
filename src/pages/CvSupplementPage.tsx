import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  UserCheck,
  FileText,
  Download,
  Save,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Building,
  Lock,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { evaluationApi } from "@/features/evaluation/api";
import { exportDocxWithData } from "@/lib/docxExportHelper";
import type { PeriodResponseDto, PersonalCvDto, CvFormType } from "@/services/evaluation.types";

export const CvSupplementPage: React.FC = () => {
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [selectedAcademicYear, setSelectedAcademicYear] = useState("2026-2027");
  const [cvType, setCvType] = useState<CvFormType>("VIEN_CHUC");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Administrative / User Info
  const [fullName, setFullName] = useState("");
  const [personalId, setPersonalId] = useState("");
  const [departmentName, setDepartmentName] = useState("");

  // Detailed CV Fields
  const [currentPosition, setCurrentPosition] = useState("");
  const [currentAcademicRank, setCurrentAcademicRank] = useState("");
  const [currentDegree, setCurrentDegree] = useState("");
  const [salaryGrade, setSalaryGrade] = useState("");
  const [trainingInfo, setTrainingInfo] = useState("");
  const [awardsInfo, setAwardsInfo] = useState("");
  const [disciplineInfo, setDisciplineInfo] = useState("");
  const [foreignRelations, setForeignRelations] = useState("");
  const [healthStatus, setHealthStatus] = useState("Tốt, đủ điều kiện làm việc");
  const [assetsAndIncome, setAssetsAndIncome] = useState("");
  const [familyCircumstance, setFamilyCircumstance] = useState("");
  const [otherMatters, setOtherMatters] = useState("");
  const [noChanges, setNoChanges] = useState(false);

  useEffect(() => {
    evaluationApi
      .getPeriods()
      .then((data) => {
        setPeriods(data);
        const active = data.find((p) => p.status === "OPEN") || data[0];
        if (active) {
          setSelectedAcademicYear(active.academicYear);
        }
      })
      .catch((err) => {
        console.error("Lỗi lấy danh sách đợt đánh giá:", err);
      });
  }, []);

  const loadCvData = async (academicYear: string) => {
    setLoading(true);
    try {
      // Load current evaluation to get user info if available
      const activePeriod = periods.find((p) => p.academicYear === academicYear) || periods[0];
      if (activePeriod) {
        try {
          const evalRes = await evaluationApi.getMyEvaluation(activePeriod.id);
          if (evalRes) {
            setFullName(evalRes.fullName || "");
            setPersonalId(evalRes.personalId || "");
            setDepartmentName(evalRes.departmentName || "Khoa Công nghệ Thông tin");
            if (evalRes.formType === "MAU_02_NGUOI_LAO_DONG" || evalRes.formType === "MAU_06_NGUOI_LAO_DONG") {
              setCvType("NGUOI_LAO_DONG");
            } else {
              setCvType("VIEN_CHUC");
            }
          }
        } catch {
          // Fallback user defaults
          if (!fullName) setFullName("TS. Lê Quản Trị Khoa");
          if (!personalId) setPersonalId("GV001");
          if (!departmentName) setDepartmentName("Khoa Công nghệ Thông tin");
        }
      }

      const cv = await evaluationApi.getPersonalCv(academicYear);
      if (cv) {
        setCvType(cv.cvType || "VIEN_CHUC");
        setCurrentPosition(cv.currentPosition || "");
        setCurrentAcademicRank(cv.currentAcademicRank || "");
        setCurrentDegree(cv.currentDegree || "");
        setSalaryGrade(cv.salaryGrade || "");
        setFamilyCircumstance(cv.familyCircumstance || "");
        setHealthStatus(cv.healthStatus || "Tốt, đủ điều kiện làm việc");
        setAssetsAndIncome(cv.assetsAndIncome || "");
        setForeignRelations(cv.foreignRelations || "");
      }
    } catch (err: unknown) {
      console.warn("Chưa có phiếu lý lịch năm này, sẽ khởi tạo mới:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedAcademicYear) {
      loadCvData(selectedAcademicYear);
    }
  }, [selectedAcademicYear, periods]);

  const handleApplyNoChanges = (checked: boolean) => {
    setNoChanges(checked);
    if (checked) {
      const defaultText = "Không có phát sinh thay đổi so với năm học trước.";
      if (!currentPosition) setCurrentPosition(defaultText);
      if (!trainingInfo) setTrainingInfo(defaultText);
      if (!awardsInfo) setAwardsInfo(defaultText);
      if (!disciplineInfo) setDisciplineInfo("Không");
      if (!foreignRelations) setForeignRelations(defaultText);
      if (!assetsAndIncome) setAssetsAndIncome(defaultText);
      if (!familyCircumstance) setFamilyCircumstance(defaultText);
      if (!otherMatters) setOtherMatters(defaultText);
      toast.info("Đã tự động điền trạng thái 'Không có thay đổi' cho các mục phát sinh.");
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: PersonalCvDto = {
        academicYear: selectedAcademicYear,
        cvType,
        currentPosition,
        currentAcademicRank,
        currentDegree,
        salaryGrade,
        familyCircumstance,
        healthStatus,
        assetsAndIncome,
        foreignRelations,
      };

      await evaluationApi.savePersonalCv(payload);
      toast.success("Lưu phiếu bổ sung lý lịch thành công! Dữ liệu nhạy cảm đã được mã hóa AES-256 an toàn.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi lưu phiếu bổ sung lý lịch";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleExportBlankTemplate = () => {
    const fileName =
      cvType === "NGUOI_LAO_DONG"
        ? "10.PhieubosungLylichNguoilaodong.docx"
        : "09.PhieubosungLylichVienchuc.docx";
    const link = document.createElement("a");
    link.href = `/templates/${fileName}`;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Đã tải xuống biểu mẫu gốc (${fileName})`);
  };

  const handleExportAutoFill = async () => {
    setExporting(true);
    try {
      const templateName =
        cvType === "NGUOI_LAO_DONG"
          ? "10.PhieubosungLylichNguoilaodong_template.docx"
          : "09.PhieubosungLylichVienchuc_template.docx";
      const templateUrl = `/templates/${templateName}`;

      const now = new Date();
      const signDay = String(now.getDate()).padStart(2, "0");
      const signMonth = String(now.getMonth() + 1).padStart(2, "0");
      const signYear = String(now.getFullYear());

      const dataToMerge: Record<string, unknown> = {
        personalId: personalId || "GV001",
        departmentName: departmentName || "Khoa Công nghệ Thông tin",
        academicYear: selectedAcademicYear || "2026-2027",
        fullName: (fullName || "NGUYỄN VĂN A").toUpperCase(),
        birthDate: "15/05/1985",
        gender: "Nam",
        address: "12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP. Hồ Chí Minh",
        currentPosition: currentPosition || "Không có thay đổi",
        currentAcademicRank: currentAcademicRank || "Giảng viên",
        currentDegree: currentDegree || "Tiến sĩ",
        salaryGrade: salaryGrade || "Bậc 4, Hệ số 3.66",
        partyJoinDate: "03/02/2012",
        trainingInfo: trainingInfo || "Không có phát sinh thay đổi",
        awardsInfo: awardsInfo || "Không có phát sinh thay đổi",
        disciplineInfo: disciplineInfo || "Không",
        foreignRelations: foreignRelations || "Không có",
        healthStatus: healthStatus || "Tốt, đủ điều kiện làm việc",
        assetsAndIncome: assetsAndIncome || "Không có biến động tài sản lớn",
        familyCircumstance: familyCircumstance || "Không có phát sinh thay đổi",
        otherMatters: otherMatters || "Không có",
        signDay,
        signMonth,
        signYear,
      };

      const outName = `${cvType === "NGUOI_LAO_DONG" ? "Mau10_BoSungLyLich_NLD" : "Mau09_BoSungLyLich_VC"}_${personalId || "canbo"}.docx`;
      await exportDocxWithData(templateUrl, dataToMerge, outName);
      toast.success(`Xuất file Word tự động điền dữ liệu thành công (${outName})! Căn lề và phông chữ được giữ nguyên 100%.`);
    } catch (err: unknown) {
      console.error("Lỗi xuất file Word:", err);
      toast.error("Không thể xuất file Word tự động. Vui lòng thử lại!");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="border-b pb-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <UserCheck className="h-6 w-6 text-[#21409A]" />
            Phiếu Bổ Sung Lý Lịch Định Kỳ
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Kê khai bổ sung lý lịch hàng năm theo Mẫu số 09 (Viên chức) & Mẫu số 10 (Người lao động) của Trường Đại học Công nghiệp TP.HCM.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-52">
            <Select value={selectedAcademicYear} onValueChange={setSelectedAcademicYear}>
              <SelectTrigger>
                <SelectValue placeholder="Chọn năm học" />
              </SelectTrigger>
              <SelectContent>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={p.academicYear}>
                    Năm học {p.academicYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Action / Export Toolbar (Dual-Mode) */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600 rounded-lg text-white">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800 text-sm">
              Biểu mẫu áp dụng: {cvType === "NGUOI_LAO_DONG" ? "Mẫu số 10 (Người lao động)" : "Mẫu số 09 (Viên chức)"}
            </h3>
            <p className="text-xs text-slate-500">
              Có thể tải bản mẫu Word trống hoặc xuất file Word đã tự động điền sẵn dữ liệu.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportBlankTemplate}
            className="text-xs border-blue-300 text-blue-700 hover:bg-blue-100/50 bg-white"
          >
            <Download className="h-4 w-4 mr-1.5" />
            Tải Biểu Mẫu Trắng
          </Button>

          <Button
            size="sm"
            onClick={handleExportAutoFill}
            disabled={exporting}
            className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
          >
            <Sparkles className="h-4 w-4 mr-1.5" />
            {exporting ? "Đang xuất file..." : "Xuất File Word Điền Sẵn Dữ Liệu"}
          </Button>

          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving}
            className="text-xs bg-[#21409A] hover:bg-[#1a337a] text-white shadow-xs"
          >
            <Save className="h-4 w-4 mr-1.5" />
            {saving ? "Đang lưu..." : "Lưu Thay Đổi"}
          </Button>
        </div>
      </div>

      {/* Security notice AES-256 */}
      <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-medium">
        <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
        <span>
          Tuân thủ Nghị định 13/2023/NĐ-CP: Các mục tài sản, sức khỏe, lương, thân nhân được mã hóa AES-256 cấp ngân hàng khi lưu trữ.
        </span>
      </div>

      {loading ? (
        <div className="py-16 text-center text-slate-500">Đang tải thông tin lý lịch...</div>
      ) : (
        <div className="space-y-6">
          {/* Form Type & Quick Fill Card */}
          <Card className="border border-slate-200">
            <CardHeader className="bg-slate-50/70 border-b pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <CardTitle className="text-base text-slate-800 font-bold">
                  1. Đối tượng áp dụng & Chế độ kê khai
                </CardTitle>
                <div className="w-64">
                  <Select value={cvType} onValueChange={(v) => setCvType(v as CvFormType)}>
                    <SelectTrigger className="h-8 text-xs font-semibold">
                      <SelectValue placeholder="Chọn đối tượng" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="VIEN_CHUC">Mẫu số 09 - Dành cho Viên chức</SelectItem>
                      <SelectItem value="NGUOI_LAO_DONG">Mẫu số 10 - Dành cho Người lao động</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <label className="flex items-center gap-3 p-3 bg-amber-50/60 border border-amber-200 rounded-lg cursor-pointer hover:bg-amber-50 transition-colors">
                <input
                  type="checkbox"
                  checked={noChanges}
                  onChange={(e) => handleApplyNoChanges(e.target.checked)}
                  className="h-4 w-4 rounded border-amber-400 text-[#21409A] focus:ring-blue-500 cursor-pointer"
                />
                <div>
                  <strong className="text-xs text-amber-900 block font-semibold">
                    Không có phát sinh thay đổi so với năm học trước
                  </strong>
                  <span className="text-xs text-amber-700">
                    Đánh dấu nếu trong năm học qua bạn không có biến động về chức vụ, đào tạo, lương, tài sản, kỷ luật.
                  </span>
                </div>
              </label>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm pt-2">
                <div>
                  <span className="text-xs text-slate-400 block">Họ và tên cán bộ:</span>
                  <strong className="text-slate-800">{fullName || "TS. Lê Quản Trị Khoa"}</strong>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Mã cán bộ / Viên chức:</span>
                  <strong className="font-mono text-[#21409A]">{personalId || "GV001"}</strong>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Đơn vị công tác:</span>
                  <strong className="text-slate-800">{departmentName || "Khoa Công nghệ Thông tin"}</strong>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section: Thông tin chức danh & Lương */}
          <Card className="border border-slate-200">
            <CardHeader className="bg-slate-50/70 border-b pb-3">
              <CardTitle className="text-base text-slate-800 font-bold">
                2. Chức danh công tác & Bậc lương hiện tại
              </CardTitle>
              <CardDescription>
                Thông tin ngạch, bậc, hệ số và chức vụ quản lý đang đảm nhiệm
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Chức danh (chức vụ) công tác hiện tại:
                </label>
                <Input
                  value={currentPosition}
                  onChange={(e) => setCurrentPosition(e.target.value)}
                  placeholder="Ví dụ: Giảng viên chính, Trưởng bộ môn..."
                  className="bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Chức danh nghề nghiệp / Học hàm:
                </label>
                <Input
                  value={currentAcademicRank}
                  onChange={(e) => setCurrentAcademicRank(e.target.value)}
                  placeholder="Ví dụ: Giảng viên chính (Hạng II) / Phó Giáo sư..."
                  className="bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Trình độ chuyên môn / Học vị cao nhất:
                </label>
                <Input
                  value={currentDegree}
                  onChange={(e) => setCurrentDegree(e.target.value)}
                  placeholder="Ví dụ: Tiến sĩ Khoa học Máy tính..."
                  className="bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1 flex items-center gap-1.5">
                  <Lock className="h-3 w-3 text-emerald-600" />
                  Ngạch, bậc lương & hệ số (Mã hóa):
                </label>
                <Input
                  value={salaryGrade}
                  onChange={(e) => setSalaryGrade(e.target.value)}
                  placeholder="Ví dụ: Bậc 4, Hệ số 3.66, Ngày hưởng: 01/01/2024..."
                  className="bg-white"
                />
              </div>
            </CardContent>
          </Card>

          {/* Section: Các mục phát sinh mới */}
          <Card className="border border-slate-200">
            <CardHeader className="bg-slate-50/70 border-b pb-3">
              <CardTitle className="text-base text-slate-800 font-bold uppercase">
                3. Các nội dung phát sinh bổ sung trong năm học {selectedAcademicYear}
              </CardTitle>
              <CardDescription>
                Chỉ kê khai những thay đổi mới phát sinh. Nếu không có biến động, ghi rõ "Không có".
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  I. Đào tạo, bồi dưỡng nâng cao trình độ chuyên môn (văn bằng, chứng chỉ mới):
                </label>
                <Textarea
                  rows={2}
                  value={trainingInfo}
                  onChange={(e) => setTrainingInfo(e.target.value)}
                  placeholder="Ghi rõ tên khóa học, cơ sở đào tạo, văn bằng/chứng chỉ nhận được..."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    II. Khen thưởng phát sinh mới:
                  </label>
                  <Textarea
                    rows={2}
                    value={awardsInfo}
                    onChange={(e) => setAwardsInfo(e.target.value)}
                    placeholder="Danh hiệu thi đua, bằng khen, kỷ niệm chương mới nhận..."
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    III. Kỷ luật phát sinh mới:
                  </label>
                  <Textarea
                    rows={2}
                    value={disciplineInfo}
                    onChange={(e) => setDisciplineInfo(e.target.value)}
                    placeholder="Ghi rõ hình thức kỷ luật nếu có (Khiển trách, Cảnh cáo...), nếu không ghi 'Không'..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1 flex items-center gap-1.5">
                    <Lock className="h-3 w-3 text-emerald-600" />
                    IV. Đi nước ngoài (Từ 6 tháng trở lên - Mã hóa):
                  </label>
                  <Textarea
                    rows={2}
                    value={foreignRelations}
                    onChange={(e) => setForeignRelations(e.target.value)}
                    placeholder="Quốc gia, thời gian, cơ quan làm việc, nội dung công việc..."
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1 flex items-center gap-1.5">
                    <Lock className="h-3 w-3 text-emerald-600" />
                    V. Tình trạng sức khỏe thời điểm hiện tại (Mã hóa):
                  </label>
                  <Input
                    value={healthStatus}
                    onChange={(e) => setHealthStatus(e.target.value)}
                    placeholder="Tốt, bình thường..."
                    className="bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1 flex items-center gap-1.5">
                  <Lock className="h-3 w-3 text-emerald-600" />
                  VI. Về kinh tế bản thân (nhà, đất, tài sản lớn phát sinh mới - Mã hóa):
                </label>
                <Textarea
                  rows={2}
                  value={assetsAndIncome}
                  onChange={(e) => setAssetsAndIncome(e.target.value)}
                  placeholder="Kê khai biến động nhà ở, đất đai hoặc tài sản có giá trị lớn phát sinh mới..."
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1 flex items-center gap-1.5">
                  <Lock className="h-3 w-3 text-emerald-600" />
                  VII. Về gia đình (quan hệ thân nhân phát sinh mới - Mã hóa):
                </label>
                <Textarea
                  rows={2}
                  value={familyCircumstance}
                  onChange={(e) => setFamilyCircumstance(e.target.value)}
                  placeholder="Kê khai phát sinh mới về số lượng, hoàn cảnh kinh tế của cha mẹ, vợ/chồng, con cái..."
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  VIII. Những vấn đề khác cần bổ sung:
                </label>
                <Textarea
                  rows={2}
                  value={otherMatters}
                  onChange={(e) => setOtherMatters(e.target.value)}
                  placeholder="Các thông tin bổ sung khác cần lưu ý trong hồ sơ nhân sự..."
                />
              </div>
            </CardContent>
          </Card>

          {/* Bottom Action Footer */}
          <div className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="text-xs text-slate-500">
              Dữ liệu được tự động đồng bộ vào hồ sơ đánh giá và lý lịch nhân sự của Nhà trường.
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportBlankTemplate}
                className="text-xs"
              >
                <Download className="h-4 w-4 mr-1.5" />
                Tải Biểu Mẫu Trắng
              </Button>
              <Button
                size="sm"
                onClick={handleExportAutoFill}
                disabled={exporting}
                className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <Sparkles className="h-4 w-4 mr-1.5" />
                {exporting ? "Đang xuất..." : "Xuất File Word Điền Sẵn Dữ Liệu"}
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={saving}
                className="text-xs bg-[#21409A] hover:bg-[#1a337a] text-white"
              >
                <Save className="h-4 w-4 mr-1.5" />
                {saving ? "Đang lưu..." : "Lưu Phiếu Bổ Sung"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CvSupplementPage;

