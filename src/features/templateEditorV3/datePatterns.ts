/**
 * "Ngày … tháng … năm …" and "năm học 20…. - 20….." lines of Vietnamese forms.
 *
 * A date line has one blank per part (the words "ngày", "tháng", "năm" stay as written), so a date variable is
 * placed as several content controls with the same tag, each showing one part (w:dateFormat dd / MM / yyyy).
 * KLTN-BE SdtFillService already fills such controls part by part. A written year ("năm 2025") is a blank too:
 * left as is the form would be wrong next year.
 * A school year blank ("20…. - 20…..", "năm học 2024-2025") becomes one text variable filled "2025-2026".
 */
export type DatePart = "dd" | "MM" | "yyyy";

export interface DateSlot {
  part: DatePart;
  /** offsets in the paragraph text (end exclusive) */
  start: number;
  end: number;
  /** the year is printed ("2025") instead of a blank */
  written?: boolean;
}

export type DateMatch =
  | { kind: "date"; start: number; end: number; text: string; slots: DateSlot[] }
  | { kind: "academicYear"; start: number; end: number; text: string; slot: { start: number; end: number }; written: boolean };

/** A blank: dots, ellipsis or underscores (a single "…" counts), possibly with spaces inside ("… . ."). */
const BLANK = String.raw`(?:…|[._]{2,})(?:[ \u00a0]*(?:…|[._]))*`;
const SP = String.raw`[ \u00a0]*`;

const DATE = new RegExp(String.raw`ngày${SP}(${BLANK})${SP}tháng${SP}(${BLANK})${SP}năm${SP}(${BLANK}|\d{4})`, "giu");
const MONTH_YEAR = new RegExp(String.raw`tháng${SP}(${BLANK})${SP}năm${SP}(${BLANK}|\d{4})`, "giu");
/** "20…. - 20….." / "…… - ……" (a "20" printed before a blank belongs to the blank) */
const SCHOOL_BLANK = new RegExp(String.raw`((?:(?:19|20)${SP})?${BLANK})${SP}[-–]${SP}((?:(?:19|20)${SP})?${BLANK})`, "gu");
/** "năm học 2024-2025" printed in a title */
const SCHOOL_WRITTEN = new RegExp(String.raw`năm học${SP}((?:19|20)\d{2}${SP}[-–]${SP}(?:19|20)\d{2})`, "giu");

/** Start/end of capture group `i` of a match made with the "d" flag. */
const group = (m: RegExpExecArray, i: number) => m.indices![i] as [number, number];

/** Every date / school-year blank of a paragraph, in text order, without overlaps. */
export function findDatePatterns(text: string): DateMatch[] {
  const found: DateMatch[] = [];
  const taken: [number, number][] = [];
  const free = (s: number, e: number) => taken.every(([a, b]) => e <= a || s >= b);
  const add = (m: DateMatch) => { found.push(m); taken.push([m.start, m.end]); };

  for (const m of text.matchAll(withIndices(DATE))) {
    const [d, mo, y] = [group(m, 1), group(m, 2), group(m, 3)];
    const written = /^\d{4}$/.test(m[3]);
    add({ kind: "date", start: m.index, end: m.index + m[0].length, text: m[0], slots: [
      { part: "dd", start: d[0], end: d[1] }, { part: "MM", start: mo[0], end: mo[1] }, { part: "yyyy", start: y[0], end: y[1], written },
    ] });
  }
  for (const m of text.matchAll(withIndices(MONTH_YEAR))) {
    if (!free(m.index, m.index + m[0].length)) continue;
    const [mo, y] = [group(m, 1), group(m, 2)];
    add({ kind: "date", start: m.index, end: m.index + m[0].length, text: m[0], slots: [
      { part: "MM", start: mo[0], end: mo[1] }, { part: "yyyy", start: y[0], end: y[1], written: /^\d{4}$/.test(m[2]) },
    ] });
  }
  for (const m of text.matchAll(withIndices(SCHOOL_BLANK))) {
    const start = group(m, 1)[0], end = group(m, 2)[1];
    // a bare "…… - ……" is a school year only right after "năm học" or with "20" printed on both sides
    const century = /^(19|20)/.test(m[1]) && /^(19|20)/.test(m[2]);
    if (!free(start, end) || !(century || /năm học[ \u00a0]*:?[ \u00a0]*$/iu.test(text.slice(Math.max(0, start - 20), start)))) continue;
    add({ kind: "academicYear", start, end, text: text.slice(start, end), slot: { start, end }, written: false });
  }
  for (const m of text.matchAll(withIndices(SCHOOL_WRITTEN))) {
    const [start, end] = group(m, 1);
    if (!free(start, end)) continue;
    add({ kind: "academicYear", start, end, text: text.slice(start, end), slot: { start, end }, written: true });
  }
  return found.sort((a, b) => a.start - b.start);
}

function withIndices(re: RegExp) {
  return new RegExp(re.source, re.flags.includes("d") ? re.flags : re.flags + "d");
}

/** The pattern a selection [from, to) touches (a sweep of "ngày" or of "tháng …" picks the whole line). */
export function patternAt(text: string, from: number, to: number): DateMatch | null {
  return findDatePatterns(text).find((m) => from < m.end && to > m.start) ?? null;
}

/** Variable name suggested for a date line: the signer named under it is not known here, so "ngay_ky" / "nam_hoc". */
export function suggestedDateName(match: DateMatch): { base: string; label: string } {
  if (match.kind === "academicYear") return { base: "nam_hoc", label: "Năm học" };
  return match.slots.length === 2 ? { base: "thang_nam", label: "Tháng năm" } : { base: "ngay_ky", label: "Ngày ký" };
}
