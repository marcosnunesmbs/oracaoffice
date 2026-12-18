// Generates the PWA icons in public/ from the header logo (rounded square with three slanted bars).
// Run with: node scripts/icons.mjs   (needs Edge or BROWSER_CHANNEL; Playwright renders the SVG)
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'

const BG = '#18181b'
const FG = '#fafafa'

// Same geometry as .logo in src/style.css (20 px box, 5 px radius, 3 px bars 8/12/8 tall,
// 2 px gap, skewY(-22deg)), scaled to `size`. `bleed` fills the whole square (maskable).
function logo(size, { bleed = false, glyph = 1 } = {}) {
  const u = (size / 20) * glyph
  const c = size / 2
  const w = 3 * u
  const gap = 2 * u
  const left = c - (3 * w + 2 * gap) / 2
  const bars = [8, 12, 8]
    .map((h, i) => {
      const x = left + i * (w + gap)
      const cx = x + w / 2
      return `<rect x="${x}" y="${c - (h * u) / 2}" width="${w}" height="${h * u}" rx="${u}"
        transform="translate(${cx} ${c}) skewY(-22) translate(${-cx} ${-c})"/>`
    })
    .join('')
  const r = bleed ? 0 : (5 * size) / 20
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" fill="${BG}"/>
  <g fill="${FG}">${bars}</g>
</svg>`
}

// ICO with PNG entries (supported since Windows Vista).
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length)
  head.writeUInt16LE(0, 0)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pngs.length, 4)
  let offset = head.length
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i
    head.writeUInt8(size >= 256 ? 0 : size, e)
    head.writeUInt8(size >= 256 ? 0 : size, e + 1)
    head.writeUInt8(0, e + 2)
    head.writeUInt8(0, e + 3)
    head.writeUInt16LE(1, e + 4)
    head.writeUInt16LE(32, e + 6)
    head.writeUInt32LE(data.length, e + 8)
    head.writeUInt32LE(offset, e + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...pngs.map((p) => p.data)])
}

const out = path.resolve('public')
await mkdir(path.join(out, 'icons'), { recursive: true })
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const page = await browser.newPage()
async function png(svg, size) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`)
  return page.locator('svg').screenshot({ omitBackground: true })
}

await writeFile(path.join(out, 'icons', 'icon.svg'), logo(512))
await writeFile(path.join(out, 'icons', 'maskable.svg'), logo(512, { bleed: true, glyph: 0.78 }))
for (const size of [48, 72, 96, 128, 144, 152, 192, 256, 384, 512])
  await writeFile(path.join(out, 'icons', `icon-${size}.png`), await png(logo(size), size))
for (const size of [192, 512])
  await writeFile(
    path.join(out, 'icons', `maskable-${size}.png`),
    await png(logo(size, { bleed: true, glyph: 0.78 }), size),
  )
// iOS rounds the corners itself, so the touch icon is full-bleed.
await writeFile(path.join(out, 'icons', 'apple-touch-icon.png'), await png(logo(180, { bleed: true, glyph: 0.85 }), 180))
const entries = []
for (const size of [16, 24, 32, 48, 64, 128, 256]) entries.push({ size, data: await png(logo(size), size) })
await writeFile(path.join(out, 'favicon.ico'), ico(entries))
await browser.close()
console.log('Ícones gerados em public/')
