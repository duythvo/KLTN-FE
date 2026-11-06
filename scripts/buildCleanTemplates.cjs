const fs = require("fs");
const path = require("path");
const PizZip = require("pizzip");

function makeParagraph(text, isBold = false) {
  return `<w:p><w:pPr><w:spacing w:after="120"/><w:ind w:firstLine="720"/><w:jc w:val="both"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="27"/><w:szCs w:val="27"/>${isBold ? '<w:b/><w:bCs/>' : ''}</w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="27"/><w:szCs w:val="27"/>${isBold ? '<w:b/><w:bCs/>' : ''}</w:rPr><w:t>${text}</w:t></w:r></w:p>`;
}

function processTemplate(inputFile, outputFile, isMau02 = false) {
  const inputPath = path.resolve(__dirname, "..", "..", "..", "docs", "vienchuc", "Bieumau", inputFile);
  const outputPath = path.resolve(__dirname, "..", "public", "templates", outputFile);

  const content = fs.readFileSync(inputPath, "binary");
  const zip = new PizZip(content);
  let xml = zip.files["word/document.xml"].asText();

  const prefix = xml.substring(0, xml.indexOf("<w:p"));
  const suffix = xml.substring(xml.lastIndexOf("</w:p>") + 6);
  const paragraphs = xml.match(/<w:p [^>]*>[\s\S]*?<\/w:p>|<w:p>[\s\S]*?<\/w:p>/g) || [];

  console.log(`Processing ${inputFile}: found ${paragraphs.length} paragraphs.`);

  let lastLabel = "";

  const updatedParagraphs = paragraphs.map((p, idx) => {
    const text = p.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

    // 1. Tiêu đề Năm học
    if (text.includes("PHIẾU ĐÁNH GIÁ")) {
      const titleName = isMau02
        ? "PHIẾU ĐÁNH GIÁ, XẾP LOẠI CHẤT LƯỢNG NGƯỜI LAO ĐỘNG"
        : "PHIẾU ĐÁNH GIÁ, XẾP LOẠI CHẤT LƯỢNG VIÊN CHỨC";
      return `<w:p><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:after="120"/><w:jc w:val="center"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr><w:t>${titleName}</w:t></w:r><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:bCs/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr><w:br/><w:t>Năm học: {academicYear}</w:t></w:r></w:p>`;
    }

    // 2. Họ và tên
    if (text.startsWith("Họ và tên:")) {
      return `<w:p><w:pPr><w:spacing w:after="120"/><w:ind w:firstLine="720"/><w:jc w:val="both"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr><w:t>Họ và tên: </w:t></w:r><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:bCs/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr><w:t>{fullName}</w:t></w:r></w:p>`;
    }

    // 3. Chức vụ, chức danh
    if (text.includes("Chức vụ, chức danh:") || text.includes("Chức danh nghề nghiệp:")) {
      const label = isMau02 ? "Chức danh nghề nghiệp: " : "Chức vụ, chức danh: ";
      return `<w:p><w:pPr><w:spacing w:after="120"/><w:ind w:firstLine="720"/><w:jc w:val="both"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr><w:t>${label}</w:t></w:r><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr><w:t>{position}</w:t></w:r></w:p>`;
    }

    // 4. Đơn vị công tác
    if (text.startsWith("Đơn vị công tác:")) {
      return `<w:p><w:pPr><w:spacing w:after="120"/><w:ind w:firstLine="720"/><w:jc w:val="both"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr><w:t>Đơn vị công tác: </w:t></w:r><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr><w:t>{departmentName}</w:t></w:r></w:p>`;
    }

    // Check labels
    if (text.startsWith("1. Chính trị tư tưởng:")) {
      lastLabel = "politicalIdeology";
      return p;
    }
    if (text.startsWith("2. Đạo đức, lối sống:")) {
      lastLabel = "ethicsLifestyle";
      return p;
    }
    if (text.startsWith("3. Tác phong, lề lối làm việc:")) {
      lastLabel = "workStyle";
      return p;
    }
    if (text.startsWith("4. Ý thức tổ chức kỷ luật:")) {
      lastLabel = "disciplineSense";
      return p;
    }
    if (text.startsWith("5. Kết quả thực hiện chức trách, nhiệm vụ được giao")) {
      lastLabel = "taskPerformance";
      return p;
    }
    if (text.startsWith("6. Thái độ phục vụ phụ huynh")) {
      lastLabel = "serviceAttitude";
      return p;
    }
    if (text.startsWith("7. Kết quả hoạt động của cơ quan")) {
      lastLabel = "unitOperationResult";
      return p;
    }
    if (text.startsWith("8. Năng lực lãnh đạo, quản lý:")) {
      lastLabel = "leadershipCapacity";
      return p;
    }
    if (text.startsWith("9. Năng lực tập hợp, đoàn kết:")) {
      lastLabel = "solidarityCapacity";
      return p;
    }
    if (text.startsWith("1. Tự nhận xét ưu, khuyết điểm:")) {
      lastLabel = "strengthsWeaknessesRemedies";
      return p;
    }
    if (text.startsWith("2. Tự xếp loại chất lượng:")) {
      lastLabel = "selfRating";
      return p;
    }

    // Dotted placeholder
    if (lastLabel && (text.startsWith("...") || text.startsWith("…") || text.includes("......."))) {
      const tag = `{${lastLabel}}`;
      lastLabel = "";
      return makeParagraph(tag);
    }

    // Date signature of the self-evaluator (around index 30-45)
    if (text.includes("ngày ....tháng....năm") || text.includes("ngày ....tháng")) {
      return `<w:p><w:pPr><w:spacing w:after="120"/><w:jc w:val="right"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:i/><w:iCs/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:i/><w:iCs/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr><w:t>TP. Hồ Chí Minh, ngày {signDay} tháng {signMonth} năm {signYear}</w:t></w:r></w:p>`;
    }

    return p;
  });

  const newXml = prefix + updatedParagraphs.join("") + suffix;
  zip.file("word/document.xml", newXml);
  const buffer = zip.generate({ type: "nodebuffer" });
  fs.writeFileSync(outputPath, buffer);
  console.log(`Generated ${outputFile} successfully. Size: ${buffer.length}`);
}

processTemplate("01.MauVienChuc.docx", "01.MauVienChuc_template.docx", false);
processTemplate("02.MauNguoiLaodong.docx", "02.MauNguoiLaodong_template.docx", true);
