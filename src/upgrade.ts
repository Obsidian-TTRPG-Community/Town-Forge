/**
 * Set `engine: n` in the town-forge block between two lines of a note, changing
 * nothing else. Copes with blocks inside callouts and with either fence style.
 * Null means the block was not where it was expected, so the note is left alone.
 */
export function setEngineLine(text: string, lineStart: number, lineEnd: number, engine: number): string | null {
  const lines = text.split("\n");
  const fence = /^([\s>]*)(`{3,}|~{3,})\s*town-forge\s*$/.exec((lines[lineStart] ?? "").replace(/\r$/, ""));
  if (!fence) return null;
  const eol = lines[lineStart].endsWith("\r") ? "\r" : "";
  const line = `${fence[1]}engine: ${engine}${eol}`;
  for (let i = lineStart + 1; i < Math.min(lineEnd, lines.length); i++) {
    if (/^[\s>]*engine\s*:/i.test(lines[i])) {
      lines[i] = line;
      return lines.join("\n");
    }
  }
  lines.splice(lineStart + 1, 0, line);
  return lines.join("\n");
}
