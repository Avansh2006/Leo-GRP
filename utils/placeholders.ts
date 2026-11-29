/**
 * Fill-in-the-blank placeholders in command text: {suspect}, {plate}, {location}, …
 * Pure helpers (no imports), shared by the case-values prompt, sequences and runbooks.
 */

/** Filled automatically from the profile / server clock; never asked for. */
export const AUTO_KEYS = ['dept', 'officer', 'badge', 'callsign', 'time', 'date'] as const

const PLACEHOLDER_RE = /\{([a-zA-Z][a-zA-Z0-9_]{0,30})\}/g

/** Placeholder names in the order they first appear. */
export function findPlaceholders(text: string): string[] {
  const out: string[] = []
  for (const m of text.matchAll(PLACEHOLDER_RE)) if (!out.includes(m[1])) out.push(m[1])
  return out
}

/** Placeholders the officer still needs to fill in (not automatic, no value yet). */
export function missingPlaceholders(texts: string[], values: Record<string, string>): string[] {
  const out: string[] = []
  for (const t of texts)
    for (const k of findPlaceholders(t))
      if (!(AUTO_KEYS as readonly string[]).includes(k) && !values[k]?.trim() && !out.includes(k)) out.push(k)
  return out
}

/** Replace placeholders that have a value; unknown ones stay visible as {name}. */
export function fillPlaceholders(text: string, values: Record<string, string>): string {
  return text.replace(PLACEHOLDER_RE, (m, k: string) => (values[k]?.trim() ? values[k].trim() : m))
}

/** "license_plate" → "License plate" for labels when no translation exists. */
export function humanizeKey(key: string): string {
  const s = key.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}
