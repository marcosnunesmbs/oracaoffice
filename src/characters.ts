import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { catalog, MODELS, preset, recolor, shade, SWATCHES, type Avatar, type Model } from '../server/avatar'
import { hash } from './world'
import { accessories } from './accessories'

type Maker = (options: Record<string, unknown>) => THREE.Group
type Makers = Record<Model, Maker>
let loading: Promise<Makers> | undefined
export function loadPeople() {
  const files = import.meta.glob<{ createAsset: Maker }>('../assets/polyfork-people/*.mjs')
  return (loading ??= Promise.all(MODELS.map(async key => {
    const mod = await files['../assets/polyfork-people/' + catalog(key).file + '.mjs']()
    return [key, mod.createAsset] as const
  })).then(entries => Object.fromEntries(entries) as Makers))
}

function random(seed: number) {
  let a = seed || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FEMININE = ['Ana', 'Beatriz', 'Camila', 'Clara', 'Helena', 'Júlia', 'Larissa', 'Luana', 'Marina', 'Bianca', 'Yasmin', 'Isadora', 'Lívia', 'Sofia', 'Valentina', 'Rafaela', 'Aiko', 'Priya', 'Nina', 'Olga', 'Amara', 'Zoe', 'Inês', 'Lúcia', 'Tainá', 'Jade', 'Elisa', 'Mei', 'Iara', 'Noemi']
const MASCULINE = ['Bruno', 'Caio', 'Davi', 'Enzo', 'Felipe', 'Gabriel', 'Heitor', 'Igor', 'João', 'Lucas', 'Mateus', 'Otávio', 'Pedro', 'Rafael', 'Thiago', 'Vitor', 'Kenji', 'Arjun', 'Kofi', 'Mateo', 'Tomás', 'Ravi', 'Hugo', 'Leo', 'Ícaro', 'Nuno', 'Samuel', 'Benício', 'Raí', 'Omar']
const SURNAMES = ['Duarte', 'Ribeiro', 'Tavares', 'Nakamura', 'Moreira', 'Okafor', 'Lima', 'Farias', 'Siqueira', 'Costa', 'Andrade', 'Pires', 'Rocha', 'Valente', 'Sato', 'Barros', 'Queiroz', 'Mendes', 'Teixeira', 'Campos', 'Azevedo', 'Brandão', 'Nogueira', 'Castro', 'Fontes', 'Vieira', 'Prado', 'Guerra', 'Lins', 'Monteiro']


// Keep the original name draws (8th, 15th and 16th) stable across wardrobe changes.
function identity(id: string) {
  const r = random(hash(id))
  const draws = Array.from({ length: 16 }, r)
  const feminine = draws[7] < 0.5
  const names = feminine ? FEMININE : MASCULINE
  const name = names[Math.floor(draws[14] * names.length)] + ' ' + SURNAMES[Math.floor(draws[15] * SURNAMES.length)]
  return { feminine, name }
}
export const nameOf = (id: string) => identity(id).name
export const firstName = (id: string) => nameOf(id).split(' ')[0]

export function variation(model: Model, r = Math.random): Avatar {
  const a = preset(model)
  const pick = (list: string[]) => list[Math.floor(r() * list.length)]
  const { colors: c, options: o } = a
  recolor(a, 'skin', pick(SWATCHES.skin))
  recolor(a, 'hair', pick(SWATCHES.hair))
  const top = pick(SWATCHES.fabric), outer = pick(SWATCHES.fabric), pants = pick(SWATCHES.neutral)
  const paint = (keys: string[], value: string) => {
    for (const k of keys) if (Object.hasOwn(c, k)) c[k] = value
  }
  paint(['shirt', 'tee', 'top', 'box', 'lanyard'], top)
  paint(['jacket', 'blazer', 'suit', 'vest', 'coat', 'helmet'], outer)
  paint(['shirtMid', 'boxSeam'], shade(top, 0.82))
  paint(['shirtDeep'], shade(top, 0.64))
  paint(['welt', 'lining', 'rib', 'hoodIn'], shade(outer, 0.72))
  paint(['trousers', 'jeans'], pants)
  paint(['trouserCuff', 'jeanCuff'], shade(pants, 1.2))
  paint(['shoe', 'boot', 'bag'], pick(SWATCHES.neutral))
  paint(['frame', 'strapWatch'], pick(SWATCHES.neutral))
  paint(['eye', 'iris'], pick(['#332218', '#263f54', '#395747', '#6e4825']))
  for (const [k, [min, max]] of Object.entries(catalog(model).ranges)) {
    const v = k === 'height' ? 0.22 + r() * 0.56 : r()
    o[k] = Math.round((min + v * (max - min)) * 100) / 100
  }
  if ('helmet' in o && r() < 0.7) o.helmet = 'none'
  if ('spade' in o) o.spade = 'none'
  for (const k of ['bag', 'shoppingBag', 'backpack', 'badge', 'lanyard']) {
    if (k in o && r() < (k === 'badge' || k === 'lanyard' ? 0.35 : 0.72)) o[k] = 'none'
  }
  o.glasses = pick(['none', 'none', 'none', 'none', 'round', 'square', 'sun'])
  o.watch = pick(['none', 'none', 'analog', 'digital'])
  return a
}

// One deterministic appearance is shared by the room, the directory and station portraits.
export function persona(id: string, role?: 'barista'): Avatar {
  const r = random(hash('outfit:' + id))
  const pool: Model[] = identity(id).feminine
    ? ['blazer', 'coat', 'suit']
    : ['casual', 'casual', 'vest', 'vest', 'rider']
  const model = role === 'barista' ? 'vest' : pool[Math.floor(r() * pool.length)]
  const a = variation(model, r)
  if (role === 'barista') a.colors.vest = '#274f43'
  return a
}

export function build(makers: Makers, a: Avatar) {
  const { glasses, watch, helmet, backpack, ...options } = a.options
  // Some modules use "bag", "badge" and "lanyard" for both a color and a
  // switch. Omit default switches so they don't override the palette.
  for (const [key, choices] of Object.entries(catalog(a.model).choices))
    if (options[key] === choices[0]) delete options[key]
  const g = makers[a.model]({ ...options, palette: a.colors })
  const hips = g.getObjectByName('Hips')!
  hips.userData.standing = hips.position.y
  // Only the spade uses a fixed right-hand pose. The two bags with a
  // configured pose are left-handed and get put away while sitting.
  if (g.userData.carry === 'right') hips.userData.carryPose = g.userData.carryPose
  hips.userData.bag = g.getObjectByName('attach-lefthand')
  if (helmet === 'none') g.getObjectByName('garment-helmet')?.removeFromParent()
  if (backpack === 'none') g.getObjectByName('garment-backpack')?.removeFromParent()
  hips.userData.pack = g.getObjectByName('garment-backpack')
  hips.userData.spade = g.getObjectByName('attach-righthand')
  // All worn layers share the body's material, skeleton and bind matrix.
  // Batch them into one draw, keeping hand props and backpacks independent.
  const body = g.getObjectByName('body') as THREE.SkinnedMesh
  const layers = g.children.filter((m): m is THREE.SkinnedMesh =>
    m instanceof THREE.SkinnedMesh && m !== body && m.skeleton === body.skeleton &&
    m.material === body.material && m.name !== 'garment-backpack')
  const merged = mergeGeometries([body.geometry, ...layers.map(m => m.geometry)])
  if (merged) {
    body.geometry = merged
    g.remove(...layers)
  }
  accessories(g, a)
  // Initialize from a relaxed stance, including when dragging an editor slider.
  g.getObjectByName('LeftArm')!.rotation.z = -1.28
  g.getObjectByName('RightArm')!.rotation.z = 1.28
  g.traverse(o => {
    o.frustumCulled = false
    o.castShadow = true
  })
  return g
}

// The maker allocates a fresh shared material and skeleton per instance.
export function disposePerson(model: THREE.Group) {
  const materials = new Set<THREE.Material>()
  model.traverse(o => {
    if (o instanceof THREE.Mesh && !o.userData.officeProp) {
      o.geometry.dispose()
      materials.add(o.material)
    }
  })
  materials.forEach(m => m.dispose())
  ;(model.getObjectByName('body') as THREE.SkinnedMesh).skeleton.dispose()
}
