/* Public static assets only. No HTML, API, signed image, mutation or user data cache. */
const CACHE='decpro-public-assets-v2';
const OFFLINE='/offline.html';
function cacheable(request){const url=new URL(request.url);return request.method==='GET'&&url.origin===self.location.origin&&!url.search&&(url.pathname===OFFLINE||url.pathname.startsWith('/_next/static/')||url.pathname.startsWith('/pwa/')||url.pathname.startsWith('/branding/'));}
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([OFFLINE,'/pwa/icon-192.png','/pwa/icon-512.png'])).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('decpro-public-assets-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;if(cacheable(event.request)){event.respondWith(caches.open(CACHE).then(async cache=>{
 // Development reuses chunk URLs across edits. Cache-first would serve stale
 // CSS/JS with new server HTML. HTTP caching still handles immutable prod URLs.
 if(new URL(event.request.url).pathname.startsWith('/_next/static/')) {
  try {const response=await fetch(event.request);if(response.ok&&response.type!=='opaque')await cache.put(event.request,response.clone());return response;}
  catch(error){const hit=await cache.match(event.request);if(hit)return hit;throw error;}
 }
 const hit=await cache.match(event.request);if(hit)return hit;const response=await fetch(event.request);if(response.ok&&response.type!=='opaque')await cache.put(event.request,response.clone());return response;
}));return;}if(event.request.mode==='navigate')event.respondWith(fetch(event.request).catch(()=>caches.open(CACHE).then(cache=>cache.match(OFFLINE))));});
// Transport is not subscribed/configured by the app. Future push shows no PII
// on the device lock screen and opens only the authenticated inbox.
self.addEventListener('push',event=>{event.waitUntil(self.registration.showNotification('DecPro',{body:'Você tem uma nova notificação. Abra o DecPro para consultar.',icon:'/pwa/icon-192.png',badge:'/pwa/icon-192.png',data:{url:'/notificacoes'}}));});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(self.clients.openWindow('/notificacoes'));});
