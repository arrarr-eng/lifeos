/* Life OS on Claude — bridge between the original v7 code and the Claude artifact runtime.
   Replaces the ChatGPT server (/api/session, /api/state, /api/picture) with the Claude account database and uploads,
   the Open-Meteo forecast with a Claude web lookup, and browser speech recognition with Claude dictation. */
(()=>{
const realFetch=window.fetch.bind(window);
const LS='lifeos7-local';
const json=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'Content-Type':'application/json'}});
const wait=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
const use=n=>window.claude?.use?wait(window.claude.use(n).catch(()=>null),15000):Promise.resolve(null);
const caps=(async()=>{
 const [db,user,assets,sample,dict,dl]=await Promise.all(['db','user','assets','sample','dictation','downloads'].map(use));
 let uid=null;try{uid=user?await user.id():null}catch(e){}
 return {db:uid?db:null,uid,assets,sample,dict,dl};
})();
window.__lifeCaps=caps;
const P=uid=>'data/users/'+uid+'/';
let ver=0,picMap=null;

async function loadState(){
 const c=await caps;
 if(c.db){
  const s=await c.db.doc(P(c.uid)+'state').get();
  if(s.exists){const d=s.data();ver=d.v||1;return JSON.parse(d.j)}
  return null;
 }
 try{const j=localStorage.getItem(LS);return j?JSON.parse(j):null}catch(e){return null}
}
async function saveState(body){
 const c=await caps;ver++;
 if(c.db){await c.db.doc(P(c.uid)+'state').set({j:body,v:ver,at:Date.now()});return}
 localStorage.setItem(LS,body);
}
async function pics(){
 const c=await caps;if(picMap)return picMap;
 if(c.db){const s=await c.db.doc(P(c.uid)+'pics').get();picMap=s.exists?{...(s.data().map||{})}:{}}
 else{try{picMap=JSON.parse(localStorage.getItem(LS+'-pics')||'{}')}catch(e){picMap={}}}
 return picMap;
}
async function savePics(){const c=await caps;if(c.db)await c.db.doc(P(c.uid)+'pics').set({map:picMap});else localStorage.setItem(LS+'-pics',JSON.stringify(picMap))}
function dataBlob(u){const [h,b]=u.split(',');const bin=atob(b);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:(h.match(/data:([^;]+)/)||[])[1]||'application/octet-stream'})}
const blobToData=b=>new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=rej;f.readAsDataURL(b)});

async function picture(id,method,body){
 const c=await caps,m=await pics();
 if(method==='GET'){
  const v=m[id];if(!v)return new Response(null,{status:404});
  if(v.startsWith('data:'))return new Response(dataBlob(v));
  return realFetch('/_blob/'+v);
 }
 if(method==='DELETE'){delete m[id];await savePics();return new Response(null,{status:204})}
 if(method==='PUT'){
  const blob=body instanceof Blob?body:new Blob([body],{type:'image/jpeg'});
  if(c.assets){const a=await c.assets.upload(new File([blob],id+'.jpg',{type:'image/jpeg'}));m[id]=a.id}
  else{if(blob.size>700000)return new Response(null,{status:413});m[id]=await blobToData(blob)}
  await savePics();return new Response(null,{status:204});
 }
 return new Response(null,{status:405});
}

/* forecast through Claude, cached once per city per day */
const wxMem={};
function cityByLL(lat,lon){try{const c=cities.find(c=>c[1]!=null&&Math.abs(c[1]-lat)<.02&&Math.abs(c[2]-lon)<.02);return c?c[0]:null}catch(e){return null}}
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
async function forecast(url){
 const u=new URL(url),lat=+u.searchParams.get('latitude'),lon=+u.searchParams.get('longitude');
 const city=u.searchParams.get('city')||cityByLL(lat,lon)||(lat.toFixed(2)+', '+lon.toFixed(2));const t=ymd(new Date()),k='wx|'+city+'|'+t;
 if(!wxMem[k])wxMem[k]=(async()=>{
  const c=await caps;
  try{const j=localStorage.getItem('lifeos7-'+k);if(j)return JSON.parse(j)}catch(e){}
  if(c.db){try{const s=await c.db.doc(P(c.uid)+'wx').get();if(s.exists&&s.data().k===k)return JSON.parse(s.data().d)}catch(e){}}
  if(!c.sample)throw Error('no sample');
  const lim=await c.sample.limits?.().catch(()=>null);
  const r=await c.sample.json(`Найди актуальный прогноз погоды для города ${city} на 10 дней, начиная с сегодняшнего дня ${t}. Для каждого дня нужна минимальная и максимальная ОЩУЩАЕМАЯ температура (°C, целые) и максимальная вероятность осадков в процентах. Ответь только JSON {"days":[{"date":"YYYY-MM-DD","min":число,"max":число,"precip":число}]}.`,{webSearch:!!lim?.webSearch,modelTier:'default'});
  const by={};(r?.days||[]).forEach(d=>{if(d&&/^\d{4}-\d\d-\d\d$/.test(d.date))by[d.date]=d});
  const time=[],mn=[],mx=[],pr=[];
  for(let i=0;i<14;i++){const d=new Date();d.setDate(d.getDate()+i);const k2=ymd(d),v=by[k2];time.push(k2);
   mn.push(v&&isFinite(v.min)?+v.min:null);mx.push(v&&isFinite(v.max)?+v.max:null);pr.push(v&&isFinite(v.precip)?+v.precip:null)}
  if(mn.every(x=>x==null))throw Error('empty');
  const daily={time,apparent_temperature_min:mn,apparent_temperature_max:mx,precipitation_probability_max:pr};
  try{localStorage.setItem('lifeos7-'+k,JSON.stringify(daily))}catch(e){}
  if(c.db)c.db.doc(P(c.uid)+'wx').set({k,d:JSON.stringify(daily)}).catch(()=>{});
  return daily;
 })().catch(e=>{delete wxMem[k];throw e});
 try{return json({daily:await wxMem[k]})}catch(e){return new Response(null,{status:503})}
}

window.fetch=async(input,init={})=>{
 const url=typeof input==='string'?input:input.url,method=(init.method||'GET').toUpperCase();
 try{
  if(url.startsWith('data:'))return new Response(dataBlob(url));
  if(url.startsWith('/api/session')){const c=await caps;const state=await loadState();return json({id:c.uid||'local',owner:false,etag:String(ver),state})}
  if(url.startsWith('/api/state')&&method==='PUT'){await saveState(init.body);return json({etag:String(ver)})}
  if(url.startsWith('/api/picture/'))return await picture(decodeURIComponent(url.slice(13)),method,init.body);
  if(url.includes('api.open-meteo.com'))return await forecast(url);
 }catch(e){console.warn('Life OS bridge',e);return new Response(null,{status:500})}
 return realFetch(input,init);
};

/* dictation in place of SpeechRecognition */
try{delete window.webkitSpeechRecognition}catch(e){}
window.webkitSpeechRecognition=undefined;window.SpeechRecognition=undefined;
let curRec=null,wired=false;
caps.then(c=>{
 if(!c.dict)return;
 const d=c.dict;
 class Rec{
  start(){curRec=this;
   if(!wired){wired=true;
    d.onFinal(({text})=>{if(curRec&&text)curRec.onresult?.({results:[[{transcript:text}]]})});
    d.onState(({state})=>{if(state==='idle'&&curRec){const r=curRec;curRec=null;r.onend?.()}});}
   d.start().catch(e=>{const r=curRec;curRec=null;r?.onerror?.(e);r?.onend?.()});
  }
  stop(){d.stop().catch(()=>{})}
  abort(){this.stop()}
 }
 window.SpeechRecognition=Rec;
});

/* file downloads (backup JSON) through the downloads capability */
const click=HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click=function(){
 if(this.download&&this.href.startsWith('blob:')){const name=this.download,href=this.href;
  caps.then(async c=>{if(!c.dl){window.notify?.('Скачивание недоступно в этом окне');return}
   try{const t=await (await realFetch(href)).text();await c.dl.save({filename:name,data:t})}catch(e){}});return}
 return click.call(this);
};
})();
