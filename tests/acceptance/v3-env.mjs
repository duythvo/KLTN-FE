// Isolated acceptance environment for the Word v3 template editor (Phase 7).
//   node tests/acceptance/v3-env.mjs up     → throwaway Postgres (docker, port 55432) + KLTN-BE on :8099
//   node tests/acceptance/v3-env.mjs down   → stops KLTN-BE and removes the throwaway database
// Nothing touches the shared dev database: the datasource is overridden on the command line, files go to the
// separate MinIO bucket "kltn-acceptance" of the local MinIO (docker-compose of KLTN-BE).
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";

const BE = process.env.KLTN_BE || "../KLTN-BE";
const OUT = "tests/acceptance/out";
const DB = "kltn-acceptance-db";
const API = "http://localhost:8099";
const PID = `${OUT}/backend.pid`;
mkdirSync(OUT, { recursive: true });
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts }).trim();

async function waitFor(check, what, seconds) {
  for (let i = 0; i < seconds; i++) {
    if (await check().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Hết thời gian chờ ${what}`);
}

async function up() {
  const running = sh("docker", ["ps", "-a", "--filter", `name=^${DB}$`, "--format", "{{.Status}}"]);
  if (!running) sh("docker", ["run", "-d", "--name", DB, "-e", "POSTGRES_DB=kltn", "-e", "POSTGRES_USER=kltn", "-e", "POSTGRES_PASSWORD=kltn", "-p", "55432:5432", "postgres:17-alpine"]);
  else if (!running.startsWith("Up")) sh("docker", ["start", DB]);
  await waitFor(async () => sh("docker", ["exec", DB, "pg_isready", "-U", "kltn"]).includes("accepting"), "Postgres", 60);
  console.log("• Postgres tạm: localhost:55432/kltn");

  if (await fetch(`${API}/auth/introspect`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then(() => true).catch(() => false)) {
    console.log(`• KLTN-BE đã chạy ở ${API}`);
    return;
  }
  if (!existsSync(`${BE}/target/classes/fit/iuh/KltnBeApplication.class`)) execFileSync(process.platform === "win32" ? "mvnw.cmd" : "./mvnw", ["-q", "-o", "compile"], { cwd: BE, stdio: "inherit", shell: process.platform === "win32" });
  if (!existsSync(`${BE}/target/cp.txt`)) execFileSync(process.platform === "win32" ? "mvnw.cmd" : "./mvnw", ["-q", "-o", "dependency:build-classpath", "-Dmdep.outputFile=target/cp.txt"], { cwd: BE, stdio: "inherit", shell: process.platform === "win32" });
  const cp = [`${BE}/target/classes`, readFileSync(`${BE}/target/cp.txt`, "utf8").trim()].join(path.delimiter);
  rmSync(`${OUT}/backend.log`, { force: true });
  const child = spawn("java", ["-cp", cp, `-Dlogging.file.name=${OUT}/backend.log`, "fit.iuh.KltnBeApplication",
    "--server.port=8099",
    "--spring.datasource.url=jdbc:postgresql://localhost:55432/kltn", "--spring.datasource.username=kltn", "--spring.datasource.password=kltn",
    "--minio.bucket-name=kltn-acceptance", "--migration.minio.enabled=false", "--spring.jpa.show-sql=false",
    "--app.cors.allowed-origins=http://localhost:5199,http://127.0.0.1:5199"], { detached: true, stdio: "ignore", windowsHide: true });
  child.unref();
  writeFileSync(PID, String(child.pid));
  let exited = null;
  child.on("exit", (code) => { exited = code; });
  // ready = the seeded demo account can log in (roles and users are created on startup)
  await waitFor(async () => {
    if (exited !== null) {
      console.error(`KLTN-BE dừng với mã ${exited}, xem ${OUT}/backend.log`);
      process.exit(1);
    }
    const res = await fetch(`${API}/auth/token`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ personalId: "superadmin", password: "password123" }) });
    return res.ok;
  }, "KLTN-BE", 240);
  console.log(`• KLTN-BE (DB tạm, bucket kltn-acceptance): ${API}  log: ${OUT}/backend.log`);
}

function down() {
  if (existsSync(PID)) {
    const pid = Number(readFileSync(PID, "utf8"));
    try { process.platform === "win32" ? sh("taskkill", ["/PID", String(pid), "/T", "/F"]) : process.kill(-pid); } catch { /* already stopped */ }
    rmSync(PID);
    console.log("• Đã dừng KLTN-BE nghiệm thu");
  }
  try { sh("docker", ["rm", "-f", DB]); console.log("• Đã xoá Postgres tạm"); } catch { /* not running */ }
}

const cmd = process.argv[2];
if (cmd === "up") await up();
else if (cmd === "down") down();
else console.log("Dùng: node tests/acceptance/v3-env.mjs up|down");
