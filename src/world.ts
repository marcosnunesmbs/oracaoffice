// Floor plan of the office: pure data, no React or three.js.
// Every block holds up to four project pods (two above, two below a central
// band) and one leisure island in the band. Islands cycle lounge → games →
// café → garden. Coordinates are metres, Y up; rotation 0 faces +Z.
import type { Packet } from '../server/feed'
import type { Seats } from './data'

export type Point = [number, number, number]
export type Rect = [number, number, number, number] // x0, z0, x1, z1
export type Pose = 'sit' | 'low' | 'stand'
export type Act =
  | 'type'
  | 'ask'
  | 'relax'
  | 'sleep'
  | 'game'
  | 'coffee'
  | 'order'
  | 'pingpong'
  | 'pool'
  | 'watch'
  | 'read'
  | 'write'
  | 'chat'

export type Room = {
  id: string
  name: string
  block: number
  x: number
  z: number
  width: number
  depth: number
  dir: 1 | -1 // pods above the band grow towards -Z, pods below towards +Z
  front: number // z of the edge that opens onto the band
  back: number
  hue: number
}
export type Spot = {
  id: string
  island: number
  x: number
  z: number
  face: number
  pose: Pose
  act: Act
  approach: [number, number]
  group?: string
  nap?: boolean
}
export type Item =
  | { kind: 'model'; name: string; x: number; z: number; y?: number; rot?: number }
  | {
      kind: 'box'
      x: number
      z: number
      y: number
      size: [number, number, number]
      color: string
      opacity?: number
    }
  | { kind: 'bean'; x: number; z: number; color: string }
  | { kind: 'pingpong'; x: number; z: number; group: string }
  | { kind: 'pool'; x: number; z: number; group: string }
  | { kind: 'npc'; x: number; z: number; rot: number; seed: string; look: 'barista' }
export type IslandKind = 'lounge' | 'games' | 'cafe' | 'garden'
export type Island = {
  index: number
  kind: IslandKind
  x: number
  label: string
  items: Item[]
  spots: Spot[]
}
export const CAT_MODELS = [
  'siamese-cat',
  'ragdoll-cat',
  'arched-black-cat',
  'tabby-cat',
] as const
export type CatModel = (typeof CAT_MODELS)[number]
export type Cat = {
  id: string
  model: CatModel
  home: [number, number]
  face: number
}
export function catCount(projects: number) {
  return Math.max(1, Math.floor(projects / 3))
}
export type World = {
  rooms: Room[]
  islands: Island[]
  decor: Item[]
  cats: Cat[]
  catSpots: [number, number][]
  obstacles: Rect[]
  tall: Rect[] // obstacles taller than a standing person's eye: they block the view
  bounds: Rect // inside of the perimeter walls
  band: number // half depth of the central band
}

export const POD = 5.4
export const ROOM_TAG_WIDTH = 132
export const ROOM_TAG_HEIGHT = 34

/**
 * Computes scale and opacity for a room sign from the screen-space offset
 * `(dx, dy)` across one pod width. Caps scale at 1 in close-ups, shrinks on
 * zoom-out so neighbouring labels never overlap, and fades out at far range.
 */
export function roomTagMetrics(dx: number, dy: number) {
  const sx = Math.max(0, (Math.abs(dx) - 6) / ROOM_TAG_WIDTH)
  const sy = Math.max(0, (Math.abs(dy) - 4) / ROOM_TAG_HEIGHT)
  const scale = Math.min(1, Math.max(sx, sy))
  const opacity = scale >= 0.42 ? 1 : scale <= 0.22 ? 0 : (scale - 0.22) / 0.2
  return { scale, opacity }
}
const ROW = 3.2 // distance between two rows of desks
const DESK_AT = 2.35 // first desk row, measured from the band edge (centred in a one-row pod)
const MIN_DEPTH = 4.7
export const BLOCK = POD * 2
export const BAND = 4
const END = 2.6
const ISLANDS: IslandKind[] = ['lounge', 'games', 'cafe', 'garden']
const ISLAND_LABEL: Record<IslandKind, string> = {
  lounge: 'Lounge',
  games: 'Games',
  cafe: 'Café',
  garden: 'Jardim',
}

// Footprints (width along X, depth along Z at rotation 0) of the solid parts.
const SIZE: Record<string, [number, number]> = {
  'bench-desk': [1.6, 1.6],
  'breakout-sofa': [1.6, 0.8],
  'meeting-chair': [0.4, 0.48],
  'wire-shelving-rack': [1.24, 0.54],
  'potted-olive-tree': [0.6, 0.6],
  'floor-houseplant': [0.82, 0.76],
  'arc-floor-lamp': [0.49, 0.49],
  'tambour-cupboard': [0.8, 0.45],
  'sit-stand-desk': [1.6, 0.8],
  'back-bar-shelf-unit': [2, 0.66],
  'service-counter-module': [2, 0.75],
  'pastry-display-case': [1.55, 0.87],
  'shop-coffee-roaster': [0.58, 0.8],
  'drinks-fridge': [0.8, 0.78],
  'waste-sorting-station': [0.88, 0.53],
  'poseur-table': [0.53, 0.53],
  'bistro-table': [0.7, 0.7],
  'banquette-bench-run': [2, 0.68],
  'planter-trough-divider': [2, 0.34],
  'flipchart-easel': [0.8, 0.6],
  'locker-bank': [0.4, 0.58],
  'coat-rack': [0.38, 0.37],
  'multifunction-printer': [0.74, 0.73],
  'recycling-station': [1.2, 0.45],
  'tea-point-counter': [1.6, 0.82],
  'phone-booth': [0.8, 0.8],
  'huddle-booth': [1.6, 1.6],
  'fire-extinguisher': [0.24, 0.17],
  'cat-tree': [0.61, 0.6],
  'cat-cave-bed': [0.45, 0.42],
  'crinkle-cat-tunnel': [0.43, 0.92],
  'cat-grass-planter': [0.17, 0.16],
  'cat-food-bowl': [0.16, 0.16],
}

// Parts that rise above eye height (~1.6 m). Desks, sofas, tables and the
// pods' low walls stay below it, so one can look across them.
export const TALL = new Set([
  'wire-shelving-rack',
  'potted-olive-tree',
  'arc-floor-lamp',
  'tambour-cupboard',
  'back-bar-shelf-unit',
  'drinks-fridge',
  'flipchart-easel',
  'locker-bank',
  'coat-rack',
  'phone-booth',
  'huddle-booth',
])

export function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

function footprint(name: string, x: number, z: number, rot = 0): Rect | null {
  const s = SIZE[name]
  if (!s) return null
  const turned = Math.abs(Math.round(rot / (Math.PI / 2))) % 2 === 1
  const [w, d] = turned ? [s[1], s[0]] : s
  return [x - w / 2, z - d / 2, x + w / 2, z + d / 2]
}

function podDepth(snap: Packet, seats: Seats, id: string) {
  const rows = Math.ceil(
    (Math.max(0, ...Object.values(seats[id] || {})) + 1) / 4,
  )
  const screens = snap.screens.filter((t) => t.project === id).length
  // Rows of desks are centred in the pod; the extra strip at the back holds the shared-screen desks.
  const strip = screens ? 1.05 + (Math.ceil(screens / 4) - 1) * 0.9 : 0
  return Math.max(MIN_DEPTH, 1.5 + ROW * rows + strip)
}

export function seatPos(r: Room, slot: number): Point {
  const row = Math.floor(slot / 4),
    across = Math.floor(slot / 2) % 2 ? 1 : -1
  return [
    r.x + (slot % 2 ? 1 : -1) * 0.82,
    0,
    r.front + r.dir * (DESK_AT + row * ROW + across * 1.05),
  ]
}
// +1 when the desk is towards +Z from the seat.
export function seatToward(r: Room, slot: number) {
  return -(Math.floor(slot / 2) % 2 ? 1 : -1) * r.dir
}
export function seatFace(r: Room, slot: number) {
  return seatToward(r, slot) > 0 ? 0 : Math.PI
}
export function deskRow(r: Room, row: number) {
  return r.front + r.dir * (DESK_AT + row * ROW)
}

export function buildWorld(snap: Packet, seats: Seats): World {
  const projects = snap.projects
  const blocks = Math.max(1, Math.ceil(projects.length / 4))
  const top = Math.max(
    MIN_DEPTH,
    ...projects.filter((_, i) => i % 4 < 2).map((p) => podDepth(snap, seats, p.id)),
  )
  const bottom = Math.max(
    MIN_DEPTH,
    ...projects.filter((_, i) => i % 4 >= 2).map((p) => podDepth(snap, seats, p.id)),
  )
  const x0 = -(blocks * BLOCK) / 2 - END,
    x1 = -x0
  const bounds: Rect = [x0, -BAND - top - 0.2, x1, BAND + bottom + 0.2]
  const obstacles: Rect[] = [],
    tall: Rect[] = []
  const solid = (r: Rect | null, name = '') => {
    if (!r) return
    obstacles.push(r)
    if (TALL.has(name)) tall.push(r)
  }
  const rooms: Room[] = projects.map((p, i) => {
    const block = Math.floor(i / 4),
      k = i % 4,
      dir = k < 2 ? -1 : 1
    const depth = dir < 0 ? top : bottom
    const cx = x0 + END + BLOCK * (block + 0.5)
    return {
      id: p.id,
      name: p.name,
      block,
      x: cx + (k % 2 ? 1 : -1) * (POD / 2),
      z: dir * (BAND + depth / 2),
      width: POD,
      depth,
      dir: dir as 1 | -1,
      front: dir * BAND,
      back: dir * (BAND + depth),
      hue: hash(p.id) % 360,
    }
  })
  for (const r of rooms) {
    const rows = Math.ceil(
      (Math.max(0, ...Object.values(seats[r.id] || {})) + 1) / 4,
    )
    for (let row = 0; row < rows; row++) {
      const c = deskRow(r, row)
      obstacles.push([r.x - 1.62, c - 0.8, r.x + 1.62, c + 0.8])
    }
    // low walls: back and both sides, open towards the band
    const lo = Math.min(r.back, r.front + r.dir * 1.2),
      hi = Math.max(r.back, r.front + r.dir * 1.2)
    obstacles.push([r.x - POD / 2 - 0.06, lo, r.x - POD / 2 + 0.06, hi])
    obstacles.push([r.x + POD / 2 - 0.06, lo, r.x + POD / 2 + 0.06, hi])
    // back row furniture
    const b = r.back - r.dir * 0.6
    solid(footprint('potted-olive-tree', r.x - 2.15, b), 'potted-olive-tree')
    solid(footprint('tambour-cupboard', r.x + 2.15, r.back - r.dir * 0.3), 'tambour-cupboard')
    const screens = snap.screens.filter((t) => t.project === r.id).length
    for (let i = 0; i < Math.ceil(screens / 2); i++) {
      const row = Math.floor(i / 2),
        x = r.x + (i % 2 ? 0.8 : -1)
      solid(footprint('sit-stand-desk', x, r.back - r.dir * (0.55 + row * 0.9)))
    }
  }
  const islands: Island[] = []
  for (let b = 0; b < blocks; b++) {
    const kind = ISLANDS[b % ISLANDS.length]
    const island = makeIsland(b, kind, x0 + END + BLOCK * (b + 0.5))
    for (const it of island.items)
      if (it.kind === 'model') solid(footprint(it.name, it.x, it.z, it.rot), it.name)
      else if (it.kind === 'box' && it.y - it.size[1] / 2 < 0.3 && it.size[1] > 0.1)
        obstacles.push([
          it.x - it.size[0] / 2,
          it.z - it.size[2] / 2,
          it.x + it.size[0] / 2,
          it.z + it.size[2] / 2,
        ])
      else if (it.kind === 'pingpong')
        obstacles.push([it.x - 1.1, it.z - 0.6, it.x + 1.1, it.z + 0.6])
      else if (it.kind === 'pool')
        obstacles.push([it.x - 1.25, it.z - 0.75, it.x + 1.25, it.z + 0.75])
      else if (it.kind === 'npc')
        obstacles.push([it.x - 0.25, it.z - 0.25, it.x + 0.25, it.z + 0.25])
    islands.push(island)
  }
  const decor = endDecor(bounds)
  for (const it of decor)
    if (it.kind === 'model') solid(footprint(it.name, it.x, it.z, it.rot), it.name)
  const catSpots = buildCatSpots(bounds, islands, rooms)
  const totalCats = catCount(projects.length)
  const cats: Cat[] = Array.from({ length: totalCats }, (_, i) => ({
    id: 'cat-' + i,
    model: CAT_MODELS[i % CAT_MODELS.length],
    home: catSpots[i % Math.min(catSpots.length, 5)],
    face: (i * 1.1) % (Math.PI * 2),
  }))
  return { rooms, islands, decor, cats, catSpots, obstacles, tall, bounds, band: BAND }
}

function makeIsland(index: number, kind: IslandKind, cx: number): Island {
  const items: Item[] = [],
    spots: Spot[] = []
  const m = (name: string, x: number, z: number, rot = 0, y?: number) =>
    items.push({ kind: 'model', name, x: cx + x, z, rot, y })
  const box = (
    x: number,
    y: number,
    z: number,
    size: [number, number, number],
    color: string,
  ) => items.push({ kind: 'box', x: cx + x, y, z, size, color })
  const spot = (
    x: number,
    z: number,
    face: number,
    pose: Pose,
    act: Act,
    approach: [number, number],
    extra: Partial<Spot> = {},
  ) =>
    spots.push({
      id: index + ':' + spots.length,
      island: index,
      x: cx + x,
      z,
      face,
      pose,
      act,
      approach: [cx + approach[0], approach[1]],
      ...extra,
    })
  const R = Math.PI,
    E = Math.PI / 2
  if (kind === 'lounge') {
    box(0, 0.01, 0, [7.4, 0.02, 5.2], '#b9805a')
    box(0, 0.025, 0, [6.6, 0.01, 4.4], '#d9b48f')
    m('wool-rug', 0, 0, E, 0.031)
    for (const sx of [-1.7, 1.7]) {
      m('breakout-sofa', sx, -2.15)
      box(sx, 0.19, -1.15, [0.5, 0.38, 0.6], '#7a5236')
      m('table-herb-pot', sx, -1.15, 0, 0.38)
      for (const dx of [-0.42, 0.42])
        spot(sx + dx, -1.9, 0, 'sit', 'relax', [sx + dx, -0.45], { nap: true })
    }
    box(0, 0.28, -2.2, [0.6, 0.56, 0.5], '#7a5236')
    m('table-lamp', -0.09, -2.2, 0, 0.56)
    m('office-mug', 0.15, -2.1, 0, 0.56)
    m('arc-floor-lamp', 3, -2, 0, 0.03)
    m('potted-olive-tree', -3.7, -2.25)
    m('potted-olive-tree', 3.7, -2.25)
    for (const sx of [-1.6, -0.6]) {
      m('meeting-chair', sx, 2.05, R)
      spot(sx, 1.95, R, 'sit', 'relax', [sx, 0.5])
    }
    box(-2.45, 0.28, 2.1, [0.5, 0.56, 0.5], '#7a5236')
    m('table-candle-lantern', -2.45, 2.1, 0, 0.56)
    m('wire-shelving-rack', 2.4, 2.55, R)
    spot(2.4, 1.85, R, 'stand', 'read', [2.4, 0.6])
    m('floor-houseplant', 3.75, 2.35)
  } else if (kind === 'games') {
    box(0, 0.01, -1.1, [5.6, 0.02, 3.4], '#34506e')
    box(0, 0.25, -2.55, [2.2, 0.5, 0.5], '#2a2a2e')
    m('wall-display', 0, -2.62)
    box(0.65, 0.535, -2.5, [0.34, 0.07, 0.24], '#ececec')
    m('table-lamp', -0.8, -2.5, 0, 0.5)
    for (const sx of [-1.4, 1.4]) box(sx, 0.45, -2.55, [0.24, 0.9, 0.24], '#1d1d22')
    const beans = ['#f4c430', '#3a86ff', '#8ac926', '#ff595e']
    ;[-1.5, -0.5, 0.5, 1.5].forEach((sx, i) => {
      const z = i === 0 || i === 3 ? -0.95 : -0.7
      items.push({ kind: 'bean', x: cx + sx, z, color: beans[i] })
      spot(sx, z, R, 'low', 'game', [sx, 0.45])
    })
    spot(-2.35, -0.35, R - 0.35, 'stand', 'watch', [-2.35, 0.55])
    const poolGroup = 'pool' + index
    items.push({ kind: 'pool', x: cx - 2.15, z: 2.15, group: poolGroup })
    spot(-3.95, 2.15, E, 'stand', 'pool', [-3.95, 0.85], { group: poolGroup })
    spot(-0.35, 2.15, -E, 'stand', 'pool', [-0.35, 0.85], { group: poolGroup })
    const group = 'pp' + index
    items.push({ kind: 'pingpong', x: cx + 2.35, z: 2.15, group })
    spot(0.7, 2.15, E, 'stand', 'pingpong', [0.7, 0.85], { group })
    spot(4.0, 2.15, -E, 'stand', 'pingpong', [4.0, 0.85], { group })
    m('drinks-fridge', -4.2, -1.6, E)
    spot(-3.35, -1.6, -E, 'stand', 'coffee', [-3.35, 0.4])
    m('waste-sorting-station', -4.2, -0.45, E)
    m('potted-olive-tree', -3.35, -2.65)
    m('floor-houseplant', 3.85, -2.3, E)
  } else if (kind === 'cafe') {
    for (let gx = -3; gx <= 3; gx += 2)
      for (const gz of [-2, 0]) m('cafe-encaustic-floor-tile', gx, gz)
    m('back-bar-shelf-unit', -1, -2.8)
    m('service-counter-module', -1, -1.5)
    m('espresso-machine', -1.55, -1.55, R, 0.95)
    m('coffee-grinder', -0.8, -1.6, R, 0.95)
    m('pos-terminal', -0.2, -1.4, 0, 0.95)
    m('cake-stand', -1.95, -1.35, 0, 0.95)
    items.push({ kind: 'npc', x: cx - 1, z: -2.15, rot: 0, seed: 'barista-' + index, look: 'barista' })
    m('pastry-display-case', 1, -1.5)
    box(1, 1.3, -3, [2.2, 2.6, 0.12], '#40322a')
    m('chalkboard-menu-board', 0.55, -2.92)
    m('neon-window-sign', 1.6, -2.92)
    m('shop-coffee-roaster', 2.6, -2.55)
    m('potted-olive-tree', 3.7, -2.4)
    for (const dx of [-1.5, -0.5])
      spot(dx, -0.75, R, 'stand', 'order', [dx, -0.1])
    for (const tx of [-2.6, -0.9]) {
      const group = 'pt' + index + tx
      m('poseur-table', tx, 1.7)
      m('takeaway-cup', tx + 0.08, 1.68, 0, 1.05)
      m('table-menu-holder', tx - 0.11, 1.75, 0, 1.05)
      spot(tx - 0.45, 1.7, E, 'stand', 'coffee', [tx - 0.45, 0.6], { group })
      spot(tx + 0.45, 1.7, -E, 'stand', 'coffee', [tx + 0.45, 0.6], { group })
    }
    const group = 'bt' + index
    m('bistro-table', 1.7, 1.95)
    m('cake-stand', 1.7, 1.95, 0, 0.75)
    m('bistro-chair', 1.15, 1.95, E)
    m('bistro-chair', 2.25, 1.95, -E)
    spot(1.15, 1.95, E, 'sit', 'coffee', [1.15, 0.75], { group })
    spot(2.25, 1.95, -E, 'sit', 'coffee', [2.25, 0.75], { group })
    m('planter-trough-divider', -1.75, 2.75)
    m('potted-olive-tree', 3.7, 2.35)
  } else {
    box(0, 0.012, 0, [7.6, 0.024, 5.4], '#a47b55')
    for (const sx of [-1.25, 1.25]) {
      const group = 'gb' + index + sx
      m('banquette-bench-run', sx, -2.4)
      m('bistro-table', sx, -1.35)
      m('table-herb-pot', sx - 0.12, -1.35, 0, 0.75)
      m('water-carafe', sx + 0.15, -1.3, 0, 0.75)
      for (const dx of [-0.55, 0.55])
        spot(sx + dx, -2.2, 0, 'sit', 'coffee', [sx + dx, -0.5], { group })
    }
    m('potted-olive-tree', -3.6, -2.4)
    m('potted-olive-tree', 3.6, -2.4)
    const group = 'gt' + index
    m('bistro-table', -1.6, 1.95)
    m('table-herb-pot', -1.73, 1.9, 0, 0.75)
    m('table-candle-lantern', -1.48, 2, 0, 0.75)
    m('bistro-chair', -2.15, 1.95, E)
    m('bistro-chair', -1.05, 1.95, -E)
    spot(-2.15, 1.95, E, 'sit', 'coffee', [-2.15, 0.75], { group })
    spot(-1.05, 1.95, -E, 'sit', 'coffee', [-1.05, 0.75], { group })
    m('flipchart-easel', 1.3, 2.45, R)
    spot(1.3, 1.7, R, 'stand', 'write', [1.3, 0.8])
    m('planter-trough-divider', 2.9, 2.75)
    m('floor-houseplant', 3.65, 1.9, -E)
    for (const [px, pz] of [[2.4, 2.4], [3.2, 2.2], [-3.4, 2.5]])
      m('landscape-pebble', px, pz, px)
  }
  return { index, kind, x: cx, label: ISLAND_LABEL[kind], items, spots }
}

function endDecor([x0, z0, x1, z1]: Rect): Item[] {
  const out: Item[] = []
  const m = (name: string, x: number, z: number, rot = 0, y?: number) =>
    out.push({ kind: 'model', name, x, z, rot, y })
  const E = Math.PI / 2
  // The frames are built at wall height, with the back 3 cm behind their origin.
  for (const z of [-3, -4]) {
    m('framed-wall-art', x0 + 0.031, z, E)
    m('framed-wall-art', x1 - 0.031, z, -E)
  }
  m('floor-houseplant', x0 + 0.5, -4, E)
  m('floor-houseplant', x1 - 0.5, -4, -E)
  for (const dz of [-0.55, -0.15, 0.25]) m('locker-bank', x0 + 0.35, dz, E)
  m('coat-rack', x0 + 0.5, 1.2)
  m('multifunction-printer', x0 + 0.55, 2.6, E)
  m('recycling-station', x0 + 0.35, -2.4, E)
  m('fire-extinguisher', x0 + 0.2, 3.4, E)
  m('tea-point-counter', x1 - 0.5, -1.4, -E)
  m('coffee-machine', x1 - 0.5, -1.75, -E, 0.91)
  m('microwave', x1 - 0.5, -1.05, -E, 0.91)
  m('phone-booth', x1 - 0.5, 1.2, -E)
  m('phone-booth', x1 - 0.5, 2.2, -E)
  m('fire-extinguisher', x1 - 0.2, 3.4, -E)
  for (const [x, z] of [
    [x0 + 0.7, z0 + 0.7],
    [x1 - 0.7, z0 + 0.7],
    [x1 - 0.7, z1 - 0.7],
  ])
    m('potted-olive-tree', x, z)
  // Cat corner in the bay-free southwest wall corner — always part of the office.
  out.push({
    kind: 'box',
    x: x0 + 1.05,
    y: 0.008,
    z: z1 - 1.45,
    size: [1.85, 0.016, 2.55],
    color: '#d8cbb8',
  })
  m('cat-tree', x0 + 0.5, z1 - 0.5, Math.PI * 0.75)
  m('cat-cave-bed', x0 + 0.42, z1 - 1.32, E)
  m('crinkle-cat-tunnel', x0 + 0.55, z1 - 2.3, 0.16)
  m('cat-food-bowl', x0 + 1.18, z1 - 0.34, Math.PI)
  m('cat-grass-planter', x0 + 1.54, z1 - 0.34, Math.PI)
  return out
}

function buildCatSpots([x0, , x1, z1]: Rect, islands: Island[], rooms: Room[]): [number, number][] {
  const spots: [number, number][] = [
    // Around the southwest cat corner (bed, bowl, tunnel, tree, rug edge)
    [x0 + 1.25, z1 - 1.25],
    [x0 + 1.25, z1 - 2.25],
    [x0 + 1.45, z1 - 0.85],
    [x0 + 1.85, z1 - 1.65],
    [x0 + 1.55, z1 - 3.1],
    // Open ends of the central band
    [x0 + 1.55, 0.2],
    [x1 - 1.55, 0.2],
  ]
  for (const island of islands) {
    spots.push([island.x - 3.4, 0.6], [island.x + 3.4, 0.6], [island.x, -3.5], [island.x, 3.5])
  }
  for (const room of rooms) {
    spots.push([room.x, room.front - room.dir * 0.45])
  }
  return spots
}
