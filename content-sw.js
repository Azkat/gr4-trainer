/* コンテンツ（data/ img/ lab/）を有効版のキャッシュから返す。
   workbox の生成 SW から importScripts で読み込まれ、workbox より先に fetch を処理する。
   有効版ポインタはアプリが全件保存・照合を終えたときだけ書き換える（src/offline/contentCache.ts）。 */

const GR4_META = 'gr4-meta';
const GR4_PREFIX = 'gr4-content-';
let gr4Active = null;

function gr4Scope() {
  return new URL(self.registration.scope).pathname;
}

async function gr4ActiveCache() {
  if (gr4Active) return gr4Active;
  try {
    const meta = await caches.open(GR4_META);
    const res = await meta.match(new URL('__gr4/active-content', self.registration.scope).href);
    if (res) gr4Active = (await res.json()).cacheName;
  } catch (e) {
    /* なし */
  }
  return gr4Active;
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'gr4-content-updated') gr4Active = null;
});

async function gr4Respond(request, url) {
  const key = url.origin + url.pathname;
  const name = await gr4ActiveCache();
  if (name) {
    const cache = await caches.open(name);
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  // 有効版に無ければ、ほかの版 → ネット
  for (const k of await caches.keys()) {
    if (!k.startsWith(GR4_PREFIX) || k === name) continue;
    const hit = await (await caches.open(k)).match(key);
    if (hit) return hit;
  }
  try {
    return await fetch(request);
  } catch (e) {
    return new Response('offline', { status: 504, statusText: 'Offline (not cached)' });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const scope = gr4Scope();
  if (!url.pathname.startsWith(scope)) return;
  const rel = url.pathname.slice(scope.length);
  if (!/^(data|img|lab)\//.test(rel)) return;
  // 一括保存中のダウンロードはネットへ素通し
  if (url.searchParams.has('gr4dl')) return;
  event.respondWith(gr4Respond(req, url));
});
