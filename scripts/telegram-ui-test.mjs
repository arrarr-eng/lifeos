import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'
const script=name=>readFileSync(name+'.js','utf8')
function setup(mode){
 const nodes=new Map(),apiCalls=[],sdkCalls=[]
 const $=s=>{
  if(!nodes.has(s))nodes.set(s,{innerHTML:'',value:'',addEventListener(){},showModal(){},close(){},insertAdjacentHTML(){},style:{},querySelector:$,querySelectorAll:()=>[]})
  return nodes.get(s)
 }
 const document={addEventListener(){},querySelectorAll:()=>[]}
 const ctx=createContext({
  window:{addEventListener(){},Telegram:{WebApp:{initData:mode==='outside'?'':'signed-test-init',ready(){sdkCalls.push('ready')},expand(){sdkCalls.push('expand')}}}},
  document,$,main:$('main'),modal:$('dialog'),db:{days:{},habits:[]},closet:{profile:Array(6).fill(''),items:[]},
  scrollTo(){},esc:s=>String(s),options:()=>'',styles:[],notify(){},location:{reload(){}},structuredClone,
  Response,localEnabled:()=>false,aiAvailable:false,webSearchAvailable:false,fetch:async(url,o)=>{apiCalls.push([url,o]);return new Response(JSON.stringify(mode==='denied'?{error:'beta_access',telegramId:'101'}:url==='/api/state'?{etag:'new-etag'}:{id:'test',firstName:'Test',etag:'',state:null}),{status:mode==='denied'?403:200})}
 })
 // account.js owns its actual styles; stub options and markup dependencies only.
 delete ctx.styles
 for(const f of ['telegram','account'])runInContext(script(f),ctx)
 return {ctx,$,apiCalls,sdkCalls}
}
let out=setup('outside')
assert.match(out.$('main').innerHTML,/Открой Mini App в Telegram/)
assert.equal(out.apiCalls.length,0)
let passed=setup('ok')
await new Promise(r=>setTimeout(r,0))
assert.deepEqual(passed.sdkCalls,['expand','ready'])
assert.equal(passed.apiCalls[0][1].headers['X-Telegram-Init-Data'],'signed-test-init')
assert.match(passed.$('main').innerHTML,/Как тебя зовут/)
assert.match(passed.$('main').innerHTML,/value="Test"/)
await runInContext('upload("{}")',passed.ctx)
assert.equal(passed.apiCalls[1][1].headers['X-Telegram-Init-Data'],'signed-test-init')
assert.equal(passed.apiCalls[1][1].headers['X-Life-Account'],'test')
let denied=setup('denied')
await new Promise(r=>setTimeout(r,0))
assert.match(denied.$('main').innerHTML,/Закрытое тестирование/)
assert.match(denied.$('main').innerHTML,/101/)
console.log('Telegram frontend SDK initialization, entry screen, beta access and authenticated requests passed (simulated DOM and SDK)')
