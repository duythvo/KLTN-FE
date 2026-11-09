// "Mở được bằng Microsoft Word": XML checks alone missed a file Word refused to open, so the browser tests also open
// their .docx outputs with the real Word (hidden, read-only, no repair). Skipped when Word is not available
// (non-Windows, no Office) or with SKIP_WORD_CHECK=1.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const WORD_PATHS = [
  "C:/Program Files/Microsoft Office/root/Office16/WINWORD.EXE",
  "C:/Program Files (x86)/Microsoft Office/root/Office16/WINWORD.EXE",
];
export const wordAvailable = () => process.platform === "win32" && !process.env.SKIP_WORD_CHECK && WORD_PATHS.some((p) => existsSync(p));

/** Throws when Word cannot open one of the files; returns the per-file report lines. */
export function assertOpensInWord(...files) {
  if (!wordAvailable()) {
    console.log("• (bỏ qua kiểm tra mở bằng MS Word: máy không có Word)");
    return [];
  }
  const script = path.resolve("tests/acceptance/word-open.ps1");
  const out = execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, ...files.map((f) => path.resolve(f))],
    { encoding: "utf8", timeout: 180000 }).trim().split(/\r?\n/).filter(Boolean);
  const failed = out.filter((l) => !l.startsWith("OK"));
  if (failed.length || out.length !== files.length) throw new Error(`MS Word không mở được file:\n${(failed.length ? failed : out).join("\n")}`);
  return out;
}
