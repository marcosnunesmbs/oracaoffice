// Office interface language. Shared by server and client: no Node imports here.
export type Lang = 'pt-BR' | 'en'
export type LanguageChoice = 'auto' | Lang
export const LANGS: readonly Lang[] = ['pt-BR', 'en']
export const CHOICES: readonly LanguageChoice[] = ['auto', ...LANGS]
export type LanguageState = {
  /** The language every client shows. */
  effective: Lang
  /** What the office settings hold. */
  choice: LanguageChoice
  /** What "auto" gives right now (Orca, then the machine, then English). */
  orca: Lang
}

/** Maps any language tag to a supported language by prefix, or null. */
export function matchLanguage(tag: unknown): Lang | null {
  if (typeof tag !== 'string') return null
  const t = tag.trim().toLowerCase()
  if (t === 'pt' || t.startsWith('pt-') || t.startsWith('pt_')) return 'pt-BR'
  if (t === 'en' || t.startsWith('en-') || t.startsWith('en_')) return 'en'
  return null
}

/** Orca's `uiLanguage`, with "system" (or nothing) resolved by the machine locale; English otherwise. */
export function orcaLanguage(orcaUiLanguage: unknown, machineLocale: unknown): Lang {
  const ui = typeof orcaUiLanguage === 'string' ? orcaUiLanguage.trim() : ''
  if (ui && ui.toLowerCase() !== 'system') return matchLanguage(ui) ?? 'en'
  return matchLanguage(machineLocale) ?? 'en'
}

export function resolveLanguage(
  choice: LanguageChoice,
  orcaUiLanguage: unknown,
  machineLocale: unknown,
): LanguageState {
  const orca = orcaLanguage(orcaUiLanguage, machineLocale)
  return { effective: choice === 'auto' ? orca : choice, choice, orca }
}

export const isChoice = (v: unknown): v is LanguageChoice =>
  typeof v === 'string' && (CHOICES as readonly string[]).includes(v)
