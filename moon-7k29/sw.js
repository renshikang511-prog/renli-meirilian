const files=["0.webp","1.webp","2.webp","3.webp","index.html","p0.webp","p1.webp","p12.webp","p13.webp","p14.webp","p15.webp","p2.webp","p20.webp","p21.webp","p22.webp","p23.webp","p3.webp","p4.webp","p5.webp","p8.webp","p9.webp","sea.mp3","three.js","wallet.webp","world5.js","start.js","rest.js"],name="celadon-2027-v5"
const asset=f=>new URL(f,self.registration.scope).href
self.addEventListener("install",e=>e.waitUntil((async()=>{
 const c=await caches.open(name)
 for(const f of files)if(!await c.match(asset(f)))await c.add(new Request(asset(f),{cache:f==="index.html"?"reload":"default"}))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);u.search=''
 const key=u.href===self.registration.scope?asset('index.html'):u.href
 if(e.request.method!=='GET'||!files.some(f=>asset(f)===key))return
 e.respondWith((async()=>{
 const r=await (await caches.open(name)).match(key)
 if(!r)return fetch(e.request)
 const m=/^bytes=(\d+)-(\d*)$/.exec(e.request.headers.get('Range')||'')
 if(!m)return r
 const b=await r.arrayBuffer(),start=Number(m[1]),end=m[2]?Math.min(b.byteLength-1,Number(m[2])):b.byteLength-1
 return new Response(b.slice(start,end+1),{status:206,headers:{'Content-Range':'bytes '+start+'-'+end+'/'+b.byteLength,'Content-Type':r.headers.get('Content-Type'),'Content-Length':end-start+1}})
 })())
})