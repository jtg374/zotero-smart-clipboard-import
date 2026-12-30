/**
 * Splits a flowing paragraph of numbered references ("86. … 87. … 88. …")
 * into individual entries. PDF reference lists are frequently copied as a
 * single paragraph, which line-based splitting cannot handle.
 *
 * Safety: a split is only accepted when the text contains a run of at least
 * two CONSECUTIVELY increasing numbers (86 → 87 → 88), which rules out
 * false markers like years ("(2022)."), volume numbers ("32, 10392") or
 * page IDs ("3349.e6").
 */
export function splitNumberedCitationParagraph(text: string): string[] | null {
  const value = String(text || "").trim();
  if (!value) {
    return null;
  }

  const markerPattern = /(?:^|(?<=\s))(\d{1,3})\.\s+/g;
  const markers: Array<{
    num: number;
    entryStart: number;
    markerStart: number;
  }> = [];
  for (const match of value.matchAll(markerPattern)) {
    markers.push({
      num: Number(match[1]),
      entryStart: match.index + match[0].length,
      markerStart: match.index,
    });
  }
  if (markers.length < 2) {
    return null;
  }

  let best: typeof markers = [];
  let current: typeof markers = [markers[0]];
  for (let i = 1; i < markers.length; i++) {
    if (markers[i].num === current[current.length - 1].num + 1) {
      current.push(markers[i]);
    } else {
      if (current.length > best.length) {
        best = current;
      }
      current = [markers[i]];
    }
  }
  if (current.length > best.length) {
    best = current;
  }
  if (best.length < 2) {
    return null;
  }

  const entries: string[] = [];
  for (let i = 0; i < best.length; i++) {
    const start = best[i].entryStart;
    const end = i + 1 < best.length ? best[i + 1].markerStart : value.length;
    entries.push(value.slice(start, end).trim());
  }

  const head = value.slice(0, best[0].markerStart).trim();
  if (head) {
    entries[0] = `${head} ${entries[0]}`;
  }

  return entries.length >= 2 ? entries : null;
}
