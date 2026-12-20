import { models } from './people-catalog.ts'

export type Model = keyof typeof models
export const MODELS = Object.keys(models) as Model[]
// How the editor groups the models in its list.
export const MODEL_GROUPS: Record<'everyday' | 'screen' | 'fantasy', Model[]> = {
  everyday: ['casual', 'blazer', 'vest', 'coat', 'rider', 'suit', 'shorts', 'father', 'jogger', 'tourist', 'keeper',
    'apprentice', 'supervisor', 'picker', 'mechanic'],
  screen: ['tuxedo', 'director', 'youngDirector', 'cameraman', 'hippie', 'cowboy'],
  fantasy: ['king', 'jester', 'blacksmith', 'strategist', 'hoplite', 'cavalry', 'warrior', 'knight', 'broadKnight',
    'elfHunter', 'elfMage', 'elfAssassin', 'halfling', 'acolyte', 'choir'],
}
export type Avatar = {
  model: Model
  colors: Record<string, string>
  options: Record<string, number | string>
}
type Catalog = {
  file: string
  colors: Record<string, string>
  ranges: Record<string, readonly [min: number, max: number, initial: number]>
  choices: Record<string, readonly string[]>
  // choices that are the module's on/off switches ('on' | 'off')
  toggles: readonly string[]
  // office option name -> the module's own name for it
  rename: Record<string, string>
  // how far in front of the head's eye landmark the office's glasses sit
  glasses: number
}

// A few accessories are attached by the office itself, on the same bones across models.
export function catalog(model: Model): Catalog {
  const base: Omit<Catalog, 'toggles' | 'rename'> & Partial<Catalog> = models[model]
  return {
    toggles: [],
    rename: {},
    ...base,
    colors: { ...base.colors, frame: '#292535', strapWatch: '#362c28' },
    choices: {
      ...base.choices,
      ...(model === 'rider' ? { helmet: ['on', 'none'], backpack: ['on', 'none'] } : {}),
      glasses: ['none', 'round', 'square', 'sun'],
      watch: ['none', 'analog', 'digital'],
    },
  }
}

export function preset(model: Model): Avatar {
  const { colors, ranges, choices } = catalog(model)
  const options: Avatar['options'] = {}
  for (const [k, [, , initial]] of Object.entries(ranges)) options[k] = initial
  for (const [k, items] of Object.entries(choices)) options[k] = items[0]
  return { model, colors, options }
}
export const DEFAULT_AVATAR = preset('casual')

export const SWATCHES = {
  skin: ['#f3d5bd', '#eac4a0', '#dfac84', '#c98f63', '#b07548', '#8f5a37', '#6e4127', '#4c2d1c'],
  hair: ['#1a1412', '#2c1d15', '#4a2f1d', '#9b6533', '#e2c690', '#8f8b86', '#dad5cc', '#7c2e1b', '#2f3d6b', '#b04a7a'],
  fabric: ['#264653', '#457b9d', '#2a9d8f', '#8ab17d', '#e76f51', '#e9c46a', '#e5989b', '#6d597a', '#3d405b', '#f1efe9'],
  neutral: ['#1d1d1d', '#3b2a20', '#7d5840', '#c2b280', '#ececec', '#b23a48', '#2d4059', '#8d99ae'],
}
export function swatches(key: string) {
  if (key in SKIN_TONES || ['skin', 'skinAlbedo'].includes(key)) return SWATCHES.skin
  if (['lip', 'lipLow', 'lipUp', 'lowlip', 'lipTop', 'mouth'].includes(key))
    return ['#e4b8a5', '#c48a7f', '#ac6c63', '#914e46', '#783d3d', '#562f2a', '#371f20']
  if (['eye', 'iris', 'lid', 'pupil'].includes(key))
    return ['#211a17', '#422b19', '#82583b', '#62723c', '#256458', '#547591', '#657283']
  if (['sclera', 'eyewhite', 'eyeWhite'].includes(key)) return ['#ffffff', '#f3ede5', '#e1d4cc', '#d3cec8', '#c2c8ca']
  if (key in HAIR_TONES || ['hair', 'hairAlbedo', 'beard', 'beardTip', 'brow', 'stubble'].includes(key)) return SWATCHES.hair
  if (['shoe', 'boot', 'sole', 'frame', 'strapWatch', 'trousers', 'jeans', 'bag', 'leather', 'belt', 'sandal', 'glove', 'tread'].includes(key))
    return SWATCHES.neutral
  return SWATCHES.fabric
}

export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16)
  const c = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)))
  return '#' + ((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, '0')
}

// Lit and shaded copies of the skin and hair, as the models ship them.
const SKIN_TONES: Record<string, number> = {
  crease: 0.83, earIn: 0.89, lip: 0.85, lipUp: 0.72, lipLow: 0.91, mouth: 0.53, chin: 0.8,
  skinLit: 1.05, skinShade: 0.9, nose: 0.95, noseShade: 0.83, ear: 0.84, earin: 0.84, neck: 0.86,
  hands: 0.77, lowlip: 0.9, lipTop: 0.74,
}
const HAIR_TONES: Record<string, number> = {
  hairLit: 1.08, hairDeep: 0.89, hairShade: 0.8, hairDark: 0.75, hairMid: 0.86, hairlo: 0.81, moustache: 0.95,
}

// Adjust related details when picking a new complexion or hair color. Each remains editable.
export function recolor(a: Avatar, key: string, color: string) {
  const c = a.colors
  c[key] = color
  if (key === 'skin') {
    for (const [zone, amount] of Object.entries(SKIN_TONES))
      if (Object.hasOwn(c, zone)) c[zone] = shade(color, amount)
    if (Object.hasOwn(c, 'skinAlbedo')) c.skinAlbedo = color
  }
  if (key === 'hair') {
    if (Object.hasOwn(c, 'brow')) c.brow = shade(color, 0.83)
    if (c.beard) c.beard = color
    for (const [zone, amount] of Object.entries(HAIR_TONES))
      if (Object.hasOwn(c, zone)) c[zone] = shade(color, amount)
    if (Object.hasOwn(c, 'hairAlbedo')) c.hairAlbedo = color
  }
  if ((key === 'skin' || key === 'hair') && c.stubble) {
    const mix = (i: number) => Math.round(parseInt(c.skin.slice(i, i + 2), 16) * 0.62 + parseInt(c.hair.slice(i, i + 2), 16) * 0.38)
    c.stubble = '#' + [1, 3, 5].map(i => mix(i).toString(16).padStart(2, '0')).join('')
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

// Old saved settings used figure, wear and a seven-color palette. Only migrate on read.
function migrate(raw: Record<string, unknown>): Avatar {
  const a = preset(raw.figure === 'feminine' ? 'blazer' : 'casual')
  const w = isObject(raw.wear) ? raw.wear : {}
  const c = isObject(raw.colors) ? raw.colors : {}
  const map = a.model === 'blazer'
    ? { shirt: 'top', coat: 'blazer', denim: 'trousers' }
    : { shirt: 'tee', coat: 'jacket', denim: 'jeans' }
  for (const [old, key] of Object.entries({ skin: 'skin', hair: 'hair', frame: 'frame', boot: 'shoe', ...map })) {
    const color = c[old]
    if (isColor(color)) recolor(a, key, color.toLowerCase())
  }
  if (typeof raw.build === 'number' && raw.build >= 0.86 && raw.build <= 1.16)
    a.options.build = Math.round((raw.build - 0.86) / 0.003) / 100
  if (w.eyes) a.options.glasses = w.eyes === 'wayfarers' ? 'sun' : 'square'
  if (w.wrist === 'wristwatch') a.options.watch = 'analog'
  if (a.model === 'blazer') {
    if (w.neck !== 'lanyard') a.options.lanyard = 'none'
    if (!w.back) a.options.bag = 'none'
  } else if (!w.face) a.options.beard = 0
  return a
}

// Never pass unknown keys into the model's executable configuration.
export function normalizeAvatar(raw: unknown, lenient = false): Avatar | null {
  if (!isObject(raw)) return lenient ? preset('casual') : null
  if (lenient && !raw.model && (raw.figure === 'masculine' || raw.figure === 'feminine')) return migrate(raw)
  if (!MODELS.includes(raw.model as Model)) return lenient ? preset('casual') : null
  const model = raw.model as Model
  const a = preset(model)
  const { ranges, choices } = catalog(model)
  const colors = isObject(raw.colors) ? raw.colors : {}
  const options = isObject(raw.options) ? raw.options : {}
  if (!lenient && (Object.keys(raw).some(k => !['model', 'colors', 'options'].includes(k)) ||
    Object.keys(colors).some(k => !Object.hasOwn(a.colors, k)) ||
    Object.keys(options).some(k => !Object.hasOwn(a.options, k)))) return null
  for (const k of Object.keys(a.colors)) {
    const color = colors[k]
    if (isColor(color)) a.colors[k] = color.toLowerCase()
    else if (!lenient) return null
  }
  for (const [k, [min, max]] of Object.entries(ranges)) {
    const value = options[k]
    if (typeof value === 'number' && value >= min && value <= max) a.options[k] = value
    else if (!lenient) return null
  }
  for (const [k, allowed] of Object.entries(choices)) {
    const value = options[k]
    if (typeof value === 'string' && allowed.includes(value)) a.options[k] = value
    else if (!lenient) return null
  }
  if (model === 'blazer' && ['left', 'both'].includes(String(a.options.grip)) && a.options.bag !== 'none') {
    if (!lenient) return null
    a.options.bag = 'none'
  }
  return a
}
