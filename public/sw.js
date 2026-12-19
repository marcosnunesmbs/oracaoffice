// Orca Office service worker: makes the app installable without caching app code or data.
// The office only works with the local server online, so the API, SSE, /kit and the bundles
// always go to the network. Only a page navigation that fails gets a short offline notice.
// The one thing kept in Cache Storage is the office's last language (sent by the page via
// postMessage), so the notice reads in that language.
const META = 'orca-office-meta'
const LANG_KEY = '/__orca-office/language'

const TEXT = {
  'pt-BR': {
    title: 'Orca Office está offline',
    body: 'O servidor local não respondeu. Inicie-o (npm start) e tente de novo.',
    retry: 'Tentar de novo',
  },
  en: {
    title: 'Orca Office is offline',
    body: "The local server didn't respond. Start it (npm start) and try again.",
    retry: 'Try again',
  },
}

function pick(tag) {
  const t = String(tag || '').toLowerCase()
  if (t.startsWith('pt')) return 'pt-BR'
  if (t.startsWith('en')) return 'en'
  return null
}

async function savedLanguage() {
  try {
    const cache = await caches.open(META)
    const hit = await cache.match(LANG_KEY)
    if (hit) return pick(await hit.text())
  } catch {}
  return null
}

function offline(lang) {
  const t = TEXT[lang]
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Orca Office</title>
<body style="margin:0;display:grid;place-items:center;height:100vh;background:#18181b;color:#fafafa;font:15px system-ui,sans-serif;text-align:center">
<div><p style="font-weight:650;font-size:18px">${t.title}</p>
<p style="opacity:.7">${t.body}</p>
<button onclick="location.reload()" style="font:inherit;padding:6px 14px;border-radius:6px;border:0;cursor:pointer">${t.retry}</button></div>`
}

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('message', (e) => {
  const lang = pick(e.data && e.data.type === 'language' ? e.data.language : null)
  if (!lang) return
  e.waitUntil(caches.open(META).then((c) => c.put(LANG_KEY, new Response(lang))).catch(() => {}))
})
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return
  e.respondWith(
    fetch(e.request).catch(async () => {
      const lang = (await savedLanguage()) || pick(self.navigator.language) || 'en'
      return new Response(offline(lang), { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    }),
  )
})
