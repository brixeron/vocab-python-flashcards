"use strict";
// Bump VERSION and asset query versions together for each published release.
const PREFIX="vocab-python-flashcards-";
const VERSION=PREFIX+"v12";
const scope=new URL(self.registration.scope);
const url=path=>new URL(path,scope).href;
const INDEX=url("index.html");
const ASSETS=[INDEX,url("style.css?v=12"),url("app.js?v=12"),url("cards.json?v=12"),url("manifest.webmanifest"),url("icons/icon-192.png"),url("icons/icon-512.png")];
const allowed=new Set(ASSETS);
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(VERSION);
    await cache.addAll(ASSETS.map(asset=>new Request(asset,{cache:"reload"})));
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==VERSION).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("message",event=>{
  if(event.data?.type==="ACTIVATE_UPDATE")event.waitUntil(self.skipWaiting());
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const u=new URL(request.url);
  if(u.origin!==scope.origin)return;
  const entry=request.mode==="navigate"&&(u.pathname===scope.pathname||u.pathname===new URL(INDEX).pathname);
  if(!entry&&!allowed.has(u.href))return;
  event.respondWith((async()=>{
    const cache=await caches.open(VERSION);
    const cached=await cache.match(entry?INDEX:u.href);
    if(cached)return cached;
    // Storage can be evicted; do not cache arbitrary network responses.
    return fetch(request);
  })());
});
