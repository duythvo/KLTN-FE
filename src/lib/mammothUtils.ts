/**
 * Count how many times `selectedText` appears in `fullDocText` before
 * the specific occurrence inside the given `paragraphText`.
 *
 * This must match the backend's occurrence counting logic exactly:
 * iterate all paragraphs, find every occurrence of selectedText in each,
 * and count how many appear before the one the user actually selected.
 *
 * @param fullDocText  The full text content of the document container
 * @param paragraphText  The text of the paragraph containing the selection
 * @param selectedText  The exact text the user highlighted
 * @param selectionOffsetInParagraph  The character offset of the selection within the paragraph
 */
export function countOccurrencesBefore(
  fullDocText: string,
  paragraphText: string,
  selectedText: string,
  selectionOffsetInParagraph: number
): number {
  let count = 0;

  // Find the paragraph's position in the full document text
  let paragraphSearchStart = 0;
  let paragraphStart = fullDocText.indexOf(paragraphText, paragraphSearchStart);

  // Walk forward to find the exact paragraph occurrence that contains our selection offset
  // (handles duplicate paragraphs)
  while (paragraphStart !== -1) {
    const selectionGlobalStart = paragraphStart + selectionOffsetInParagraph;
    const textAtPosition = fullDocText.substring(
      selectionGlobalStart,
      selectionGlobalStart + selectedText.length
    );

    if (textAtPosition === selectedText) {
      // Found the right paragraph+offset combo — count all occurrences before this global position
      let searchPos = 0;
      while (searchPos < selectionGlobalStart) {
        const idx = fullDocText.indexOf(selectedText, searchPos);
        if (idx === -1 || idx >= selectionGlobalStart) break;
        count++;
        searchPos = idx + selectedText.length;
      }
      return count;
    }

    paragraphSearchStart = paragraphStart + 1;
    paragraphStart = fullDocText.indexOf(paragraphText, paragraphSearchStart);
  }

  // Fallback: simple global count up to the first match
  // (shouldn't happen if paragraph text is found correctly)
  return 0;
}

/**
 * Generate a valid variable key from selected text.
 * Strips Vietnamese diacritics and converts to camelCase.
 *
 * "Nguyễn Văn A" → "nguyenVanA"
 * "Họ và tên"    → "hoVaTen"
 */
export function generateVarKey(text: string): string {
  // Normalize Vietnamese characters to ASCII
  const normalized = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip combining diacritics
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");

  // Split on non-alphanumeric, filter empty, and camelCase
  const words = normalized
    .split(/[^a-zA-Z0-9]+/)
    .filter((w) => w.length > 0);

  if (words.length === 0) return "field";

  return words
    .map((w, i) =>
      i === 0
        ? w.toLowerCase()
        : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
    )
    .join("");
}

/**
 * Find the character offset of selectedText within paragraphText,
 * considering a specific Range's start offset when the paragraph
 * contains the selected text multiple times.
 */
export function getSelectionOffsetInParagraph(
  paragraphText: string,
  selectedText: string,
  rangeStartOffset: number,
  rangeStartNodeText: string
): number {
  // The range's startOffset is relative to the startContainer's text node.
  // We need to find where that text node sits within the full paragraph text
  // to get the absolute offset.
  const nodePositionInParagraph = paragraphText.indexOf(rangeStartNodeText);
  if (nodePositionInParagraph === -1) {
    // Fallback: just find the first occurrence
    return paragraphText.indexOf(selectedText);
  }
  return nodePositionInParagraph + rangeStartOffset;
}
