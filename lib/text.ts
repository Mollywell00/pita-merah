/**
 * Splits text into at most `maxLines` lines of about `maxChars` characters, at spaces and slashes.
 * Words are never cut. When the text needs more lines, the rest joins the last line.
 */
export function wrapWords(text: string, maxChars: number, maxLines = 2): string[] {
  // Break after "/" too: "Tidak/belum" may wrap as "Tidak/" + "belum".
  const words = text.split(/(?<=\/)|\s+/).filter(Boolean);
  const lines: string[] = [];
  for (const word of words) {
    const last = lines.at(-1);
    const joiner = last?.endsWith("/") ? "" : " ";
    if (last !== undefined && (last + joiner + word).length <= maxChars) {
      lines[lines.length - 1] = last + joiner + word;
    } else if (lines.length < maxLines) {
      lines.push(word);
    } else {
      lines[lines.length - 1] = last + joiner + word;
    }
  }
  return lines;
}
