/**
 * "Ngày … tháng … năm …" and "năm học 20…. - 20….." lines of Vietnamese forms.
 *
 * A date line has one blank per part (the words "ngày", "tháng", "năm" stay as written), so a date variable is
 * placed as several content controls with the same tag, each showing one part (w:dateFormat dd / MM / yyyy).
 * KLTN-BE SdtFillService already fills such controls part by part. A written year ("năm 2025") is a blank too:
 * left as is the form would be wrong next year.
 * Blanks may be leaders (…, ..., ___) or plain white space / tabs, and "…/…/…" dates are found too.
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
  | {
      kind: "academicYear";
      start: number;
      end: number;
      text: string;
      slot: { start: number; end: number };
      written: boolean;
    };

/** A blank: dots, ellipsis or underscores (a single "…" counts), possibly with spaces inside ("… . ."). */
const BLANK = String.raw`(?:…|[._]{2,})(?:[ \u00a0]*(?:…|[._]))*`;
const SP = String.raw`[ \u00a0]*`;
/** A part: a leader blank, or nothing but white space between the words ("ngày     tháng     năm"). */
const PART = String.raw`(?:${SP}(${BLANK})${SP}|([ \u00a0\t]+))`;
/** The year: leader blank, "20…" (century printed), written year, or white space (2+, a tab, or up to the line end). */
const YEAR = String.raw`(?:${SP}((?:(?:19|20)${SP})?${BLANK}|\d{4})|([ \u00a0\t]*$|[ \u00a0]*\t[ \u00a0\t]*|[ \u00a0]{2,}))`;
/** "năm sinh", "năm học", "tháng năm nay": the words are a label, not blanks */
const NO_WORD = String.raw`(?![ \u00a0]?\p{L})`;

const DATE = new RegExp(String.raw`ngày${PART}tháng${PART}năm${NO_WORD}${YEAR}`, "giu");
const MONTH_YEAR = new RegExp(String.raw`tháng${PART}năm${NO_WORD}${YEAR}`, "giu");
/** "ngày …/…/……", "…/…/20…", "Ngày:    /    /      " */
const SLASH_PART = String.raw`(${BLANK}|[ \u00a0\t]{2,})`;
const SLASH = new RegExp(
  String.raw`(?:ngày${SP}:?${SP})?${SLASH_PART}/${SLASH_PART}/((?:(?:19|20)${SP})?${BLANK}|[ \u00a0\t]{2,}|[ \u00a0\t]*$)`,
  "giu",
);
/** "20…. - 20….." / "…… - ……" (a "20" printed before a blank belongs to the blank) */
const SCHOOL_BLANK = new RegExp(
  String.raw`((?:(?:19|20)${SP})?${BLANK})${SP}[-–]${SP}((?:(?:19|20)${SP})?${BLANK})`,
  "gu",
);
/** "năm học 2024-2025" printed in a title */
const SCHOOL_WRITTEN = new RegExp(String.raw`năm học${SP}((?:19|20)\d{2}${SP}[-–]${SP}(?:19|20)\d{2})`, "giu");

/** Start/end of capture group `i` of a match made with the "d" flag. */
const group = (m: RegExpExecArray, i: number) => m.indices![i] as [number, number];
/** Of the groups `ids` (alternatives of one part), the one that matched. */
const either = (m: RegExpExecArray, ...ids: number[]) => {
  const i = ids.find((n) => m[n] !== undefined)!;
  return { at: group(m, i), text: m[i], gap: /^[ \u00a0\t]*$/.test(m[i]) };
};
/** White space only, one plain space each: "ngày tháng năm" may be a label, a blank needs a wider gap or a tab. */
const narrow = (parts: { text: string; gap: boolean }[]) =>
  parts.every((p) => p.gap && p.text.length <= 1 && !p.text.includes("\t"));

/** Every date / school-year blank of a paragraph, in text order, without overlaps. */
export function findDatePatterns(text: string): DateMatch[] {
  const found: DateMatch[] = [];
  const taken: [number, number][] = [];
  const free = (s: number, e: number) => taken.every(([a, b]) => e <= a || s >= b);
  const add = (m: DateMatch) => {
    found.push(m);
    taken.push([m.start, m.end]);
  };
  const slot = (part: DatePart, p: ReturnType<typeof either>): DateSlot => ({
    part,
    start: p.at[0],
    end: p.at[1],
    ...(/^\d{4}$/.test(p.text) ? { written: true } : {}),
  });

  for (const m of text.matchAll(withIndices(DATE))) {
    const parts = [either(m, 1, 2), either(m, 3, 4), either(m, 5, 6)];
    // "TP.HCM, ngày tháng năm 2025": single spaces count only on the place-and-date line
    if (
      narrow(parts.slice(0, 2)) &&
      (narrow([parts[2]]) || parts[2].text.length === 0 || /^\d{4}$/.test(parts[2].text)) &&
      !/,[ \u00a0]*$/.test(text.slice(0, m.index))
    )
      continue;
    add({
      kind: "date",
      start: m.index,
      end: m.index + m[0].length,
      text: m[0],
      slots: [slot("dd", parts[0]), slot("MM", parts[1]), slot("yyyy", parts[2])],
    });
  }
  for (const m of text.matchAll(withIndices(MONTH_YEAR))) {
    if (!free(m.index, m.index + m[0].length)) continue;
    const parts = [either(m, 1, 2), either(m, 3, 4)];
    if (narrow([parts[0]])) continue;
    add({
      kind: "date",
      start: m.index,
      end: m.index + m[0].length,
      text: m[0],
      slots: [slot("MM", parts[0]), slot("yyyy", parts[1])],
    });
  }
  for (const m of text.matchAll(withIndices(SLASH))) {
    if (!free(m.index, m.index + m[0].length)) continue;
    const parts = [either(m, 1), either(m, 2), either(m, 3)];
    // white-space parts only after the word "ngày"; leader parts anywhere
    if (parts.some((p) => p.gap) && !/^ngày/iu.test(m[0])) continue;
    add({
      kind: "date",
      start: m.index,
      end: m.index + m[0].length,
      text: m[0],
      slots: [slot("dd", parts[0]), slot("MM", parts[1]), slot("yyyy", parts[2])],
    });
  }
  for (const m of text.matchAll(withIndices(SCHOOL_BLANK))) {
    const start = group(m, 1)[0],
      end = group(m, 2)[1];
    // a bare "…… - ……" is a school year only right after "năm học" or with "20" printed on both sides
    const century = /^(19|20)/.test(m[1]) && /^(19|20)/.test(m[2]);
    if (
      !free(start, end) ||
      !(century || /năm học[ \u00a0]*:?[ \u00a0]*$/iu.test(text.slice(Math.max(0, start - 20), start)))
    )
      continue;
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
