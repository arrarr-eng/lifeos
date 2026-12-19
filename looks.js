paths.dress='M9 3a3 3 0 0 0 6 0l6 3-2 5-3-1 2 11H6L8 10l-3 1-2-5Z'
const cats=['Верх','Низ','Верхняя одежда','Обувь','Сумка','Платье','Аксессуар'],contexts=['Любой','Офис','Прогулка','Вечер','Тренировка','Поездка','Дом'],temps=['Любая погода','До +5°','+6…+16°','Выше +16°'],cond=['В порядке','Проверить','Заменить'],tones=['Базовый','Тёплый','Холодный','Яркий']
const samples=['Молочная водолазка','Топ с запахом','Голубая рубашка','Вишнёвый кардиган','Графитовые брюки','Прямые джинсы','Юбка миди','Чёрные брюки','Пальто с поясом','Короткая шуба','Чёрное пальто','Светлый пуховик','Ботильоны','Замшевые сапоги','Кожаная сумка','Бордовая сумка'].map((name,i)=>({name,id:'d'+i,pic:i,cat:i<12?Math.floor(i/4):i<14?3:4,ctx:[0,3,1,0,1,2,3,0,0,3,1,2,0,3,0,0][i],tone:[0,1,2,3,0,2,1,0,1,1,0,0,0,1,1,3][i],temp:[9,11].includes(i)?1:0,status:0}))
const oldMedia=()=>new Promise((resolve,reject)=>{let r=indexedDB.open('life-closet',1);r.onupgradeneeded=()=>r.result.createObjectStore('pictures');r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result)})
async function legacyPic(id,data){let m=await oldMedia();return new Promise((ok,fail)=>{let tx=m.transaction('pictures',data===undefined?'readonly':'readwrite'),s=tx.objectStore('pictures'),r=data===undefined?s.get(id):data===null?s.delete(id):s.put(data,id);tx.oncomplete=()=>ok(r.result);tx.onabort=()=>fail(tx.error)})}
function paint(){document.querySelectorAll('[data-picture]').forEach(async el=>{try{let src=await picture(el.dataset.picture);if(src)el.src=src}catch{el.hidden=true}})}
let closet=db.closet??={items:[],saved:{},shops:[],profile:Array(6).fill('')},demo=!closet.items.length,view=0,wearDate=today(),context=0,temp=0,lockId='',version=0,sets=[],filter=-1,forecast='',wet=false,autoWeather=true,weatherToken=0,weatherAttempt='',queryText='',statusFilter=0
const wardrobe=()=>demo?samples:closet.items,findItem=id=>[...samples,...closet.items].find(x=>x.id===id)
const options=(arr,val)=>arr.map((t,i)=>`<option value="${i}" ${i===val?'selected':''}>${esc(t)}</option>`).join('')
const field=(label,id,arr,val)=>`<label>${label}<select id="${id}">${options(arr,val)}</select></label>`
function photo(x){return x.pic!=null?`<span class="product r${Math.floor(x.pic/4)}" style="background-position:${x.pic%4*100/3}% ${[0,33.33,69.93,100][Math.floor(x.pic/4)]}%" role="img" aria-label="${esc(x.name)}"></span>`:x.img?`<img data-picture="${x.id}" alt="${esc(x.name)}">`:`<span class="noimg">${ic('dress')}${esc(x.name)}</span>`}
function switchView(i){view=i;stylist();scrollTo(0,0)}
function stylist(){
main.innerHTML=`<div class="row heading"><h1>Стилист</h1><button class="primary" onclick="editPiece()">＋ Вещь</button></div><div class="tabs">${['Образы','Гардероб','Мой стиль','Покупки'].map((x,i)=>`<button class="${i===view?'chosen':''}" onclick="switchView(${i})">${x}</button>`).join('')}</div><div id="sty"></div>`
;[outfits,collection,profilePage,shopping][view]();paint()}
function activePlans(){return context?[context]:planContexts(day(wearDate).tasks)}
function planLabel(){return activePlans().map(c=>contexts[c]).join(' + ')||'Любые'}
function autoContext(){return planContexts(day(wearDate).tasks)[0]||0}
function changeWearDate(k){if(!k)return;wearDate=k;context=temp=0;forecast='';wet=false;autoWeather=true;weatherAttempt='';weatherToken++;stylist()}
function manualWeather(t){temp=t;forecast='';wet=false;autoWeather=false;weatherToken++;stylist()}
function autoWeatherUpdate(){
 if(!autoWeather||!db.person.city||weatherAttempt===db.person.city+':'+wearDate)return
 weatherAttempt=db.person.city+':'+wearDate
 let w=conditions(wearDate)
 if(w&&Date.now()-requestTime<1800000){applyForecast(w);stylist();return}
 weather($('#forecastButton'),false)
}
function applyForecast(w){temp=w.low<=5?1:w.low<=16?2:3;wet=w.rain>=50;forecast=' · '+esc(cityName())+' · По ощущениям '+w.low+'…'+w.high+' °C'+(wet?' · Вероятны осадки':'')+' · <a target="_blank" rel="noopener" href="https://open-meteo.com/">Open-Meteo</a>'}

function makeSet(i,used){
let plans=activePlans(),all=wardrobe().filter(x=>x.cat<7&&eligible(x,temp,wet)),fixed=all.find(x=>x.id===lockId),out=[]
if(lockId&&!fixed)return []
function add(cat){
let xs=all.filter(x=>x.cat===cat)
function rank(x){let j=xs.indexOf(x),recent=wearStats(x,closet.worn).count,miss=plans.filter(c=>!coversContext(x,c)).length
return colorBonus(x)+lineBonus(x,db.assessment?.style===closet.profile[4]?db.assessment:null)+(fixed===x?1000:0)+plans.length*5-miss*36+mixScore(x,out)+(i===2&&x.tone===3?4:i===0&&!x.tone?5:0)-(used[x.id]||0)*6-Math.min(recent,7)-(x.status?5:0)+((j+version+i)%Math.max(1,xs.length))/xs.length*3}

let x=xs.slice().sort((a,b)=>rank(b)-rank(a))[0];if(x){out.push(x);used[x.id]=(used[x.id]||0)+1}}
if(fixed?.cat===5||(![0,1].includes(fixed?.cat)&&all.some(x=>x.cat===5)&&(i===1||![0,1].every(k=>all.some(x=>x.cat===k)))))add(5);else{add(0);add(1)}
if(temp!==3||fixed?.cat===2)add(2);add(3);add(4);add(6);return out}
function board(arr){return '<div class="board">'+arr.map(x=>`<button title="${esc(x.name)}" aria-label="${esc(x.name)}" onclick="pin('${x.id}')">${photo(x)}</button>`).join('')+'</div>'}
function pin(id){lockId=lockId===id?'':id;version++;stylist();notify(lockId?'Вещь закреплена во всех вариантах':'Вещь откреплена')}
function source(){return `<div class="row source"><span>${demo?'Демо · 16 вещей':'Мои вещи · '+closet.items.length}</span><button onclick="demo=!demo;lockId='';stylist()">${demo?'Мой гардероб':'Демо'}</button></div>`}
function outfits(){
let used={},seen=new Set(),tasks=day(wearDate).tasks,chosen=closet.saved[wearDate]
sets=[0,1,2].map(i=>makeSet(i,used)).filter(arr=>{let id=arr.map(x=>x.id).join();if(!id||seen.has(id))return false;seen.add(id);return true})
$('#sty').innerHTML=`<div class="card controls"><label>Дата<input type="date" value="${wearDate}" onchange="changeWearDate(this.value)"></label><label>Планы<select onchange="context=+this.value;stylist()">${options(['Авто · '+(planContexts(tasks).map(c=>contexts[c]).join(' + ')||'Любые'),...contexts.slice(1)],context)}</select></label><label>Погода<select onchange="manualWeather(+this.value)">${options(temps,temp)}</select></label><button class="soft" id="forecastButton" onclick="autoWeather=true;weather(this)">Прогноз</button><div class="sub">${tasks.length?esc(tasks.map(t=>t.title).join(' · ')):'В ежедневнике нет планов на эту дату'} ${forecast||(!temp?' · Укажи погоду вручную или загрузи прогноз.':'')}</div><label class="rainToggle"><input type="checkbox" ${wet?'checked':''} onchange="wet=this.checked;autoWeather=false;weatherToken++;forecast='';stylist()"> Дождь или мокрый снег</label></div>
${source()}
<div class="row tools"><button class="soft" onclick="choosePiece()">${lockId?'Закреплено · '+esc(findItem(lockId)?.name):'Собрать вокруг вещи'}</button><button class="soft" onclick="version++;stylist()">Пересобрать</button></div>
${chosen?`<button class="saved" onclick="historyBox()">${ic('check')} Образ на ${fmt(wearDate)} сохранён · Посмотреть</button>`:''}
<div class="looks">${sets.map((a,i)=>`<article class="card look"><h2>${['Спокойный','Модный','Смелый'][i]}</h2>${lookStatus(a)}${board(a)}${lookColorNote(a)}<button class="primary" onclick="details(${i})">Посмотреть образ</button></article>`).join('')}</div>
${!sets.length?`<div class="card stack"><h2>${lockId?'Вещь не подходит к фильтрам':'Нет подходящих вещей'}</h2><p>Проверь погоду и состояние вещей или добавь новые.</p><button class="primary" onclick="switchView(1)">Открыть гардероб</button></div>`:''}
<button class="soft history" onclick="historyBox()">История образов и носок</button>`
queueMicrotask(()=>{if(tab===4&&view===0&&$('#forecastButton'))autoWeatherUpdate()})
}
function lookStatus(a){let gaps=requiredGaps(a,temp),miss=contextWarnings(a,activePlans());return '<div class="lookStatus">'+(gaps.length?'Не хватает: '+gaps.map(c=>cats[c]).join(', ')+'.': 'Основные категории есть.')+(miss.length?' Не все вещи отмечены для: '+miss.map(c=>contexts[c]).join(', ')+'.':'')+'</div>'}
async function weather(b,manual=true){
 let k=wearDate,token=++weatherToken,city=db.person.city
 weatherAttempt=city+':'+k
 if(b)b.textContent='Проверяю…'
 try{let r=await fetch(await forecastURL(),{signal:AbortSignal.timeout(8000)}),d=(await r.json()).daily,i=d.time.indexOf(k)
 if(i<0||d.apparent_temperature_min[i]==null)throw Error()
 if(token!==weatherToken||k!==wearDate||city!==db.person.city)return
 if(tab!==4||view!==0){weatherAttempt='';return}
 weatherCache=d;requestTime=Date.now();applyForecast(conditions(k));stylist()
 }catch{if(token!==weatherToken)return;if(b?.isConnected)b.textContent='Прогноз';if(manual)notify('Прогноз недоступен. Выбери температуру вручную.')}
}
function choosePiece(){openBox('Закрепить вещь',`<select id="pinned"><option value="">Без закрепления</option>${wardrobe().filter(x=>x.cat<7&&eligible(x,temp,wet)).map(x=>`<option value="${x.id}" ${lockId===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select><button class="primary" onclick="lockId=$('#pinned').value;modal.close();stylist()">Собрать образы</button>`)}
function details(i){let a=sets[i],need=requiredGaps(a,temp).map(c=>cats[c])
openBox('Образ на '+fmt(wearDate),`<small>${demo?'Демонстрационный набор':'Мой гардероб'} · Нажми на вещь, чтобы заменить её.</small>${a.map((x,j)=>`<button class="pieceRow" onclick="swap(${i},${j})">${photo(x)}<span>${esc(x.name)}${x.status?' · проверить состояние':''}</span>↻</button>`).join('')}<p>${advice()}</p>${lookStatus(a)}${lookColorNote(a)}${need.length?'<small>Для полного образа не хватает следующих категорий — '+need.join(', ')+'.</small>':''}<button class="primary" onclick="saveLook(${i})">${closet.saved[wearDate]?'Заменить сохранённый образ':'Сохранить на '+fmt(wearDate)}</button>`);paint()}
function swap(i,j){let x=sets[i][j];openBox('Замена вещи',wardrobe().filter(y=>y.cat===x.cat&&eligible(y,temp,wet)).map(y=>`<button class="pieceRow" onclick="sets[${i}][${j}]=findItem('${y.id}');details(${i})">${photo(y)}${esc(y.name)}${y===x?' ✓':''}</button>`).join('')+`<button class="soft" onclick="details(${i})">Назад</button>`);paint()}
function saveLook(i){let a=sets[i];closet.saved[wearDate]={ids:a.map(x=>x.id),names:a.map(x=>x.name),demo};modal.close();save();notify('Образ сохранён на '+fmt(wearDate))}
function markWorn(k){
 let v=closet.saved[k];if(!v||v.demo||k>today())return
 closet.worn??={};closet.worn[k]={ids:[...v.ids],names:[...v.names]};modal.close();save();notify('Носка отмечена');historyBox()
}
function undoWear(k){delete closet.worn[k];modal.close();save();historyBox()}
function historyBox(){let records=closet.worn||{},keys=[...new Set([...Object.keys(closet.saved),...Object.keys(records)])].sort().reverse()
openBox('История образов и носок',keys.map(k=>{let v=closet.saved[k],w=records[k],p=v||w;return `<div class="wearRecord"><h3>${fmt(k)} ${k.slice(0,4)} ${v?.demo?'· Демо':''}</h3><div class="miniPics">${p.ids.map(findItem).filter(Boolean).map(photo).join('')}</div><p>${esc(p.names.join(', '))}</p>${w?`<small>Носила: ${esc(w.names.join(', '))}</small><button onclick="undoWear('${k}')">Отменить отметку носки</button>`:v&&!v.demo&&k<=today()?`<button class="primary" onclick="markWorn('${k}')">Я носила этот образ</button>`:'<small>Только план</small>'}${v?`<button onclick="delete closet.saved['${k}'];modal.close();save()">Снять с даты</button>`:''}</div>`}).join('')||'Пока нет сохранённых образов.');paint()}
function visibleItems(){return closet.items.filter(x=>(filter<0||x.cat===filter)&&(!statusFilter||checkDue(x,today())===(statusFilter===1?'review':'replace'))&&x.name.toLowerCase().includes(queryText.toLowerCase()))}
function catalogContent(){return visibleItems().map(x=>`<button onclick="editPiece('${x.id}')">${photo(x)}<span>${esc(x.name)}</span><small>${checkDue(x,today())==='review'?'Проверить':cond[x.status]} · Носила: ${wearStats(x,closet.worn).count}</small></button>`).join('')+'<button class="new" onclick="editPiece()">＋ Добавить вещь</button>'}
function filterCatalog(){$('.catalog').innerHTML=catalogContent();paint()}
function collection(){
$('#sty').innerHTML=`<div class="card"><div class="row"><h2>Мои вещи · ${closet.items.length}</h2><button class="primary" onclick="gridImport()">Из Fits</button></div><p class="space">Добавляй фото, ссылки на вещи или скриншоты сетки Fits. Фотографии хранятся в аккаунте и не входят в копию JSON.</p><select aria-label="Категория" onchange="filter=+this.value-1;stylist()">${options(['Все категории',...cats],filter+1)}</select><div class="fields wardrobeFilter"><label>Поиск<input value="${esc(queryText)}" placeholder="Например, жакет" oninput="queryText=this.value.trim();filterCatalog()"></label><label>Состояние<select onchange="statusFilter=+this.value;stylist()">${options(['Все вещи','Проверить','Заменить'],statusFilter)}</select></label></div><div class="catalog">${catalogContent()}</div>${closet.items.length?'<button class="primary" onclick="demo=false;lockId=\'\';switchView(0)">Составить образы</button>':''}</div>`}
const urlOk=s=>{try{return ['http:','https:'].includes(new URL(s).protocol)}catch{return false}}
async function fileImage(file){let img=new Image(),url=URL.createObjectURL(file);img.src=url;try{await img.decode();return img}finally{URL.revokeObjectURL(url)}}
function crop(img,x=0,y=0,w=img.width,h=img.height){let c=document.createElement('canvas'),s=Math.min(1,600/Math.max(w,h));c.width=w*s;c.height=h*s;let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,x,y,w,h,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.85)}
function editPiece(id){
let x=findItem(id)||{id:crypto.randomUUID()},name=esc(x.name||'')
openBox(id?'Моя вещь':'Новая вещь',`<form class="stack" id="pieceForm"><label>Название<input required maxlength="90" value="${name}" placeholder="Например, бежевый жакет" id="pieceName"></label>${x.img?'<div class="miniPics">'+photo(x)+'</div>':''}<label>Фото вещи или селфи<input type="file" id="pic" accept="image/*"></label><label>Ссылка на товар<input type="url" id="link" placeholder="https://" value="${esc(x.url||'')}"></label>${x.url?storeLink(x.url,'Открыть товар'):''}<div class="fields">${field('Категория','cat',cats,x.cat)}${field('Цвет','tone',tones,x.tone)}${field('Сезон','temp',temps,x.temp)}</div><fieldset class="wardrobeContexts"><legend>Куда подходит вещь</legend>${contexts.map((label,i)=>`<label><input type="checkbox" name="wearContext" value="${i}" ${garmentContexts(x).includes(i)?'checked':''}> ${label}</label>`).join('')}</fieldset>${field('Крой для подборок','cut',cuts,x.cut||0)}${field('Осадки','rain',['Не указано','Беречь от дождя','Подходит для дождя'],x.rain||0)}<div class="fields"><label>Купила (необязательно)<input type="date" id="boughtOn" max="${today()}" value="${esc(x.boughtOn||'')}"></label><label>Проверить состояние<input type="date" id="reviewOn" value="${esc(x.reviewOn||'')}"></label></div><small>${wearStats(x,closet.worn).count?'Носила '+wearStats(x,closet.worn).count+' раз · Последний раз '+fmt(wearStats(x,closet.worn).last):'Пока нет отметок о носке.'}</small>${field('Состояние','status',cond,x.status)}<small id="warn"></small><button class="primary">Сохранить</button>${id?'<button type="button" id="remove">Удалить вещь</button>':''}</form>`);paint()
document.querySelectorAll('input[name=wearContext]').forEach(e=>e.onchange=()=>{
 if(!e.checked)return
 document.querySelectorAll('input[name=wearContext]').forEach(other=>{if(other!==e&&(+e.value===0||+other.value===0))other.checked=false})
})
if(id)$('#remove').onclick=()=>{openBox('Удалить вещь?',`<p>${name}</p><button class="primary" onclick="dropPiece('${id}')">Удалить из гардероба</button>`)}
$('#pieceForm').onsubmit=async e=>{e.preventDefault();let file=$('#pic').files[0],name=$('#pieceName').value.trim(),url=$('#link').value.trim();if(!name||url&&!urlOk(url))return $('#warn').textContent='Проверь название и ссылку.';let item={...x,name,url};for(let prop of ['cat','tone','temp','status','cut','rain'])item[prop]=+$('#'+prop).value
item.contexts=[...document.querySelectorAll('input[name=wearContext]:checked')].map(e=>+e.value);if(!item.contexts.length||item.contexts.includes(0))item.contexts=[0];item.ctx=item.contexts[0];item.boughtOn=$('#boughtOn').value;item.reviewOn=$('#reviewOn').value
try{if(file){await picture(x.id,crop(await fileImage(file)));item.img=true}}catch{return $('#warn').textContent='Не удалось сохранить фото. Попробуй JPEG или PNG.'}
if(id)Object.assign(x,item);else closet.items.push(item);finishImport()}}
function dropPiece(id){closet.items=closet.items.filter(x=>x.id!==id);picture(id,null).catch(()=>{});finishImport()}
function finishImport(){modal.close();filter=-1;statusFilter=0;queryText='';demo=false;lockId='';view=1;save()}
function gridImport(){openBox('Скриншот Fits',`<p>Обрежь скриншот по краям сетки без меню и заголовков. Выбери число столбцов и рядов. Для каждой нужной вещи укажи категорию.</p><input type="file" accept="image/*" id="sheet"><div class="fields"><label>Столбцы<input id="cols" type="number" min="1" max="6" value="3"></label><label>Ряды<input id="rows" type="number" min="1" max="10" value="3"></label></div><div id="cells"></div><small id="msg"></small><button class="primary" id="loadCells" disabled>Добавить выбранные</button>`)
let img,tiles=[]
function split(){if(!img)return;let a=Math.min(6,Math.max(1,Math.floor(+$('#cols').value))),b=Math.min(10,Math.max(1,Math.floor(+$('#rows').value))),w=img.width/a,h=img.height/b;tiles=Array.from({length:a*b},(_,i)=>crop(img,i%a*w,Math.floor(i/a)*h,w,h));$('#cells').innerHTML=tiles.map((src,i)=>`<div class="tile"><img src="${src}" alt="Вещь ${i+1}"><div><select aria-label="Категория ${i+1}">${options(['Пропустить',...cats],0)}</select><input placeholder="Название" maxlength="90"></div></div>`).join('');$('#loadCells').disabled=false}
$('#cols').onchange=$('#rows').onchange=split;$('#sheet').onchange=async e=>{try{img=await fileImage(e.target.files[0]);split()}catch{$('#msg').textContent='Не удалось открыть снимок.'}}
$('#loadCells').onclick=async e=>{e.target.disabled=true;let items=[];try{for(let [i,t] of [...document.querySelectorAll('.tile')].entries()){let cat=+t.querySelector('select').value-1;if(cat<0)continue;let id=crypto.randomUUID();await picture(id,tiles[i]);items.push({id,img:true,name:t.querySelector('input').value.trim()||cats[cat]+' '+(closet.items.length+items.length+1),cat,tone:0,temp:0,ctx:0,status:0})}if(items.length){closet.items.push(...items);finishImport();return}$('#msg').textContent='Укажи категорию хотя бы для одной вещи.'}catch{$('#msg').textContent='Не удалось сохранить. Проверь доступное место.'}e.target.disabled=false}}
function advice(){let [height,b,w,h,type,goal]=closet.profile,t=typeAdvice(type);if(!db.assessment?.guide&&(+height&&height<165||/ног/i.test(goal)))t.push('Попробуй высокую посадку и обувь в тон низу, чтобы визуально удлинить ноги.');if(/тали/i.test(goal))t.push('Обозначь талию поясом или заправь передний край верха.');return t.join(' ')||'Сравни посадку на фото в полный рост и в движении.'}
function profilePage(){$('#sty').innerHTML=`${dnaCardHTML()}<div class="grid"><form class="card stack" id="styleForm"><h2>Мои ориентиры</h2><div class="fields">${['Рост, см','Грудь, см','Талия, см','Бёдра, см','Типаж','Что подчеркнуть'].map((l,i)=>`<label>${l}<input id="f${i}" value="${esc(closet.profile[i])}" ${i<4?'type="number" min="1" max="300" step="0.1"':'maxlength="140"'}></label>`).join('')}</div><button class="primary">Сохранить профиль</button></form><div class="card stack"><h2>Что попробовать</h2>${measureSummary(closet.profile,db.upper)}${db.assessment?.style===closet.profile[4]&&db.assessment?.version?displayAssessment(db.assessment):'<p>'+advice()+'</p>'}<small>Подсказки по заданным параметрам и типажу. Результат можно уточнить в любой момент.</small><button class="soft" type="button" onclick="introduce(true)">Определить типаж</button><label>Сравнить с фото или видео<input type="file" id="mirror" accept="image/*,video/*"></label><div id="reflection"></div><small>Просмотр на устройстве до выхода из раздела.</small></div></div>`
$('#styleForm').onsubmit=e=>{e.preventDefault();closet.profile=closet.profile.map((_,i)=>$('#f'+i).value);save();notify('Профиль обновлён')}
$('#mirror').onchange=e=>{let f=e.target.files[0];if(!f)return;let node=document.createElement(f.type.startsWith('video')?'video':'img');node.controls=true;node.src=URL.createObjectURL(f);$('#reflection').replaceChildren(node)}}
function storeLink(url,name){return urlOk(url)?`<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(name)}</a>`:''}
function shopping(){let active=closet.items.filter(x=>x.status!==2),report=auditCloset(closet.items,temp,wet,activePlans()),flag=closet.items.filter(x=>checkDue(x,today())),style=closet.profile[4]
$('#sty').innerHTML=`<div class="grid"><div class="card stack"><h2>План покупок</h2><small>${fmt(wearDate)} · ${esc(planLabel())} · ${temps[temp]}${wet?' · Осадки':''}</small><p>Проверяем добавленные вещи с учётом даты, погоды и планов из вкладки «Образы».</p>${!closet.items.length?'<p>Добавь свои вещи, чтобы увидеть пробелы.</p>':report.gaps.length?report.gaps.map(c=>`<div class="buyNeed"><b>${cats[c]}</b><p>${report.ready.some(x=>x.cat===c)?'Есть вещи этой категории, но не отмечены как подходящие для всех планов. Сначала проверь их.':'Нет подходящих вещей в каталоге для выбранных условий.'}</p>${style?'<small>При выборе учитывай ориентир: '+esc(style)+'</small>':''}</div>`).join(''):'<p>Для выбранных условий основные категории есть. Проверь комплект на примерке.</p>'}
<button class="soft" onclick="switchView(0)">Изменить планы или погоду</button><h3>Состояние вещей</h3>${flag.length?flag.map(x=>`<button class="pieceRow" onclick="editPiece('${x.id}')">${photo(x)}<span>${esc(x.name)} · ${checkDue(x,today())==='replace'?'Заменить':'Проверить'}<small>Носила ${wearStats(x,closet.worn).count} раз${x.reviewOn?' · Проверка '+fmt(x.reviewOn):''}</small></span></button>`).join(''):'<small>Нет вещей, которые ты отметила для проверки или замены. Можно задать дату проверки в карточке вещи.</small>'}<h3>Перед покупкой</h3>${field('Категория','buycat',cats,0)}${field('Цвет','buytone',tones,0)}<label>Точный цвет<input type="color" id="buyhex" value="#c8b8a6"></label>${paletteShopHTML()}<button class="primary" onclick="compareBuy()">Проверить совпадения</button><div id="matches"></div></div><div class="card stack"><h2>Мои магазины</h2><p>Открой любимый магазин и проверь нужную категорию, цены и наличие. Сохраняй прямые ссылки на конкретные вещи.</p><form id="shopform" class="stack"><input required placeholder="Магазин или вещь" maxlength="100"><input type="url" required pattern="https?://.+" placeholder="https://"><button class="primary">Добавить ссылку</button></form>${closet.shops.map(([name,url],i)=>`<div class="row">${storeLink(url,name)}<button aria-label="Убрать ссылку" onclick="closet.shops.splice(${i},1);save()">×</button></div>`).join('')}</div></div>`
$('#shopform').onsubmit=e=>{e.preventDefault();let [n,u]=e.target.elements;if(urlOk(u.value)){closet.shops.push([n.value,u.value]);save()}}}
function compareBuy(){let x=closet.items.filter(x=>x.status!==2&&x.cat===+$('#buycat').value&&x.tone===+$('#buytone').value);$('#matches').textContent=x.length?'Та же категория и группа оттенков — '+x.map(x=>x.name).join(', '):'Среди добавленных вещей совпадений по категории и оттенку нет.'}
function lookInDiary(){
let item=closet.saved[key]
if(!item)return
let node=document.createElement('button')
node.className='saved diaryLook'
node.innerHTML=ic('dress')+'Образ на '+fmt(key)+(item.demo?' · Демо':'')
node.onclick=()=>{wearDate=key;demo=item.demo;view=context=temp=0;forecast=lockId='';wet=false;autoWeather=true;weatherAttempt='';weatherToken++;go(4);historyBox()}
$('.agenda .week').after(node)
}
