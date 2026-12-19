// Цвет в стилисте: точный цвет вещи сравнивается с палитрой цветотипа из ДНК стиля.
// Вещи у лица (верх, верхняя одежда, платья, аксессуары) весят больше, низ, обувь и сумки — меньше.
const DEMO_HEX=['#ece3d1','#4e2a1c','#a9c3ea','#9b1b2a','#4a4a4e','#1f2a44','#c49a6c','#141414','#c49a6c','#4e2e1e','#141414','#f0ebe0','#141414','#6a3f26','#5a3324','#6e1d26']
const FACE=[0,2,5,6]
function itemHex(x){return x?.hex||(x?.pic!=null&&/^d\d+$/.test(x.id||'')?DEMO_HEX[x.pic]:'')}
function hexLab(h){
 let [r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v>.04045?((v+.055)/1.055)**2.4:v/12.92)
 let x=(r*.4124+g*.3576+b*.1805)/.95047,y=r*.2126+g*.7152+b*.0722,z=(r*.0193+g*.1192+b*.9505)/1.08883
 const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;[x,y,z]=[x,y,z].map(f)
 return [116*y-16,500*(x-y),200*(y-z)]}
const dE=(a,b)=>{const p=hexLab(a),q=hexLab(b);return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])}
const near=(hex,list)=>list.reduce((m,c)=>{const d=dE(hex,c.hex);return d<m.d?{d,c}:m},{d:1e9,c:null})
function colorFit(hex){
 const C=db.dna?.color;if(!C||!/^#[0-9a-f]{6}$/i.test(hex||''))return null
 const p=near(hex,C.palette||[]),a=near(hex,C.avoid||[])
 if(p.d<=22)return {fit:'good',name:p.c.name,hex:p.c.hex}
 if(a.d<=20&&a.d<p.d)return {fit:'bad',name:a.c.name,hex:a.c.hex,alt:p.c}
 if(p.d<=34)return {fit:'ok',name:p.c.name,hex:p.c.hex}
 return {fit:'far',alt:p.c}
}
function colorBonus(x){
 const f=colorFit(itemHex(x));if(!f)return 0
 const face=FACE.includes(x.cat)
 return face?{good:5,ok:1,bad:-7,far:-1}[f.fit]:{good:2,ok:0,bad:-1,far:0}[f.fit]
}
function colorTag(x){
 const f=colorFit(itemHex(x));if(!f||f.fit==='ok'||f.fit==='far')return ''
 return f.fit==='good'?' <em class="cfit good">● в палитре</em>':FACE.includes(x.cat)?' <em class="cfit bad">● не у лица</em>':''
}
function lookColorNote(a){
 if(!db.dna?.color)return ''
 const bad=a.filter(x=>FACE.includes(x.cat)&&colorFit(itemHex(x))?.fit==='bad'),good=a.filter(x=>colorFit(itemHex(x))?.fit==='good').length
 if(bad.length)return `<p class="cnote bad">У лица: ${bad.map(x=>esc(x.name)).join(', ')} — не твой цвет. Добавь шарф или серьги из палитры.</p>`
 return good?`<p class="cnote good">${good} ${good===1?'вещь':good<5?'вещи':'вещей'} в твоей палитре · ${esc(db.dna.color.season)}</p>`:''
}
function fitText(f){
 if(!f)return 'Пройди цветотип в «ДНК стиля», и Life OS будет проверять цвета.'
 return {good:`✓ В твоей палитре — близко к «${f.name}».`,ok:`Допустимо: рядом с «${f.name}» из палитры.`,bad:`⚠ Близко к «${f.name}» — этот цвет лучше не носить у лица. Для низа, обуви и сумки подойдёт.${f.alt?' У лица лучше «'+f.alt.name+'».':''}`,far:`Нейтрально: в палитре такого цвета нет.${f.alt?' Ближайший твой — «'+f.alt.name+'».':''}`}[f.fit]
}
// средний цвет вещи по фото: центр кадра, без светлого фона
async function photoHex(file){
 const bmp=await createImageBitmap(file),c=document.createElement('canvas');c.width=c.height=48
 const g=c.getContext('2d');g.drawImage(bmp,0,0,48,48);const d=g.getImageData(12,10,24,30).data
 let r=0,gg=0,b=0,n=0
 for(let i=0;i<d.length;i+=4){const [R,G,B]=[d[i],d[i+1],d[i+2]];if(R>235&&G>235&&B>235)continue;r+=R;gg+=G;b+=B;n++}
 if(!n)return '#f2f0ec'
 return '#'+[r,gg,b].map(v=>Math.round(v/n).toString(16).padStart(2,'0')).join('')
}
function hexField(x){
 const h=itemHex(x),P=db.dna?.color?.palette||[]
 return `<div class="hexBox"><label class="hexOn"><input type="checkbox" id="hexOn" ${h?'checked':''}> Точный цвет</label><input type="color" id="hex" value="${h||'#c8b8a6'}" aria-label="Точный цвет">${P.length?`<span class="pal mini">${P.map(c=>`<button type="button" class="sw" style="background:${c.hex}" title="${esc(c.name)}" onclick="$('#hex').value='${c.hex}';$('#hexOn').checked=true;hexVerdict()"></button>`).join('')}</span>`:''}<small id="hexFit"></small></div>`
}
function hexVerdict(){const o=$('#hexFit');if(!o)return;o.textContent=$('#hexOn').checked?fitText(colorFit($('#hex').value)):''}
// дополняем форму вещи
const _editPiece=editPiece
editPiece=function(id){
 _editPiece(id)
 const w=$('#warn');if(!w)return
 w.insertAdjacentHTML('beforebegin',hexField(findItem(id)||{}))
 $('#hex').oninput=()=>{$('#hexOn').checked=true;hexVerdict()};$('#hexOn').onchange=hexVerdict;hexVerdict()
 $('#pic').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{$('#hex').value=await photoHex(f);$('#hexOn').checked=true;hexVerdict()}catch{}})
}
// проверка перед покупкой
const _compareBuy=compareBuy
compareBuy=function(){
 _compareBuy()
 const m=$('#matches'),h=$('#buyhex')?.value;if(!m||!h)return
 const p=document.createElement('p');p.className='cnote '+(colorFit(h)?.fit||'');p.textContent=fitText(colorFit(h));m.append(p)
}
function paletteShopHTML(){
 const C=db.dna?.color;if(!C)return '<small>Пройди цветотип в «ДНК стиля» — здесь появится твоя палитра для покупок.</small>'
 return `<div><small>Ищи эти цвета · ${esc(C.season)}</small><div class="pal">${C.palette.map(c=>`<span>${swatch(c)}<em>${esc(c.name)}</em></span>`).join('')}</div>${C.avoid?.length?`<small>Не у лица: ${C.avoid.map(c=>esc(c.name)).join(', ')}</small>`:''}</div>`
}
