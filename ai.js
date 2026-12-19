// Optional backend; no API key or private pictures in the browser bundle.
let aiAvailable=false,webSearchAvailable=false
const fileData=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)})
const sample={
 limits:async()=>({images:aiAvailable,webSearch:webSearchAvailable}),
 async json(prompt,options={}){
  if(!(options.webSearch?webSearchAvailable:aiAvailable)||!tgInit)throw Error('not_configured')
  const image=options.images?.[0]?await fileData(options.images[0]):null
  const r=await fetch('/api/style-analysis',{method:'POST',headers:{...headers(),'Content-Type':'application/json'},body:JSON.stringify({prompt,image,webSearch:!!options.webSearch})})
  if(!r.ok){const e=Error('analysis_failed');if(r.status===429)e.code='rate_limited';throw e}
  return await r.json()
 }
}
Object.defineProperty(window,'__lifeCaps',{get:()=>Promise.resolve({sample:aiAvailable||webSearchAvailable?sample:null})})
