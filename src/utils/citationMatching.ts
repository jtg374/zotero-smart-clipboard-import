/**
 * Helpers for deciding whether metadata retrieved by keyword search actually
 * describes the work named in the user's input, and for extracting structured
 * identifiers that keyword search would otherwise miss.
 */

const TITLE_STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "by",
  "for",
  "from",
  "in",
  "into",
  "is",
  "of",
  "on",
  "or",
  "that",
  "the",
  "to",
  "via",
  "with",
]);

const MIN_TITLE_TOKENS_FOR_VALIDATION = 4;
const DEFAULT_TITLE_THRESHOLD = 0.7;

/** Lowercases, strips HTML tags/diacritics/punctuation, and drops stopwords. */
export function tokenizeTitle(value: string): string[] {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !TITLE_STOPWORDS.has(token));
}

/**
 * Fraction of the candidate title's meaningful tokens that also appear in the
 * input text. 1 means every title token is present.
 */
export function titleTokenCoverage(title: string, inputText: string): number {
  const titleTokens = tokenizeTitle(title);
  if (titleTokens.length === 0) {
    return 1;
  }
  const inputTokens = new Set(tokenizeTitle(inputText));
  let present = 0;
  for (const token of titleTokens) {
    if (inputTokens.has(token)) {
      present += 1;
    }
  }
  return present / titleTokens.length;
}

/**
 * True when a search hit's title is plausibly the work named in the input.
 * Very short titles are always accepted (not enough signal to reject).
 */
export function titleMatchesInput(
  title: string,
  inputText: string,
  threshold: number = DEFAULT_TITLE_THRESHOLD,
): boolean {
  const normalized = String(title || "")
    .replace(/<[^>]+>/g, "")
    .trim();
  if (!normalized) {
    return false;
  }
  if (tokenizeTitle(title).length < MIN_TITLE_TOKENS_FOR_VALIDATION) {
    return true;
  }
  return titleTokenCoverage(title, inputText) >= threshold;
}

/**
 * True when two candidate titles plausibly describe the same work. Used to
 * keep cross-source field merging consistent (never merge different works).
 */
export function isSameWorkTitle(
  titleA: string,
  titleB: string,
  threshold: number = DEFAULT_TITLE_THRESHOLD,
): boolean {
  const a = String(titleA || "")
    .replace(/<[^>]+>/g, "")
    .trim();
  const b = String(titleB || "")
    .replace(/<[^>]+>/g, "")
    .trim();
  if (!a || !b) {
    return false;
  }
  return (
    titleTokenCoverage(a, b) >= threshold ||
    titleTokenCoverage(b, a) >= threshold
  );
}

export type CitationVerifyVerdict = "match" | "mismatch";

export interface CitationVerifyDetail {
  verdict: CitationVerifyVerdict;
  reason: string;
}

/**
 * Parses the model's verification reply. Tolerates fenced code blocks and
 * surrounding prose; returns null when no verdict can be recovered.
 */
export function parseVerificationVerdict(
  content: string,
): CitationVerifyDetail | null {
  const stripped = String(content || "")
    .replace(/```(?:json)?/gi, " ")
    .trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start === -1 || end <= start) {
    return null;
  }
  try {
    const data = JSON.parse(stripped.slice(start, end + 1)) as {
      match?: unknown;
      reason?: unknown;
    };
    if (typeof data.match !== "boolean") {
      return null;
    }
    return {
      verdict: data.match ? "match" : "mismatch",
      reason: String(data.reason || ""),
    };
  } catch {
    return null;
  }
}

/**
 * Extracts a DOI from eLife-style citation endings such as
 * "eLife 11, e79139 (2022)." — eLife article IDs map to
 * `10.7554/eLife.{id}`.
 */
export function extractELifeDoi(text: string): string | undefined {
  const match = String(text || "").match(
    /\be\s?life\s*,?\s*(?:\d{1,3}\s*,\s*)?e(\d{4,6})\b/i,
  );
  if (!match) {
    return undefined;
  }
  return `10.7554/eLife.${match[1]}`;
}
