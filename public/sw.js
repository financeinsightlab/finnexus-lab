/**
 * Kunwar Analytics service worker. Only the explicitly public offline assets
 * may use the cache. Authentication, data APIs and private workspaces always
 * use normal browser network handling, including POST/PUT/DELETE.
 */
const CACHE_NAME = 'Kunwar Analytics-v1';
const PRE_CACHE = ['/', '/manifest.json', '/icons/icon-192.png', '/icons/icon-512.png'];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(PRE_CACHE)));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Never intercept mutations, APIs, OAuth, cross-origin calls or private
  // navigation. This prevents stale/offline fallback from masking errors.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/^\/(api|auth|admin|account|checkout|dashboard)(\/|$)/.test(url.pathname) ||
      url.pathname.startsWith('/business-solutions/data-workbench') ||
      url.pathname.startsWith('/placement-day-war-room')) return;
  if (request.mode === 'navigate') {
    // Homepage only: a cached public landing page is not a substitute for a
    // missing customer report, URL, calculation, or authentication flow.
    if (url.pathname !== '/' || url.search) return;
    event.respondWith(fetch(request).catch(() => caches.match('/')));
    return;
  }
  // Only explicitly precached public resources can be returned from cache.
  // No source files, JSON, user responses or new dynamic cache entries.
  if (!url.search && PRE_CACHE.includes(url.pathname) && url.pathname !== '/') {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
  }
});