/**
 * Converts any double quotation marks inside a quote into apostrophes
 * so they remain visually distinct from the outer quotation marks.
 */
export function replaceDoubleQuotesWithApostrophes(text: string): string {
  return text.replace(/["“”„‟]/g, "'");
}
