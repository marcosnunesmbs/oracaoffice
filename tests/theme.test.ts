import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fallback, resolveTheme } from '../server/theme.ts'

function plugin(root: string, id: string, themes: Record<string, object>) {
  const dir = path.join(root, 'plugins', id)
  mkdirSync(path.join(dir, 'abc', 'themes'), { recursive: true })
  writeFileSync(path.join(dir, 'current'), 'abc')
  writeFileSync(
    path.join(dir, 'abc', 'orca-plugin.json'),
    JSON.stringify({
      contributes: {
        themes: Object.keys(themes).map((t) => ({ id: t, path: 'themes/' + t + '.json' })),
      },
    }),
  )
  for (const [t, body] of Object.entries(themes))
    writeFileSync(path.join(dir, 'abc', 'themes', t + '.json'), JSON.stringify(body))
}

test('tema segue o modo e os temas de plugin escolhidos no Orca', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'orca-theme-'))
  plugin(root, 'pub.night', { night: { base: 'dark', tokens: { '--background': '#000000', 'bad': 'x' } } })
  plugin(root, 'pub.day', { day: { base: 'light', tokens: { '--background': '#ffffff' } } })
  const t = resolveTheme(
    { theme: 'system', pluginAppThemeDark: 'plugin:pub.night/night', pluginAppThemeLight: 'plugin:pub.day/day' },
    root,
  )
  assert.equal(t.mode, 'system')
  assert.deepEqual(t.dark.tokens, { '--background': '#000000' })
  assert.equal(t.light.tokens['--background'], '#ffffff')
  const builtIn = resolveTheme({ theme: 'dark', pluginAppThemeDark: 'plugin:pub.day/day' }, root)
  assert.equal(builtIn.mode, 'dark')
  assert.equal(builtIn.dark, fallback.dark, 'tema claro não substitui o escuro')
  assert.equal(resolveTheme({ pluginAppThemeDark: 'plugin:missing/x' }, root).dark, fallback.dark)
})
