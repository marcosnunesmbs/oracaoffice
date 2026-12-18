// Varied people built from the kits' parametric characters. Every model shares
// the same skeleton (Hips, Spine2, Head, Face_Jaw, arms, legs), so one set of
// animations drives all of them.
import type { Group } from 'three'
import { hash } from './world'

type Maker = (options: Record<string, unknown>) => Group
const sources = import.meta.glob<{ createAsset: Maker }>([
  '../assets/kit-office/seated-worker.mjs',
  '../assets/kit-office/standing-caller.mjs',
  '../assets/kit-office/visitor-with-badge.mjs',
  '../assets/kit-modern-restaurant-cafe/cafe-customer.mjs',
  '../assets/kit-modern-restaurant-cafe/barista.mjs',
])
export type Look = 'worker' | 'caller' | 'visitor' | 'customer' | 'barista'
const FILES: Record<Look, string> = {
  worker: '../assets/kit-office/seated-worker.mjs',
  caller: '../assets/kit-office/standing-caller.mjs',
  visitor: '../assets/kit-office/visitor-with-badge.mjs',
  customer: '../assets/kit-modern-restaurant-cafe/cafe-customer.mjs',
  barista: '../assets/kit-modern-restaurant-cafe/barista.mjs',
}
let loading: Promise<Record<Look, Maker>> | null = null
export function loadPeople() {
  return (loading ??= Promise.all(
    (Object.keys(FILES) as Look[]).map(async (k) => [k, (await sources[FILES[k]]()).createAsset] as const),
  ).then((pairs) => Object.fromEntries(pairs) as Record<Look, Maker>))
}

const SKIN = ['#f3d5bd', '#eac4a0', '#dfac84', '#c98f63', '#b07548', '#8f5a37', '#6e4127', '#4c2d1c']
const HAIR = ['#1a1412', '#2c1d15', '#4a2f1d', '#6b4423', '#9b6533', '#c79a5e', '#e2c690', '#8f8b86', '#dad5cc', '#7c2e1b', '#2f3d6b', '#b04a7a']
const TOP = ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f', '#264653', '#8ab17d', '#e5989b', '#6d597a', '#457b9d', '#a8dadc', '#f1efe9', '#3d405b', '#ff6b6b', '#4ecdc4', '#ffd166', '#118ab2', '#9b5de5', '#f15bb5', '#83c5be', '#bc4749']
const PANTS = ['#2b3a55', '#3d4b63', '#5a5a5a', '#262626', '#7b6b5a', '#c2b280', '#4a5d23', '#1f2937', '#8d99ae', '#6b4f3a']
const SHOES = ['#3b2a20', '#1d1d1d', '#7d5840', '#ececec', '#5c4033', '#b23a48', '#2d4059']
const EXPRESSIONS = ['warm', 'warm', 'neutral', 'alert', 'squint', 'weary', 'stern']
const AGENT_LOOKS: Look[] = ['worker', 'caller', 'visitor', 'customer']

function random(seed: number) {
  let a = seed || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16)
  const c = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)))
  return '#' + ((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, '0')
}

// Names follow the drawn figure; surnames make repeats between agents rare.
const FEMININE = ['Ana', 'Beatriz', 'Camila', 'Clara', 'Helena', 'Júlia', 'Larissa', 'Luana', 'Marina', 'Bianca', 'Yasmin', 'Isadora', 'Lívia', 'Sofia', 'Valentina', 'Rafaela', 'Aiko', 'Priya', 'Nina', 'Olga', 'Amara', 'Zoe', 'Inês', 'Lúcia', 'Tainá', 'Jade', 'Elisa', 'Mei', 'Iara', 'Noemi']
const MASCULINE = ['Bruno', 'Caio', 'Davi', 'Enzo', 'Felipe', 'Gabriel', 'Heitor', 'Igor', 'João', 'Lucas', 'Mateus', 'Otávio', 'Pedro', 'Rafael', 'Thiago', 'Vitor', 'Kenji', 'Arjun', 'Kofi', 'Mateo', 'Tomás', 'Ravi', 'Hugo', 'Leo', 'Ícaro', 'Nuno', 'Samuel', 'Benício', 'Raí', 'Omar']
const SURNAMES = ['Duarte', 'Ribeiro', 'Tavares', 'Nakamura', 'Moreira', 'Okafor', 'Lima', 'Farias', 'Siqueira', 'Costa', 'Andrade', 'Pires', 'Rocha', 'Valente', 'Sato', 'Barros', 'Queiroz', 'Mendes', 'Teixeira', 'Campos', 'Azevedo', 'Brandão', 'Nogueira', 'Castro', 'Fontes', 'Vieira', 'Prado', 'Guerra', 'Lins', 'Monteiro']

export type Persona = { look: Look; name: string; options: Record<string, unknown> }
// Same id, same person, on every reload.
export function persona(id: string, look?: Look): Persona {
  const r = random(hash(id))
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)]
  const chosen = look ?? pick(AGENT_LOOKS)
  const skin = pick(SKIN),
    hair = pick(HAIR),
    top = pick(TOP),
    coat = pick(TOP),
    pants = pick(PANTS)
  const ageRoll = r()
  const options = {
    figure: r() < 0.5 ? 'feminine' : 'masculine',
    age: ageRoll < 0.12 ? 'old' : ageRoll < 0.22 ? 'teen' : 'adult',
    build: 0.86 + r() * 0.3,
    expression: pick(EXPRESSIONS),
    skin,
    crease: shade(skin, 0.86),
    hair,
    brow: shade(hair, 0.9),
    beard: hair,
    stache: hair,
    stubble: shade(hair, 1.1),
    shirt: top,
    cuff: shade(top, 0.9),
    tie: pick(TOP),
    coat,
    coatTrim: shade(coat, 0.8),
    denim: pants,
    waistband: shade(pants, 0.85),
    boot: pick(SHOES),
    pack: pick(TOP),
    headset: pick(['#222222', '#f0f0f0', '#e63946', '#1d3557']),
  }
  // drawn last so adding names did not change anybody's looks
  const first = pick(options.figure === 'feminine' ? FEMININE : MASCULINE)
  return { look: chosen, name: first + ' ' + pick(SURNAMES), options }
}
/** Stable random name of an agent (same on every reload). */
export const nameOf = (id: string) => persona(id).name
export const firstName = (id: string) => nameOf(id).split(' ')[0]
export function build(makers: Record<Look, Maker>, p: Persona) {
  const g = makers[p.look](p.options)
  g.traverse((o) => {
    o.frustumCulled = false
    ;(o as any).castShadow = true
  })
  return g
}
