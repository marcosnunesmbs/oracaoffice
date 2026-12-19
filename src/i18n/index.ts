// Interface texts. Every fixed text of the UI comes from these catalogs, in both languages:
// pt-BR.ts defines the keys and en.ts must have exactly the same ones (checked by tsc and tests).
import { createContext, createElement, useContext, useMemo, type ReactNode } from 'react'
import type { Lang } from '../../server/language'
import { ptBR } from './pt-BR'
import { en } from './en'

export type { Lang }
export type CatalogKey = keyof typeof ptBR
// Plural keys come in pairs ("x_one", "x_other") and are asked for by their base ("x").
type Base<K> = K extends `${infer B}_one` | `${infer B}_other` ? B : K
export type TKey = Base<CatalogKey>
export type Vars = Record<string, string | number>

export const catalogs: Record<Lang, Record<CatalogKey, string>> = { 'pt-BR': ptBR, en }

/** Locale for Intl / toLocale* calls. */
export const locale = (lang: Lang) => (lang === 'en' ? 'en-US' : 'pt-BR')

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (all, k) => (k in vars ? String(vars[k]) : all)) : text

export function translate(lang: Lang, key: TKey, vars?: Vars): string {
  const cat = catalogs[lang] as Record<string, string>
  if (vars && typeof vars.n === 'number' && cat[key + '_one'] !== undefined) {
    const form = new Intl.PluralRules(locale(lang)).select(vars.n) === 'one' ? '_one' : '_other'
    return fill(cat[key + form], vars)
  }
  return fill(cat[key] ?? key, vars)
}

const STATES = ['working', 'idle', 'done', 'sleeping', 'attention', 'unknown'] as const
/** Name of an agent state ("Trabalhando", "Waiting for you"…); unknown states read as "unknown". */
export function stateLabel(lang: Lang, state: string): string {
  const known = (STATES as readonly string[]).includes(state) ? state : 'unknown'
  return translate(lang, `state.${known as (typeof STATES)[number]}`)
}

/**
 * Server errors arrive as codes ("stale_inventory", "rate_limited:30"); known ones are translated,
 * anything else (messages from Orca itself) is shown as received.
 */
export function describeError(lang: Lang, raw: string): string {
  const m = /^([a-z_]+)(?::(\S+))?$/.exec(raw.trim())
  const key = m && ('error.' + m[1]) as TKey
  if (!m || !key || !((key as string) in catalogs[lang])) return raw
  return translate(lang, key, { s: m[2] ?? '' })
}

export type T = (key: TKey, vars?: Vars) => string
const LangContext = createContext<{ lang: Lang; t: T }>({
  lang: 'pt-BR',
  t: (key, vars) => translate('pt-BR', key, vars),
})

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo(() => ({ lang, t: ((key, vars) => translate(lang, key, vars)) as T }), [lang])
  return createElement(LangContext.Provider, { value }, children)
}

/** `t` and the active language for components. */
export const useT = () => useContext(LangContext)
