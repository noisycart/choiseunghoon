importScripts('./parse.js')
const version='call-notes-v20'
const assets=['./','./parse.js','./ui.js','./style.css','./manifest.webmanifest','./192.png','./512.png']
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(Promise.all([clients.claim(),caches.delete('call-notes-v1'),caches.delete('call-notes-v2'),caches.delete('call-notes-v3'),caches.delete('call-notes-v4'),caches.delete('call-notes-v5'),caches.delete('call-notes-v6'),caches.delete('call-notes-v7'),caches.delete('call-notes-v8'),caches.delete('call-notes-v9'),caches.delete('call-notes-v10'),caches.delete('call-notes-v11'),caches.delete('call-notes-v12'),caches.delete('call-notes-v13'),caches.delete('call-notes-v14'),caches.delete('call-notes-v15'),caches.delete('call-notes-v16'),caches.delete('call-notes-v17'),caches.delete('call-notes-v18'),caches.delete('call-notes-v19')]))
async function receive(req){
 let data
 try{
  const form=await req.formData()
  const files=[...form.values()].filter(x=>x instanceof File && x.size)
  const texts=files.length?await readFiles(files):[String(form.get('text')||'')]
  if(!texts[0].trim())throw Error('공유 창에서 앱이 열렸지만 파일 내용이 전달되지 않았습니다. Chrome 업데이트를 확인하거나 전사문을 복사한 뒤 클립보드에서 바로 변환을 누르세요.')
  data={texts}
 }catch(err){data={error:err.message}}
 const page=await (await (await caches.open(version)).match('./')).text()
 const safe=JSON.stringify(data).replaceAll('&','&amp;').replaceAll('<','&lt;')
 return new Response(page.replace('<!--incoming-->',()=>safe),{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'"}})
}
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(u.origin!==location.origin)return
 if(e.request.method==='POST'&&u.pathname===new URL('receive',self.registration.scope).pathname){
  e.respondWith(receive(e.request));return
 }
 if(e.request.method==='GET')e.respondWith(caches.open(version).then(async c=>await c.match(e.request)|| (e.request.mode==='navigate'?c.match('./'):fetch(e.request))))
}
