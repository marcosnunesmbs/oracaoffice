// Orca Office service worker: makes the app installable without caching app code or data.
// The office only works with the local server online, so the API, SSE, /kit and the bundles
// always go to the network. Only a page navigation that fails gets a short offline notice.
const OFFLINE = `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Orca Office</title>
<body style="margin:0;display:grid;place-items:center;height:100vh;background:#18181b;color:#fafafa;font:15px system-ui,sans-serif;text-align:center">
<div><p style="font-weight:650;font-size:18px">Orca Office está offline</p>
<p style="opacity:.7">O servidor local não respondeu. Inicie-o (npm start) e tente de novo.</p>
<button onclick="location.reload()" style="font:inherit;padding:6px 14px;border-radius:6px;border:0;cursor:pointer">Tentar de novo</button></div>`

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return
  e.respondWith(
    fetch(e.request).catch(
      () => new Response(OFFLINE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
    ),
  )
})
