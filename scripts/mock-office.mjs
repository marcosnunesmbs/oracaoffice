// Isolate browser tests and screenshots from the real office's settings and inventory.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { tsImport } from 'tsx/esm/api'
const { SettingsStore } = await tsImport('../server/settings.ts', import.meta.url)

export async function mockOffice(page, packet) {
  const dir = mkdtempSync(join(tmpdir(), 'orca-ui-'))
  const store = new SettingsStore(dir)
  page.on('close', () => rmSync(dir, { recursive: true, force: true }))
  const prefs = () => store.get().preferences
  const people = new Map()
  let initial = packet
  await page.route('**/api/preferences', route => {
    const req = route.request()
    if (req.method() === 'POST' && !store.updatePreferences(req.postDataJSON()))
      return route.fulfill({ status: 400, json: { error: 'invalid_settings' } })
    return route.fulfill({ json: store.snapshot() })
  })
  await page.exposeFunction('officeUpdate', (p = initial) => {
    if (p.base) people.clear()
    for (const id of p.removed.people ?? []) people.delete(id)
    for (const person of p.people) people.set(person.id, person)
    store.observe(p, { ...p, people: [...people.values()] })
    return { packet: p, preferences: store.snapshot() }
  })
  await page.addInitScript(() => {
    window.EventSource = class extends EventTarget {
      constructor() {
        super()
        window.officeEmit = async p => {
          const { packet, preferences } = await window.officeUpdate(p)
          this.dispatchEvent(new MessageEvent('preferences', { data: JSON.stringify(preferences) }))
          this.onmessage({ data: JSON.stringify(packet) })
        }
        setTimeout(() => window.officeEmit(), 20)
      }
      close() {}
    }
  })
  return { prefs, setInitial: p => { initial = p } }
}
