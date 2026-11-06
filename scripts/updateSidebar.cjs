const fs = require("fs");
const path = require("path");

const filePath = path.resolve(__dirname, "..", "src", "layouts", "Sidebar.tsx");
let content = fs.readFileSync(filePath, "utf8");

const marker = 'label: "Kê khai đánh giá (Mẫu 01/02)",';
const itemEnd = 'isMatch: (p: string) => p === "/evaluation/my-dossier",\r\n        },';
const itemEndLF = 'isMatch: (p: string) => p === "/evaluation/my-dossier",\n        },';

const newItem = `
        {
          label: "Bổ sung lý lịch (Mẫu 09/10)",
          to: "/evaluation/cv-supplement",
          icon: UserCheck,
          show: isStaffUser || isSuperUser,
          isMatch: (p: string) => p === "/evaluation/cv-supplement",
        },`;

if (content.includes(itemEnd)) {
  content = content.replace(itemEnd, itemEnd + newItem);
  fs.writeFileSync(filePath, content, "utf8");
  console.log("Updated Sidebar.tsx (CRLF)");
} else if (content.includes(itemEndLF)) {
  content = content.replace(itemEndLF, itemEndLF + newItem.replace(/\r\n/g, "\n"));
  fs.writeFileSync(filePath, content, "utf8");
  console.log("Updated Sidebar.tsx (LF)");
} else {
  console.log("Could not find insertion marker in Sidebar.tsx");
}

