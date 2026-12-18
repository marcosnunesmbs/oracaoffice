import type { Rect, World } from './world'

export const STREET_LEVEL = -0.21
export const DOOR_WIDTH = 2
export const DOOR_HEIGHT = 2.1

export function streetZ(back: number) {
  return Math.floor((back - 14) / 4) * 4
}

export function cityEntrance([left, back]: Rect) {
  return { x: left + 1.6, z: back - 0.15, sidewalk: streetZ(back) + 12 }
}

export function streetFloor(z: number, doorZ: number, sidewalk: number) {
  if (z >= doorZ) return 0
  return STREET_LEVEL * Math.min(1, (doorZ - z) / (doorZ - sidewalk))
}

export function cityWalkingArea(world: World) {
  const [left, back, right, front] = world.bounds
  const { x } = cityEntrance(world.bounds)
  const bounds: Rect = [left, streetZ(back) + 8, right, front]
  const walls: Rect[] = [
    [left, back - 0.3, x - DOOR_WIDTH / 2, back],
    [x + DOOR_WIDTH / 2, back - 0.3, right, back],
  ]
  return { bounds, obstacles: [...world.obstacles, ...walls] }
}
