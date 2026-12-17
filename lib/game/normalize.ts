// Exact-match normalization: case-insensitive, accent-insensitive, trims and
// collapses whitespace, ignores punctuation. No fuzzy matching beyond this —
// creators list spelling variants explicitly as aliases.
export function normalizeAnswer(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
}

// Strips control characters and angle brackets so student text can never
// carry markup. React escapes on render as a second layer.
export function cleanText(input: unknown, max: number): string {
  if (typeof input !== 'string') return ''
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .slice(0, max)
}
