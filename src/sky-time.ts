const DAY_MS = 86_400_000
const LUNATION = 29.53058867
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)

export type CityTimeMode = 'clock' | 'night' | 'day'

// Azimuth runs east to west. The highest point sits over the middle of the city.
function arc(hour: number, peak: number): [number, number, number] {
  const angle = (hour - 6) * Math.PI / 12
  const height = Math.sin(angle)
  return [Math.cos(angle), height * Math.sin(peak), -height * Math.cos(peak)]
}

export function skyAt(time: Date, mode: CityTimeMode = 'clock') {
  const hour = mode === 'day'
    ? 12
    : mode === 'night'
      ? 0
      : time.getHours() + time.getMinutes() / 60 + time.getSeconds() / 3600
  const age = (time.getTime() - NEW_MOON) / DAY_MS
  const phase = ((age % LUNATION) + LUNATION) % LUNATION / LUNATION
  const sun = arc(hour, Math.PI * 0.30)
  const dusk = Math.min(1, Math.max(0, (0.11 - sun[1]) / 0.21))
  return {
    sun,
    moon: arc((hour + 12) % 24, Math.PI * 0.27),
    phase: mode === 'clock' ? phase * Math.PI * 2 : Math.PI,
    streetLights: dusk * dusk * (3 - 2 * dusk),
  }
}
