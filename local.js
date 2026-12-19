// Explicit, device-only demo; never intercept authenticated Telegram requests.
const localKey='lifeos-unified-demo-v1'
const localEnabled=()=>{try{return !tgInit&&localStorage.getItem(localKey+'-enabled')==='1'}catch{return false}}
function startLocal(){try{localStorage.setItem(localKey+'-enabled','1');boot()}catch{notify('В браузере отключено локальное хранение.')}}
const networkFetch=window.fetch.bind(window)
const localDB=()=>new Promise((resolve,reject)=>{
 const req=indexedDB.open(localKey,1);req.onupgradeneeded=()=>req.result.createObjectStore('pictures')
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
})
async function localPic(id,method,body){
 const db=await localDB()
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('pictures',method==='GET'?'readonly':'readwrite'),s=tx.objectStore('pictures')
  const r=method==='GET'?s.get(id):method==='DELETE'?s.delete(id):s.put(body,id)
  tx.oncomplete=()=>resolve(method==='GET'?(r.result?new Response(r.result):new Response(null,{status:404})):new Response(null,{status:204}))
  tx.onabort=()=>reject(tx.error)
 })}finally{db.close()}
}
window.fetch=async (input,init={})=>{
 if(!localEnabled()||typeof input!=='string'||!input.startsWith('/api/'))return networkFetch(input,init)
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}})
 try{
  if(input==='/api/session'){return json({id:'local-demo',etag:localStorage.getItem(localKey+'-etag')||'',state:JSON.parse(localStorage.getItem(localKey)||'null'),ai:false})}
  if(input==='/api/state'&&init.method==='PUT'){
   if((init.headers['X-Version']||'')!==(localStorage.getItem(localKey+'-etag')||''))return json({error:'conflict'},409)
   const etag=crypto.randomUUID();localStorage.setItem(localKey,init.body);localStorage.setItem(localKey+'-etag',etag);return json({etag})
  }
  if(input.startsWith('/api/picture/'))return await localPic(decodeURIComponent(input.slice(13)),init.method||'GET',init.body)
  return json({error:'unavailable'},503)
 }catch{return json({error:'local_storage'},500)}
}
