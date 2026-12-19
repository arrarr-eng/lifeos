import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import worker from '../worker/index.js'
// Ephemeral synthetic credential generated per run. Never a real bot token.
const token='123456:'+crypto.randomUUID().replaceAll('-','')
const files=new Map()
const env={TELEGRAM_BOT_TOKEN:token,TELEGRAM_ALLOWED_IDS:'101,202',BUCKET:{
 async get(k){return files.get(k)},
 async delete(k){files.delete(k)},
 async put(k,body,opt={}){
  const old=files.get(k),cond=opt.onlyIf
  if(cond?.etagDoesNotMatch==='*'&&old||cond?.etagMatches&&old?.etag!==cond.etagMatches)return null
  const obj={body,etag:crypto.randomUUID(),json:async()=>JSON.parse(body)};files.set(k,obj);return obj
 }
}}
const ts=Math.floor(Date.now()/1000)
function signed(userId,time=ts,extra={}){
 const fields={auth_date:String(time),query_id:'test-query',user:JSON.stringify({id:userId,first_name:'Test',is_bot:false}),...extra}
 const string=Object.entries(fields).sort(([a],[b])=>a<b?-1:1).map(([k,v])=>k+'='+v).join('\n')
 const key=createHmac('sha256','WebAppData').update(token).digest()
 const hash=createHmac('sha256',key).update(string).digest('hex')
 return new URLSearchParams({...fields,hash}).toString()
}
const call=(init='',path='/api/session',id='',body,tag='',options={})=>worker.fetch(new Request('https://test.site'+path,{method:options.method||(body!==undefined?'PUT':'GET'),headers:{'X-Telegram-Init-Data':init,'X-Life-Account':id,'X-Version':tag,Origin:'https://test.site',...options.headers},body}),options.env||env)
const alice=signed(101),bob=signed(202),outsider=signed(303)
assert.equal((await call('','/')).status,200)
assert.match(await(await call('','/')).text(),/telegram-web-app\.js/)
assert.equal((await call('','/api/session')).status,401)
assert.equal((await call('','/api/session','',undefined,'',{headers:{'oai-authenticated-user-id':'101'}})).status,401)
assert.equal((await call(alice+'x')).status,401)
assert.equal((await call(alice+'&user=%7B%7D')).status,401)
assert.equal((await call(signed(101,ts-43201))).status,401)
assert.equal((await call(signed(101,ts+61))).status,401)
assert.equal((await call(signed(101,ts,{user:'bad'}))).status,401)
assert.equal((await call(signed(101,ts,{user:JSON.stringify({id:101,is_bot:true})}))).status,401)
assert.equal((await call(alice,'/api/session','',undefined,'',{env:{...env,TELEGRAM_BOT_TOKEN:''}})).status,503)
assert.equal((await call(alice,'/api/session','',undefined,'',{env:{...env,TELEGRAM_ALLOWED_IDS:''}})).status,403)
const denied=await call(outsider);assert.equal(denied.status,403);assert.equal((await denied.json()).telegramId,'303')
assert.equal((await call(outsider,'/api/session','',undefined,'',{env:{...env,ALLOW_PUBLIC_SIGNUP:'true'}})).status,200)
assert.equal((await call(signed(101,ts,{signature:'test-extra-signature'}))).status,200)
assert.equal((await call(alice,'/api/session','',undefined,'',{headers:{Origin:'https://evil.example'}})).status,403)
let a=await(await call(alice)).json(),b=await(await call(bob)).json()
assert.notEqual(a.id,b.id);assert.equal(a.firstName,'Test')
let data=JSON.stringify({person:{name:'Alice'},days:{},closet:{items:[]}})
let r=await call(alice,'/api/state',a.id,data);assert.equal(r.status,200)
assert.equal((await call(bob,'/api/state',a.id,data)).status,403)
assert.equal((await call(alice,'/api/state',a.id,data)).status,409)
assert.equal((await call(alice,'/api/state',a.id,data,(await r.json()).etag)).status,200)
assert.equal((await(await call(bob)).json()).state,null)
assert.equal((await(await call(alice)).json()).state.person.name,'Alice')
assert.equal((await call(alice,'/api/state',a.id,'x'.repeat(3000001))).status,413)
let pic='/api/picture/portrait'
assert.equal((await call(alice,pic,a.id,new Uint8Array([255,216,1,2]))).status,204)
assert.equal((await call(bob,pic,b.id)).status,404)
assert.equal((await call(bob,pic,a.id)).status,403)
assert.equal((await call(alice,pic,a.id)).status,200)
assert.equal((await call(alice,pic,a.id,new Uint8Array(1500001))).status,413)
assert.equal((await call(bob,pic,a.id,undefined,'',{method:'DELETE'})).status,403)
assert.equal((await call(alice,pic,a.id,undefined,'',{method:'DELETE'})).status,204)
assert.equal((await call(alice,pic,a.id)).status,404)
assert.ok([...files.keys()].every(k=>k.startsWith('telegram-v1/')))
const requestAnalysis=(init,id,body,customEnv=env)=>call(init,'/api/style-analysis',id,JSON.stringify(body),'',{method:'POST',env:customEnv})
assert.equal((await requestAnalysis('',a.id,{})).status,401)
assert.equal((await requestAnalysis(alice,b.id,{})).status,403)
assert.equal((await requestAnalysis(alice,a.id,{})).status,503)
const aiEnv={...env,OPENAI_API_KEY:'synthetic-test-key',OPENAI_MODEL:'test-model',OPENAI_WEB_SEARCH_MODEL:'test-search-model'}
assert.equal((await requestAnalysis(alice,a.id,{prompt:'unrelated'},aiEnv)).status,400)
const originalFetch=globalThis.fetch
try{
 globalThis.fetch=async (url,init)=>{
  const body=JSON.parse(init.body)
  assert.equal(body.store,false)
  assert.equal(init.headers.Authorization,'Bearer synthetic-test-key')
  if(url.endsWith('/responses'))return new Response(JSON.stringify({output:[{type:'message',content:[{type:'output_text',text:'{"found":true,"name":"Жакет"}',annotations:[{type:'url_citation',url:'https://example.com/product'}]}]}]}))
  assert.equal(body.response_format.type,'json_object')
  return new Response(JSON.stringify({choices:[{message:{content:'{"name":"Жакет"}'}}]}))
 }
 let analysis=await requestAnalysis(alice,a.id,{prompt:'На фото вещь для гардероба'},aiEnv)
 assert.equal(analysis.status,200);assert.equal((await analysis.json()).name,'Жакет')
 let web=await requestAnalysis(alice,a.id,{prompt:'Найди в интернете страницу товара по ссылке https://example.com/product',webSearch:true},aiEnv)
 assert.equal(web.status,200);assert.deepEqual((await web.json()).sources,['https://example.com/product'])
 for(let i=0;i<13;i++)assert.equal((await requestAnalysis(alice,a.id,{prompt:'На фото вещь для гардероба'},aiEnv)).status,200)
 assert.equal((await requestAnalysis(alice,a.id,{prompt:'На фото вещь для гардероба'},aiEnv)).status,429)
}finally{globalThis.fetch=originalFetch}
console.log('Optional AI and web search mock, authorization and daily quota passed')
console.log('Telegram signed initData, stale/tampered/duplicate data, closed beta, account isolation, photo access, version conflicts and body limits passed')
const {readFileSync}=await import('node:fs')
const {runInNewContext}=await import('node:vm')
const {shape,assess,profiles,lineBonus,stylesGuide}=runInNewContext(readFileSync('dna.js','utf8')+';({shape,assess,profiles,lineBonus,stylesGuide})')
assert.equal(shape([162,86,66,96],76),'Песочные часы с акцентом на бёдрах')
assert.equal(shape([162,86,66,96],''),'')
assert.equal(shape([170,90,65,90],80),'Песочные часы')
assert.equal(shape([170,90,81,92],86),'Прямоугольник')
const routes={N:[2,1,1,2,2,1],W:[0,0,0,3,1,0],B:[1,2,2,1,4,4],P:[1,3,3,0,3,2],F:[1,1,0,3,0,3]}
for(let [k,[name]] of Object.entries(stylesGuide)){
let v=k[0]==='V'?0:1
let answers=[v,v,v,...routes[k[1]]]
let result=assess(answers,[160])
assert.equal(result.style,name)
assert.equal(assess([...answers,0,0,1],[160]).style,name)
assert.equal(assess([...answers,1,1,0],[160]).style,name)
assert.equal(assess(answers,[171]).selected,'V'+k[1])
assert.ok(lineBonus({cut:profiles[k][3][0]},result)>0)
assert.equal(lineBonus({cut:0},result),0)
}
let close=[0,1,2,...routes.P]
assert.equal(assess(close).candidates.length,2)
assert.equal(assess(close,[],'CP').style,'Гамин-романтик')
assert.equal(assess(close,[],'VN').selected,'')
assert.equal(assess([]).style,'')
assert.equal(assess([2,2,2,3,4,4,3,5,5,3,3,3]).style,'')
assert.equal(assess([1,1,1,0,1,0,0,2,2]).style,'')
console.log('10 profiles, accessory independence, height, ambiguity, missing responses and wardrobe scoring passed')
{
 const {outline,fromPhoto,validWidths}=runInNewContext(readFileSync('dna.js','utf8')+'\n'+readFileSync('photo.js','utf8')+';({outline,fromPhoto,validWidths})')
 const pixels=new Uint8ClampedArray(300*600*4).fill(255)
 if(outline(pixels,300,600)!==null)throw Error('Blank photo')
 for(let y=30;y<570;y++){
  const half=y<100?22:y<175?65:y<275?42:y<355?63:45
  pixels.fill(0,(y*300+150-half)*4,(y*300+150+half)*4)
 }
 const marks=outline(pixels,300,600)
 if(!marks||!validWidths(marks)||fromPhoto(marks).candidates.sort().join()!=='CB,CF')throw Error('Photo test')
 if(validWidths([[10,10],[0,30],[0,40]]))throw Error('Invalid width')
 console.log('Photo outline, empty background and style suggestions passed')
}
{
 const {fromPhoto,displayAssessment,readLengths}=runInNewContext(readFileSync('dna.js','utf8')+'\n'+readFileSync('photo.js','utf8')+';({fromPhoto,displayAssessment,readLengths})',{esc:String})
 const rows=[[10,110,30],[25,95,85],[8,112,110]],p=[162,86,66,96]
 const short=fromPhoto(rows,p,[],1.03),long=fromPhoto(rows,p,[],1.34)
 assert.equal(short.style,'Гамин-романтик')
 assert.match(displayAssessment(short),/высокой посадкой/)
 assert.match(displayAssessment(long),/среднюю посадку/)
 assert.notEqual(short.style,long.style)
 assert.equal(fromPhoto(rows,p,[70,68],1.34).style,short.style)
 assert.equal(fromPhoto(rows,[162,86,81,96],[70,68]).style,'Гамин-драматик')
 assert.ok(!JSON.stringify(short).includes('data:image'))
 for(const k of Object.keys(stylesGuide)){
 const r=assess([k[0]==='V'?0:1,k[0]==='V'?0:1,k[0]==='V'?0:1,...routes[k[1]]],p,'',[70,68])
 assert.match(displayAssessment(r),/Готовый образ/)
 assert.ok(displayAssessment(r).includes(stylesGuide[k][0]))
 }
 console.log('10 clothing guides, measurements, leg/body ratio and photo overrides passed')
}
{
 const fields={'#moreFit':{},'#lenError':{}}
 for(const [i,n] of [162,86,66,96,70,68].entries())fields['#len'+i]={value:String(n),validity:{valid:true}}
 const draft={params:['','','','','',''],lengths:[]}
 const f=runInNewContext(readFileSync('dna.js','utf8')+';readLengths',{draft,$:key=>fields[key],document:{querySelectorAll:()=>Object.values(fields).filter(f=>f.validity)}})
 assert.equal(f(),true)
 assert.equal(draft.lengths.join(),'70,68')
 assert.equal(draft.params.slice(0,4).join(),'162,86,66,96')
 fields['#len5'].value='100'
 assert.equal(f(),false)
 fields['#len5'].value=''
 assert.equal(f(),false)
 fields['#len4'].value=''
 assert.equal(f(),true)
 console.log('Optional leg and torso form values and validation passed')
}

{
 const {planContexts,eligible,contextWarnings,wearStats,checkDue,auditCloset,mixScore}=runInNewContext(readFileSync('wardrobe-rules.js','utf8')+';({planContexts,eligible,contextWarnings,wearStats,checkDue,auditCloset,mixScore})')
 const plans=planContexts([{title:'Работа в офисе'},{title:'Ужин в ресторане'},{title:'Йога'}])
 assert.equal(plans.join(),'1,3,4')
 const items=[{id:'top',name:'Топ',cat:0,contexts:[1,3],temp:0,status:0,tone:0},{id:'bottom',name:'Брюки',cat:1,ctx:0,temp:0,status:0},{id:'coat',name:'Пальто',cat:2,ctx:0,temp:1,status:0},{id:'shoes',name:'Замшевые ботинки',cat:3,ctx:0,temp:1,status:0},{id:'old',name:'Сапоги',cat:3,ctx:0,status:2}]
 assert.equal(eligible(items[3],1,true),false)
 assert.equal(eligible({...items[3],rain:2},1,true),true)
 assert.equal(eligible(items[4],1,false),false)
 assert.equal(eligible(items[2],3,false),false)
 assert.equal(contextWarnings(items.slice(0,2),plans).join(),'4')
 assert.equal(auditCloset(items,1,true,[1,3]).gaps.join(),'3')
 assert.equal(auditCloset(items,1,true,plans).gaps.join(),'0,3')
 assert.equal(wearStats(items[0],{'2026-12-01':{ids:['top']},'2026-12-17':{ids:['top']}}).count,2)
 assert.equal(wearStats(items[0],{'2026-12-17':{ids:['top']}}).last,'2026-12-17')
 assert.equal(checkDue({status:0,reviewOn:'2026-12-19'},'2026-12-19'),'review')
 assert.equal(checkDue({status:2,reviewOn:'2027-01-01'},'2026-12-19'),'replace')
 assert.ok(mixScore({tone:1},[{tone:1}])>mixScore({tone:2},[{tone:1}]))
 console.log('Wardrobe weather, multi-context plans, review dates, outfit gaps and actual wear history passed')
}
