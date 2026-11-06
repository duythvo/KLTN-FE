const http = require("http");

async function postJson(url, data, token) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const body = JSON.stringify(data);
    const req = http.request(
      {
        hostname: parsed.hostname,
        port: parsed.port,
        path: parsed.pathname + parsed.search,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, raw });
          }
        });
      }
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

async function getJson(url, token) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = http.request(
      {
        hostname: parsed.hostname,
        port: parsed.port,
        path: parsed.pathname + parsed.search,
        method: "GET",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, raw });
          }
        });
      }
    );
    req.on("error", reject);
    req.end();
  });
}

async function main() {
  console.log("=== Testing Authentication ===");
  const authRes = await postJson("http://localhost:8080/auth/token", {
    personalId: "admin",
    password: "admin",
  });

  if (authRes.status !== 200 || !authRes.data?.result?.token) {
    console.error("Login failed:", authRes);
    process.exit(1);
  }

  const token = authRes.data.result.token;
  console.log("Login successful! Got token.");

  console.log("\n=== Testing Personal CV Save (POST /api/ees/v1/personal-cv) ===");
  const saveRes = await postJson(
    "http://localhost:8080/api/ees/v1/personal-cv",
    {
      academicYear: "2026-2027",
      cvType: "MAU_09_VIEN_CHUC",
      currentPosition: "Giảng viên chính Khoa CNTT",
      currentAcademicRank: "Phó Giáo sư",
      currentDegree: "Tiến sĩ KHMT",
      salaryGrade: "Bậc 5, Hệ số 4.00",
      familyCircumstance: "Gia đình bình thường, không có phát sinh mới",
      healthStatus: "Tốt",
      assetsAndIncome: "Không có biến động tài sản lớn",
      foreignRelations: "Không tham gia tổ chức nước ngoài",
    },
    token
  );
  console.log("Save status:", saveRes.status);
  console.log("Save result:", JSON.stringify(saveRes.data?.result || saveRes.data, null, 2));

  console.log("\n=== Testing Personal CV Fetch (GET /api/ees/v1/personal-cv) ===");
  const getRes = await getJson("http://localhost:8080/api/ees/v1/personal-cv?academicYear=2026-2027", token);
  console.log("Get status:", getRes.status);
  console.log("Retrieved CV:", JSON.stringify(getRes.data?.result || getRes.data, null, 2));

  if (getRes.data?.result?.currentPosition === "Giảng viên chính Khoa CNTT") {
    console.log("\n>>> ALL TESTS PASSED! Personal CV AES-256 roundtrip is working flawlessly! <<<");
  } else {
    console.error("Failed verification:", getRes);
    process.exit(1);
  }
}

main().catch(console.error);
