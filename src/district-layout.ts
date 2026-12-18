import { streetZ } from './city-layout'
import type { Rect } from './world'

export type Placement = [x: number, z: number, yaw?: number, y?: number]
export type Surface = { x: number; z: number; width: number; depth: number; height?: number }

const BLOCK = 56
const HALF = BLOCK / 2
const DETAIL_RADIUS = 116
const LOT_X = [12, 28, 44]
const LOT_Z = [14, 42]
const PARK = 'park'

const neighbourhoods = [
  ['tokyo-apartment-block', 'tokyo-corner-shophouse', 'tokyo-convenience-store',
    'tokyo-wide-shophouse', PARK, 'tokyo-amusement-parlour'],
  ['storybook-modern-cube-house', 'storybook-modern-gable-house', 'tokyo-apartment-block',
    'tokyo-two-storey-shophouse', PARK, 'tokyo-small-shrine-hall'],
  ['tokyo-three-storey-shophouse', 'tokyo-wide-shophouse', 'storybook-chinese-hexagonal-pavilion',
    PARK, 'storybook-modern-cube-house', 'tokyo-convenience-store'],
  ['storybook-carousel', 'storybook-ferris-wheel', 'storybook-chinese-hexagonal-pavilion',
    'storybook-spinning-teacup-ride', PARK, 'storybook-modern-gable-house'],
]

// The largest civic buildings occupy the middle of a frontage. Narrow corner
// models fit beside them, and side/south blocks mix in lower-rise NYC buildings
// so the neighbourhood around the office blends all three kits seamlessly.
const newYorkLots: Record<string, [slot: number, name: string][]> = {
  '-2:-1': [[1, 'public-school'], [2, 'tokyo-corner-shophouse'], [3, 'brick-church'], [4, 'prewar-apartment-house'], [5, 'narrow-walk-up']],
  '-2:0': [[0, 'office-tower'], [1, 'beaux-arts-rail-terminal'], [4, 'art-deco-setback-tower']],
  '-2:1': [[0, 'narrow-triangular-limestone-office'], [1, 'department-store'], [3, 'brick-tenement'], [4, 'postwar-apartment-slab'], [5, PARK]],
  '-1:-2': [[0, 'auto-repair-garage'], [2, 'one-storey-shop-row'], [4, 'parking-garage'], [5, 'narrow-walk-up']],
  '-1:-1': [[0, 'corner-tenement'], [2, 'movie-theater']],
  '-1:0': [[0, 'corner-shop'], [3, 'brownstone-row-house'], [5, 'cast-iron-loft']],
  '-1:2': [[0, 'fire-station'], [1, 'classical-bank'], [5, 'brick-tenement']],
  '0:-2': [[3, 'brick-tenement'], [5, 'narrow-walk-up']],
  '0:-1': [[0, 'corner-shop'], [5, 'brownstone-row-house']],
  '0:1': [[0, 'brownstone-row-house'], [5, 'fire-station']],
  '0:2': [[0, 'one-storey-shop-row'], [4, 'cast-iron-loft']],
  '1:-1': [[0, 'auto-repair-garage'], [3, 'corner-tenement']],
  '1:0': [[0, 'brownstone-row-house'], [2, 'corner-shop']],
  '1:1': [[2, 'narrow-walk-up']],
}
const skylineBuildings = ['brownstone-row-house', 'brick-tenement', 'cast-iron-loft', 'office-tower']

export const buildingSizes: Record<string, [number, number, number]> = {
  'tokyo-apartment-block': [12, 4, 9],
  'tokyo-corner-shophouse': [4, 4, 9.5],
  'tokyo-convenience-store': [8, 4, 3.4],
  'tokyo-wide-shophouse': [8, 4, 8.3],
  'tokyo-amusement-parlour': [8, 4, 9.4],
  'tokyo-two-storey-shophouse': [4, 4, 7.7],
  'tokyo-three-storey-shophouse': [4, 4, 9.4],
  'tokyo-small-shrine-hall': [4, 4, 3.6],
  'storybook-modern-cube-house': [8, 8, 6.3],
  'storybook-modern-gable-house': [6.3, 10.3, 6.7],
  'storybook-chinese-hexagonal-pavilion': [5.1, 4.7, 5.1],
  'storybook-carousel': [9.9, 10.7, 8.7],
  'storybook-ferris-wheel': [16.4, 7.5, 18],
  'storybook-spinning-teacup-ride': [12, 12, 6.1],
  'street-diner': [8, 4, 5.5],
  'auto-repair-garage': [12, 8, 7.2],
  'classical-bank': [12, 12, 10.2],
  'beaux-arts-rail-terminal': [20, 16, 24.03],
  'brick-church': [8, 12, 16.4],
  'brownstone-row-house': [8, 8, 17.06],
  'corner-shop': [8.85, 8.85, 7],
  'corner-tenement': [8.61, 13.2, 20.06],
  'department-store': [16, 12.75, 23.06],
  'fire-station': [8, 8, 7],
  'cast-iron-loft': [12, 8.95, 20.06],
  'movie-theater': [12, 8, 13],
  'office-tower': [8, 8, 28.03],
  'parking-garage': [12, 12, 17.06],
  'postwar-apartment-slab': [16, 12, 50.06],
  'prewar-apartment-house': [16, 12, 41.06],
  'public-school': [20, 12, 13.2],
  'art-deco-setback-tower': [16, 16, 60],
  'one-storey-shop-row': [12, 8.92, 4.66],
  'brick-tenement': [8, 9.2, 23.06],
  'narrow-walk-up': [4, 9.37, 13],
  'narrow-triangular-limestone-office': [8, 12, 31.94],
}

export function buildDistrict(bounds: Rect) {
  const [left, back, right, front] = bounds
  const avenue = streetZ(back)
  const avenueRadius = Math.max(64, Math.ceil((right + 40) / 8) * 8)
  const columns = Math.max(5, Math.ceil((right + 240) / BLOCK))
  const minX = -columns * BLOCK - HALF
  const maxX = -minX
  const minRow = -6
  const maxRow = Math.max(4, Math.ceil((front - avenue + 200) / BLOCK))
  const models: Record<string, Placement[]> = {}
  const streets: Surface[] = []
  const walks: Surface[] = []
  const markings: Surface[] = []
  const lawns: Surface[] = []
  const skyline: Surface[] = []
  const blocks: { col: number; row: number; lots: string[] }[] = []
  const add = (name: string, x: number, z: number, yaw = 0, y = 0) => {
    ;(models[name] ??= []).push([x, z, yaw, y])
  }

  for (let row = minRow; row < maxRow; row++) {
    for (let col = -columns; col <= columns; col++) {
      const x = col * BLOCK
      const north = avenue + row * BLOCK
      const south = north + BLOCK
      const z = north + HALF
      const detailed = Math.hypot(x, z - avenue) < DETAIL_RADIUS
      const occupied = x + HALF > left - 8 && x - HALF < right + 8
        && south > back - 3 && north < front + 8

      if (north !== avenue && !(occupied && north > back - 8 && north < front + 8)) {
        streets.push({ x, z: north, width: BLOCK, depth: 8 })
        for (let dx = -20; dx <= 20; dx += 8) {
          markings.push({ x: x + dx, z: north, width: 2.4, depth: 0.13 })
        }
      }
      const edge = x - HALF
      if (!(edge > left - 6 && edge < right + 6 && south > back - 6 && north < front + 6)) {
        // Leave the office avenue continuous through the junction, with flush paving.
        const start = north + 4
        const end = south - 4
        streets.push({ x: edge, z: (start + end) / 2, width: 8, depth: end - start })
        for (let dz = 12; dz < 48; dz += 8) {
          markings.push({ x: edge, z: north + dz, width: 0.13, depth: 2.4 })
        }
      }
      if (occupied) continue

      walks.push(
        { x, z: north + 6, width: 48, depth: 4 },
        { x, z: south - 6, width: 48, depth: 4 },
        { x: x - 22, z, width: 4, depth: 40 },
        { x: x + 22, z, width: 4, depth: 40 },
      )
      const special = row === -1 && col === 1
      const pattern = special ? 3 : ((col + row * 2) % 3 + 3) % 3
      const main = row === -1 && col === 0
      const count = special || main ? 6 : 4 + ((col * 3 + row * 2) % 5 + 5) % 5
      const lots = [...neighbourhoods[pattern], 'tokyo-two-storey-shophouse', 'storybook-modern-cube-house'].slice(0, count)
      if (!lots.includes(PARK)) lots[count - 1] = PARK
      if (main) lots[4] = 'street-diner'
      if (special) lots[5] = 'tokyo-amusement-parlour'
      for (const [slot, name] of newYorkLots[row + ':' + col] ?? []) lots[slot] = name
      if (!detailed && (row + col) % 2 === 0) {
        lots[0] = skylineBuildings[Math.abs(col + row * 3) % skylineBuildings.length]
      }
      blocks.push({ row, col, lots })

      lots.forEach((name, index) => {
        const infill = index >= 6
        const baseX = edge + (infill ? (index === 6 ? 20 : 36) : LOT_X[index % 3])
        const baseZ = north + (infill ? HALF : LOT_Z[Math.floor(index / 3)])
        const facesSouth = index >= 3
        const yaw = facesSouth ? 0 : Math.PI
        const forward = facesSouth ? 1 : -1
        if (name === PARK) {
          const parkWidth = index % 3 === 1 ? 14 : 10
          const lotX = Math.max(edge + 8 + parkWidth / 2, Math.min(edge + 48 - parkWidth / 2, baseX))
          const lotZ = Math.max(north + 14, Math.min(north + 42, baseZ))
          const spread = parkWidth === 14 ? 4 : 3
          lawns.push({ x: lotX, z: lotZ, width: parkWidth, depth: 12 })
          if (detailed) {
            add('tokyo-cherry-blossom-tree', lotX - spread, lotZ - 4)
            add('tokyo-cherry-blossom-tree', lotX + spread, lotZ + 4, Math.PI)
            add('tokyo-wooden-bench', lotX - spread, lotZ, yaw)
            add('storybook-park-bench', lotX + spread, lotZ, yaw + Math.PI)
            add('storybook-castle-garden-topiary', lotX + spread, lotZ - 4)
            add('storybook-fairground-lamp-post', lotX - spread, lotZ + 4)
            add('tokyo-pavement-tile', lotX, lotZ)
          } else if ((row + col) % 2 === 0) {
            add('tokyo-cherry-blossom-tree', lotX, lotZ)
          }
          return
        }
        const [width, depth, height] = buildingSizes[name]
        const marginX = width / 2 + (width % 1 ? 0.5 : 0)
        const marginZ = depth / 2 + (depth % 1 ? 0.8 : 0)
        const lotX = Math.max(edge + 8 + marginX, Math.min(edge + 48 - marginX, baseX))
        const lotZ = Math.max(north + 8 + marginZ, Math.min(north + 48 - marginZ, baseZ))
        if (!detailed) {
          skyline.push({ x: lotX, z: lotZ, width, depth, height })
          return
        }
        add(name, lotX, lotZ, yaw)
        if (name === 'tokyo-small-shrine-hall') add('tokyo-torii-gate', lotX, lotZ + forward * 4, yaw)
        if (name === 'tokyo-convenience-store') add('tokyo-vending-machine', lotX + 4, lotZ + forward * 4, yaw)
        if (name === 'tokyo-wide-shophouse') add('tokyo-ramen-yatai-stall', lotX + 4, lotZ + forward * 4, yaw)
        if (name === 'storybook-carousel') add('storybook-cotton-candy-cart', lotX + 4, lotZ + forward * 6, yaw)
      })
      if (detailed) {
        if (count <= 6) {
          walks.push({ x, z, width: 42, depth: 3 })
          lawns.push(
            { x: x - 12, z: z - 5, width: 12, depth: 6 },
            { x: x + 12, z: z + 5, width: 12, depth: 6 },
          )
          add('tokyo-cherry-blossom-tree', x - 12, z - 4)
          add('storybook-castle-garden-topiary', x + 12, z + 4)
          add('tokyo-wooden-bench', x + 4, z + 4, Math.PI)
        }
        add('tokyo-traffic-signal', edge + 8, south - 6, 0)
        add('tokyo-convex-traffic-mirror', edge + 8, north + 6, Math.PI)
        if (main) {
          add('subway-entrance', 12, south - 6, Math.PI / 2)
          add('newsstand', -8, south - 6)
        }
        if (south === avenue && col % 2 === 0) add('tokyo-road-direction-sign', x, south - 2, -Math.PI / 2)
        add('tokyo-asphalt-road-tile', edge, north, 0, 0.006)
        for (const offset of [-2.8, -1.4, 0, 1.4, 2.8]) {
          markings.push({ x: edge + offset, z: south - 5, width: 0.65, depth: 2.4 })
        }
      }
      for (const offset of [-14, 14]) {
        const px = x + offset
        if (north !== avenue || Math.abs(px) >= avenueRadius) add('street-lamp', px, north + 6, Math.PI / 2)
        if (south !== avenue || Math.abs(px) >= avenueRadius) add('street-lamp', px, south - 6, -Math.PI / 2)
        add('street-lamp', edge + 6, z + offset, Math.PI)
        add('street-lamp', edge + 50, z + offset, 0)
      }
    }
    const north = avenue + row * BLOCK
    streets.push({ x: maxX, z: north + HALF, width: 8, depth: BLOCK })
  }

  // The single line has its own centre lane. Road traffic uses the two outer lanes.
  for (let x = minX + 2; x < maxX; x += 4) add('tokyo-tram-track-tile', x, avenue, Math.PI / 2, 0.012)
  return { models, streets, walks, lawns, markings, skyline, blocks, minX, maxX, avenue }
}

export const RETRO_CARS = [
  'retro-boxy-sedan-70s', 'retro-camper-van', 'retro-convertible-60s', 'retro-hatchback-80s',
  'retro-muscle-car-60s', 'retro-pickup-truck-70s', 'retro-station-wagon-70s', 'retro-wedge-coupe-80s',
] as const

export function isDistrictBuilding(name: string) {
  return Object.hasOwn(buildingSizes, name)
}

export function cityTraffic([, back, right]: Rect) {
  const avenue = streetZ(back)
  const fleets = [
    ['yellow-cab', RETRO_CARS[0], RETRO_CARS[1], 'tokyo-kei-van'],
    ['city-bus', RETRO_CARS[2], RETRO_CARS[3], 'tokyo-city-taxi'],
    [RETRO_CARS[4], RETRO_CARS[5], 'tokyo-delivery-moped'],
    [RETRO_CARS[6], RETRO_CARS[7]],
  ]
  return fleets.map((vehicles, i) => {
    const east = Math.max(BLOCK, Math.ceil((right + HALF + 8) / BLOCK) * BLOCK)
    const center = [0, -BLOCK, east, -2 * BLOCK][i]
    const north = i === 2 ? avenue : avenue - BLOCK
    const road: Rect = [center - HALF, north, center + HALF, north + BLOCK]
    return { vehicles, road, speed: i === 1 ? 6 : 8 }
  })
}
