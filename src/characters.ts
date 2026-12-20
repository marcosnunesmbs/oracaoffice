import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { catalog, MODELS, preset, recolor, shade, SWATCHES, type Avatar, type Model } from '../server/avatar'
import { hash } from './world'
import { accessories } from './accessories'

type Maker = (options: Record<string, unknown>) => THREE.Group
export type Makers = Partial<Record<Model, Maker>>
// Each module is ~150 kB of code: load only the models in use, once each. The
// same set of models always gets the same promise, so React's use() can wait on it.
const makers: Makers = {}
const loads = new Map<Model, Promise<void>>()
const sets = new Map<string, Promise<Makers>>()
export function loadPeople(wanted: readonly Model[] = MODELS) {
  const models = [...new Set(wanted)].sort()
  const key = models.join(',')
  let set = sets.get(key)
  if (!set) {
    const files = import.meta.glob<{ createAsset: Maker }>('../assets/polyfork-people/*.mjs')
    set = Promise.all(models.map(m => {
      let load = loads.get(m)
      if (!load) {
        load = files['../assets/polyfork-people/' + catalog(m).file + '.mjs']().then(mod => void (makers[m] = mod.createAsset))
        load.catch(() => loads.delete(m))
        loads.set(m, load)
      }
      return load
    })).then(() => makers)
    set.catch(() => sets.delete(key))
    sets.set(key, set)
  }
  return set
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
  // a closed suit of armour shows neither skin nor hair
  const skin = pick(SWATCHES.skin), hair = pick(SWATCHES.hair)
  if (Object.hasOwn(c, 'skin')) recolor(a, 'skin', skin)
  if (Object.hasOwn(c, 'hair')) recolor(a, 'hair', hair)
  const top = pick(SWATCHES.fabric), outer = pick(SWATCHES.fabric), pants = pick(SWATCHES.neutral)
  const paint = (keys: string[], value: string) => {
    for (const k of keys) if (Object.hasOwn(c, k)) c[k] = value
  }
  paint(['shirt', 'tee', 'top', 'box', 'lanyard', 'polo', 'hoodie', 'sweater', 'blouse', 'tank', 'shirtBlue', 'undershirt'], top)
  paint(['jacket', 'blazer', 'suit', 'vest', 'coat', 'helmet'], outer)
  paint(['shirtMid', 'boxSeam', 'tankSeam', 'shirtDark'], shade(top, 0.82))
  paint(['shirtDeep'], shade(top, 0.64))
  paint(['welt', 'lining', 'rib', 'hoodIn'], shade(outer, 0.72))
  paint(['trousers', 'jeans', 'denim', 'shorts', 'leggings', 'breeches'], pants)
  paint(['trouserCuff', 'jeanCuff', 'denimLt'], shade(pants, 1.2))
  paint(['shortsDark', 'jeansDark'], shade(pants, 0.8))
  paint(['shoe', 'boot', 'bag'], pick(SWATCHES.neutral))
  paint(['frame', 'strapWatch'], pick(SWATCHES.neutral))
  paint(['eye', 'iris'], pick(['#332218', '#263f54', '#395747', '#6e4825']))
  for (const [k, [min, max]] of Object.entries(catalog(model).ranges)) {
    // black-and-white film and weathering stay as the model comes
    if (STEADY.includes(k)) continue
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

const STEADY = ['film', 'paint', 'whitewash']

// Models agents wear, by the look of the name they drew. Either list may take the
// ones that read both ways. The child-sized halfling and choir girl are only for the user.
const FEMININE_LOOKS: Model[] = ['blazer', 'coat', 'suit', 'jogger', 'keeper', 'picker', 'mechanic', 'hippie',
  'elfMage', 'jester', 'elfHunter', 'knight', 'cavalry']
const MASCULINE_LOOKS: Model[] = ['casual', 'casual', 'vest', 'rider', 'shorts', 'father', 'tourist', 'apprentice',
  'supervisor', 'tuxedo', 'director', 'youngDirector', 'cameraman', 'cowboy', 'king', 'jester', 'blacksmith',
  'strategist', 'hoplite', 'cavalry', 'warrior', 'knight', 'broadKnight', 'elfHunter', 'elfAssassin', 'acolyte']
export const AGENT_MODELS = [...new Set([...FEMININE_LOOKS, ...MASCULINE_LOOKS])]

// One deterministic appearance is shared by the room, the directory and station portraits.
export function persona(id: string, role?: 'barista'): Avatar {
  const r = random(hash('outfit:' + id))
  const { feminine } = identity(id)
  const pool = feminine ? FEMININE_LOOKS : MASCULINE_LOOKS
  const model = role === 'barista' ? 'vest' : pool[Math.floor(r() * pool.length)]
  const a = variation(model, r)
  const o = a.options
  if (role === 'barista') a.colors.vest = '#274f43'
  // no swords, bows or smoke bombs in the office
  if ('held' in o) o.held = 'none'
  if ('offhand' in o) o.offhand = 'none'
  if ('sex' in o) o.sex = feminine ? 'female' : 'male'
  if (feminine && 'facialHair' in o) o.facialHair = 'none'
  return a
}

// Models whose weapons are fixed hand props rather than a "held" option.
const ARMED: Model[] = ['hoplite', 'cavalry']

// `unarmed`: agents leave the hoplite's spear and shield and the captain's sabre at home.
export function build(makers: Makers, a: Avatar, { unarmed = false } = {}) {
  const make = makers[a.model]
  if (!make) throw new Error('character model not loaded: ' + a.model)
  const { glasses, watch, helmet, backpack, ...options } = a.options
  const spec = catalog(a.model)
  // Some modules use "bag", "badge" and "lanyard" for both a color and a
  // switch. Omit default switches so they don't override the palette.
  const config: Record<string, unknown> = { ...options }
  for (const [key, choices] of Object.entries(spec.choices))
    if (config[key] === choices[0]) delete config[key]
  for (const key of spec.toggles) if (key in config) config[key] = config[key] === 'on'
  for (const [office, own] of Object.entries(spec.rename)) {
    if (office in config) config[own] = config[office]
    delete config[office]
  }
  const g = make({ ...config, palette: a.colors })
  if (unarmed && ARMED.includes(a.model))
    for (const name of ['attach-righthand', 'attach-lefthand']) g.getObjectByName(name)?.removeFromParent()
  const hips = g.getObjectByName('Hips')!
  hips.userData.standing = hips.position.y
  // Only the spade uses a fixed right-hand pose. The two bags with a
  // configured pose are left-handed and get put away while sitting.
  if (g.userData.carry === 'right' && g.getObjectByName('attach-righthand')) hips.userData.carryPose = g.userData.carryPose
  hips.userData.bag = g.getObjectByName('attach-lefthand')
  if (helmet === 'none') g.getObjectByName('garment-helmet')?.removeFromParent()
  if (backpack === 'none') g.getObjectByName('garment-backpack')?.removeFromParent()
  hips.userData.pack = g.getObjectByName('garment-backpack')
  hips.userData.spade = g.getObjectByName('attach-righthand')
  // swords, shields, bows, wands: carried while standing, put away to sit
  const held: THREE.Object3D[] = []
  g.traverse(o => void (o.name.startsWith('attach-held-') && held.push(o)))
  hips.userData.held = held
  // All worn layers share the body's material, skeleton and bind matrix.
  // Batch them into one draw, keeping hand props and backpacks independent.
  // A model in full armour has no bare body: the first layer stands in for it.
  const skinned = g.children.filter((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh)
  const body = (g.getObjectByName('body') as THREE.SkinnedMesh | undefined) ?? skinned[0]
  const layers = skinned.filter(m => m !== body && m.skeleton === body.skeleton &&
    m.material === body.material && m.name !== 'garment-backpack')
  const merged = mergeGeometries([body.geometry, ...layers.map(m => m.geometry)])
  if (merged) {
    body.geometry = merged
    g.remove(...layers)
  }
  body.name = 'body'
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
      for (const m of [o.material].flat()) materials.add(m)
    }
  })
  materials.forEach(m => m.dispose())
  ;(model.getObjectByName('body') as THREE.SkinnedMesh).skeleton.dispose()
}
