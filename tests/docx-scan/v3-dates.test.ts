import { describe, expect, it } from "vitest";
import { findDatePatterns, patternAt } from "@/features/templateEditorV3/datePatterns";

const parts = (text: string) =>
  findDatePatterns(text).map((m) => (m.kind === "date"
    ? m.slots.map((s) => `${s.part}=${text.slice(s.start, s.end)}${s.written ? "*" : ""}`).join(" ")
    : `year=${text.slice(m.slot.start, m.slot.end)}${m.written ? "*" : ""}`));

describe("findDatePatterns", () => {
  it("finds the blanks of 'ngày … tháng … năm …' whatever the leader characters", () => {
    expect(parts("......, ngày ....tháng....năm 2025")).toEqual(["dd=.... MM=.... yyyy=2025*"]);
    expect(parts("TP. Hồ Chí Minh, ngày ……tháng…. năm 2025")).toEqual(["dd=…… MM=…. yyyy=2025*"]);
    expect(parts("TP.HCM, ngày ..... tháng ... năm .....")).toEqual(["dd=..... MM=... yyyy=....."]);
    expect(parts("NGÀY ___ THÁNG ___ NĂM ____")).toEqual(["dd=___ MM=___ yyyy=____"]);
    expect(parts("ngày … tháng … năm …")).toEqual(["dd=… MM=… yyyy=…"]);
  });

  it("finds blanks left as spaces or tabs", () => {
    expect(parts("TP. Hồ Chí Minh, ngày     tháng     năm     ")).toEqual(["dd=      MM=      yyyy=     "]);
    expect(parts("ngày\ttháng\tnăm 2025")).toEqual(["dd=\t MM=\t yyyy=2025*"]);
    expect(parts("Hà Nội, ngày   tháng   năm")).toEqual(["dd=    MM=    yyyy="]);
    expect(parts("TP.HCM, ngày tháng năm 2025")).toEqual(["dd=  MM=  yyyy=2025*"]);
    expect(parts("ngày  tháng  năm 20…")).toEqual(["dd=   MM=   yyyy=20…"]);
    expect(parts("Báo cáo tháng    năm 2026")).toEqual(["MM=     yyyy=2026*"]);
  });

  it("finds '…/…/…' dates", () => {
    expect(parts("Ngày …/…/……")).toEqual(["dd=… MM=… yyyy=……"]);
    expect(parts("TP.HCM, …../…../20…")).toEqual(["dd=….. MM=….. yyyy=20…"]);
    expect(parts("Ngày:   /   /     ")).toEqual(["dd=   MM=    yyyy=     "]);
  });

  it("finds 'tháng … năm …' alone", () => {
    expect(parts("Báo cáo tháng ..... năm 2026")).toEqual(["MM=..... yyyy=2026*"]);
  });

  it("finds school years, blank or written", () => {
    expect(parts("NĂM HỌC 20…. - 20…..")).toEqual(["year=20…. - 20….."]);
    expect(parts("Năm học: ........ – ........")).toEqual(["year=........ – ........"]);
    expect(parts("PHIẾU ĐÁNH GIÁ Năm học 2024-2025")).toEqual(["year=2024-2025*"]);
  });

  it("leaves filled dates and plain text alone", () => {
    expect(parts("ngày 05 tháng 03 năm 2026")).toEqual([]);
    expect(parts("Họ và tên: ................")).toEqual([]);
    expect(parts("Năm sinh")).toEqual([]);
    expect(parts("Ngày tháng năm sinh: ……")).toEqual([]);
    expect(parts("Ngày tháng năm")).toEqual([]);
    expect(parts("Trong tháng năm nay")).toEqual([]);
    expect(parts("Ngày   tháng   năm sinh")).toEqual([]);
    expect(parts("Ngày tháng / năm học")).toEqual([]);
    expect(parts("05/03/2026")).toEqual([]);
    expect(parts("Điểm: ...... - ......")).toEqual([]);
  });

  it("patternAt: a sweep of any piece picks the whole line", () => {
    const text = "TP.HCM, ngày ..... tháng ... năm 2025";
    const at = text.indexOf("tháng");
    expect(patternAt(text, at, at + 5)?.kind).toBe("date");
    expect(patternAt(text, 0, 6)).toBeNull();
  });
});
