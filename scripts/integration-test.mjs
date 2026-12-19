import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'
const html=readFileSync('index.html','utf8')
const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]).filter(p=>!p.startsWith('https:'))
const nodes=new Map()
function $(key){if(!nodes.has(key))nodes.set(key,{innerHTML:'',value:'',checked:false,hidden:false,style:{},dataset:{},open:false,addEventListener(){},showModal(){this.open=true},close(){this.open=false},querySelector:$,querySelectorAll:()=>[],insertAdjacentHTML(){},setAttribute(){}});return nodes.get(key)}
const ctx=createContext({
 console,crypto,Response,URL,Blob,TextDecoder,TextEncoder,AbortSignal,structuredClone,Date,
 document:{querySelector:$,querySelectorAll:()=>[],addEventListener(){}},
 window:null,localStorage:{getItem:()=>null,setItem(){}},
 scrollTo(){},setTimeout(){},clearTimeout(){},queueMicrotask(){},addEventListener(){},
 fetch:async()=>new Response(JSON.stringify({id:'test',firstName:'Test',etag:'',state:null,ai:false})),
 Telegram:{WebApp:{initData:'test',ready(){},expand(){}}}
})
ctx.window=ctx
for(const script of scripts)runInContext(readFileSync(script,'utf8'),ctx,{filename:script})
await new Promise(r=>setImmediate(r))
assert.match($('main').innerHTML,/Знакомство · 1 из 3/)
runInContext("useState({person:{name:'Test',city:0,style:1},days:{},habits:[],closet:{profile:Array(6).fill(''),items:[],saved:{},shops:[]}});tab=4;view=0;stylist()",ctx)
assert.match($('#sty').innerHTML,/История образов и носок/)
runInContext("view=1;stylist()",ctx)
assert.match($('#sty').innerHTML,/Добавить вещь/)
runInContext("view=2;stylist()",ctx)
assert.match($('#sty').innerHTML,/ДНК стиля/)
runInContext("view=3;stylist()",ctx)
assert.match($('#sty').innerHTML,/План покупок/)
assert.match($('#sty').innerHTML,/Точный цвет/)
runInContext("dnaHome()",ctx)
assert.match($('main').innerHTML,/Цветотип/)
runInContext("dnaManualColor()",ctx)
assert.match($('main').innerHTML,/Палитра по твоему выбору/)
const color=runInContext("db.dna={color:{palette:[{name:'Белый',hex:'#ffffff'}],avoid:[]}};colorBonus({cat:0,hex:'#ffffff'})",ctx)
assert.equal(color,5)
assert.equal(runInContext("eligible({status:0,seasons:[3]},1,false)",ctx),true)
assert.equal(runInContext("eligible({status:0,seasons:[3]},3,false)",ctx),false)
console.log('Integrated HTML script order, onboarding, wardrobe, shopping, Style DNA, palette score and seasonal rules passed (simulated DOM)')
