let session,revision='',queue=null,writing=false,conflict=false,draft,legacy
const syncButton=$('#sync'),styles=['Элегантный','Расслабленный','Выразительный'],stories=['Начни с жакета и брюк близких оттенков. Добавь светлый верх, чтобы освежить образ.','Попробуй мягкий трикотаж с прямыми джинсами и структурной сумкой.','Выбери один выразительный цвет и повтори его в небольшой детали.']
const cities=[['Без прогноза'],['Москва',55.75,37.62],['Санкт-Петербург',59.94,30.32],['Орёл',52.97,36.07],['Казань',55.79,49.12],['Екатеринбург',56.84,60.61],['Краснодар',45.04,38.98],['Новосибирск',55.03,82.92],['Сочи',43.59,39.72],['Нижний Новгород',56.33,44],['Минск',53.9,27.56],['Париж',48.85,2.35],['Берлин',52.52,13.4]]
function cityName(){const c=db.person.city;return typeof c==='string'?c:(cities[c]||['Без прогноза'])[0]}
async function forecastURL(){
 const c=cityName();if(!c||c==='Без прогноза')throw Error('city')
 let known=cities.find(x=>x[0].toLowerCase()===c.toLowerCase()),lat=known?.[1],lon=known?.[2]
 if(lat==null){const r=await fetch('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(c)+'&count=1&language=ru&format=json',{signal:AbortSignal.timeout(6000)}),j=await r.json();lat=j.results?.[0]?.latitude;lon=j.results?.[0]?.longitude}
 if(!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('city')
 return 'https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&daily=apparent_temperature_min,apparent_temperature_max,precipitation_probability_max&timezone=auto&forecast_days=14'
}
function preferred(){return [1,2,3][db.person.style]||0}
const headers=()=>({...telegramHeaders(),'X-Life-Account':session.id,'X-Version':revision})
async function picture(id,data){
const r=await fetch('/api/picture/'+encodeURIComponent(id),{method:data===undefined?'GET':data===null?'DELETE':'PUT',headers:headers(),body:data?await(await fetch(data)).blob():undefined})
if(!r.ok)throw Error()
if(data===undefined)return new Promise(async(resolve,reject)=>{let f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(await r.blob())})
}
async function upload(body){
const r=await fetch('/api/state',{method:'PUT',headers:{...headers(),'Content-Type':'application/json'},body,keepalive:body.length<15000})
if(!r.ok){conflict=[401,409,403].includes(r.status);throw Error()}
revision=(await r.json()).etag
}
function syncState(){queue=JSON.stringify(db);flush()}
async function flush(){
if(writing||!queue||conflict)return
writing=true;syncButton.hidden=false;syncButton.textContent='Сохраняем…'
try{while(queue){let v=queue;await upload(v);if(queue===v)queue=null}syncButton.hidden=true}
catch{syncButton.textContent=conflict?'Данные изменились · Проверить':'Не сохранено · Повторить'}
finally{writing=false}}
syncButton.onclick=()=>{if(!conflict)return flush();openBox('Изменения не сохранены','<p>Профиль обновился на другом устройстве или сменился аккаунт. Скачай копию до перезагрузки, чтобы не потерять последние изменения.</p><button onclick="backup()">Скачать JSON</button><button onclick="location.reload()">Загрузить актуальную версию</button>')}
window.addEventListener('beforeunload',e=>{if(queue){e.preventDefault();e.returnValue=true}})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
function settings(){openBox(esc(db.person.name),`<p>${esc(cityName())} · ${styles[db.person.style]||'Свободный выбор'}</p><small>Профиль, дневник, гардероб и загруженные фото сохраняются в твоём аккаунте Life OS.</small><button class="primary" onclick="introduce()">Изменить профиль</button><button class="soft" onclick="dnaHome()">ДНК стиля</button><button class="soft" onclick="calendarBox()">Импорт календаря</button><button onclick="backup()">Скачать данные без фото</button><small>${tgInit?"Аккаунт Telegram":"Локальный режим · только этот браузер"}</small>${tgInit?'<button onclick="closeTelegram()">Закрыть Life OS</button>':""}`)}
function introduce(last=false){const dna=!!last;
if(modal.open)modal.close()
draft={name:session?.firstName||'',city:0,style:null,importOld:false,...db.person,params:[...closet.profile],lengths:[...(db.lengths||['',''])],assessment:db.assessment,upper:db.upper||"",answers:db.quizVersion===2?[...(db.styleAnswers||[])]:[],choice:db.assessment?.selected||"",page:0,dna,goal:db.person?.goal||'all',city:typeof db.person?.city==='string'?db.person.city:(db.person&&cityName()!=='Без прогноза'?cityName():'')}
$('header').hidden=true
step(dna?1:0)
}
function step(n){
scrollTo(0,0)
const person=db.person,dna=draft.dna,last=dna||!person?2:0
const goals=[['all','Всё сразу','Планы, дневник, привычки и стилист'],['plans','Планы и самочувствие','Ежедневник, настроение, привычки, сон'],['style','Стиль и гардероб','Образы на каждый день из своих вещей']]
let part=[
`<h1>${person?'Профиль':'Привет! Как тебя зовут?'}</h1><p>${person?'Имя, город и что для тебя главное.':'Три вопроса — и ты внутри.'}</p><label>Имя<input id="first" autocomplete="given-name" maxlength="28" required placeholder="Как к тебе обращаться" value="${esc(draft.name)}"></label><label>Город<input id="city" list="cityList" maxlength="60" autocomplete="address-level2" placeholder="Например, Москва" value="${esc(draft.city||'')}"><datalist id="cityList">${cities.slice(1).map(c=>'<option value="'+c[0]+'">').join('')}</datalist></label><small>Для прогноза погоды и образов по погоде. Можно оставить пустым.</small><fieldset class="goals"><legend>Что хочешь от Life OS?</legend>${goals.map(([k,t,d])=>`<label><input type="radio" name="goal" value="${k}" ${draft.goal===k?'checked':''}><span><b>${t}</b><small>${d}</small></span></label>`).join('')}</fieldset>${legacy&&!person?`<label class="transfer"><input type="checkbox" id="old" ${draft.importOld?'checked':''}> Перенести прежний дневник, гардероб, параметры и фото из этого браузера в аккаунт. Локальная копия останется здесь.</label>`:''}`,
`<h1>Какой образ ближе?</h1><p>Этот выбор подскажет стилисту, с чего начать.</p><div class="styles">${styles.map((t,i)=>`<button type="button" aria-pressed="${draft.style===i}" onclick="chooseStyle(${i})"><span style="background-position:${50*i}% center"></span>${t}</button>`).join('')}</div><small>Можно пропустить выбор или изменить его позже.</small>`,
n===2?(draft.quiz?dnaStep():photoStep()):''
][n]
const head=!person?`<small>Знакомство · ${n+1} из 3</small><span class="steps">${[0,1,2].map(i=>'<b class="'+(i<=n?'lit':'')+'"></b>').join('')}</span>`:dna?`<small>ДНК стиля · ${n} из 2</small><span class="steps">${[1,2].map(i=>'<b class="'+(i<=n?'lit':'')+'"></b>').join('')}</span>`:`<small>${person?'Настройки профиля':'Знакомство'}</small>`
main.innerHTML=`<div class="welcome"><strong>Life OS</strong><form class="card intro"><div class="row">${head}</div>${part}<div class="row"><button id="back" type="button" ${!n&&!person?'hidden':''}>${n&&!(dna&&n===1)?'Назад':'Отмена'}</button><button class="primary" id="next">${n===last?(person?'Сохранить':'Войти в Life OS'):'Продолжить'}</button></div><small role="alert" id="problem"></small></form></div>`
if(n===2){
 draft.quiz?mountDNA():mountPhoto()
 $('.intro').addEventListener('invalid',e=>{const panel=e.target.closest('details');if(panel)panel.open=true},true)
}
$('#back').onclick=()=>{if(n===2){if(draft.quiz){readParams();if(draft.page)draft.page--;else draft.quiz=false;return step(2)}if(draft.photoResult||$("#portraitCanvas"))return step(2)}if(n&&!(dna&&n===1))step(n-1);else{const d=dna;draft=null;launch();if(d){view=2;go(4)}}}
$('.intro').onsubmit=async e=>{e.preventDefault()
if(!n){draft.name=$('#first').value.trim();if(!draft.name)return $('#problem').textContent='Введи имя.';draft.city=$('#city').value.trim();draft.goal=($('.goals input:checked')||{}).value||'all'
if($('#old')&&draft.importOld!==$('#old').checked){draft.importOld=$('#old').checked;draft.params=draft.importOld?[...(legacy.closet?.profile||closet.profile)]:[...closet.profile]}}
if(n<last)return step(n+1)
const final=n===2
if(final&&!draft.skip&& !draft.quiz&&!draft.photoResult)return
if(final&&!draft.skip&&draft.quiz){
if(!draft.page&&!readLengths())return
readParams()
if(draft.page<5){draft.page++;step(2);return}
let suggestion=assess(draft.answers,draft.params,draft.choice,draft.lengths)
if(suggestion.style){draft.params[4]=suggestion.style;draft.assessment=suggestion}
}
$('#skip')&&($('#skip').disabled=true)
$('#next').disabled=$('#back').disabled=true;$('#next').textContent='Сохраняем…'
try{if(queue||writing||conflict)throw Error()
let next=structuredClone(draft.importOld?legacy:db)
if(final&&!draft.skip&&draft.photoResult&&!draft.quiz){
next.assessment=draft.photoResult
draft.params[4]=draft.photoResult.style
}else if(final&&!draft.skip){next.assessment=draft.assessment||null;next.upper=draft.upper;next.styleAnswers=draft.answers;next.quizVersion=2}
if(final&&!draft.skip){next.lengths=draft.lengths;if(next.dna?.type)delete next.dna.type}
next.person={name:draft.name,style:draft.style,city:draft.city,goal:draft.goal}
next.closet??=structuredClone(closet);if(final&&!draft.skip)next.closet.profile=draft.params
if(draft.importOld){
for(let id of [...next.closet.items.filter(x=>x.img).map(x=>x.id),...(next.avatar?['portrait']:[])]){let pic=await legacyPic(id);if(pic)await picture(id,pic)}
}
await upload(JSON.stringify(next));useState(next);draft=null;legacy=null;launch()
if(dna){view=2;go(4);notify(final&&db.assessment?.style?'ДНК стиля сохранена':'Сохранено')}
else if(!person){const g=db.person.goal
if(g==='style'){view=0;go(4)}
openBox('Привет, '+esc(db.person.name),g==='style'?`<p>Это твой стилист. Здесь три образа на каждый день — пока из демо-гардероба.</p><p>Добавь свои вещи, а когда будет минутка — пройди «ДНК стиля»: стилист узнает твой типаж и пропорции.</p><button class="primary" onclick="modal.close();view=1;go(4)">Добавить свои вещи</button><button class="soft" onclick="modal.close();dnaHome()">Пройти ДНК стиля</button><button onclick="modal.close()">Осмотреться</button>`:g==='plans'?`<p>Это твой день: планы, настроение, привычки и сон.</p><p>Начни с «Рассказать о дне» — можно голосом. Life OS сам найдёт в рассказе планы и часы сна.</p><button class="primary" onclick="modal.close();entry()">Рассказать о дне</button><button onclick="modal.close()">Осмотреться</button>`:`<p>Здесь всё вместе: планы и самочувствие на главной, образы — во вкладке «Стилист».</p><p>Начни с того, что интересно прямо сейчас.</p><button class="primary" onclick="modal.close();entry()">Рассказать о дне</button><button class="soft" onclick="modal.close();view=0;go(4)">Подобрать образ</button><button onclick="modal.close()">Осмотреться</button>`)}
}catch{draft&&(draft.skip=false);$('#skip')&&($('#skip').disabled=false);$('#problem').textContent=conflict?'Профиль уже изменился. Обнови страницу.':'Не удалось сохранить. Проверь подключение и повтори попытку.';$('#next').disabled=$('#back').disabled=false;$('#next').textContent='Повторить'}}
}
function chooseStyle(i){draft.style=draft.style===i?null:i;document.querySelectorAll('.styles button').forEach((b,j)=>b.setAttribute('aria-pressed',j===draft.style))}
function useState(data){db=data;db.days??={};db.habits??=[];closet=db.closet??={items:[],saved:{},shops:[],profile:Array(6).fill('')};closet.items??=[];closet.saved??={};closet.shops??=[];closet.profile??=Array(6).fill('');demo=!closet.items.length}
function launch(){$('header').hidden=false;weatherCache=null;forecast='';wet=false;temp=context=0;autoWeather=true;weatherAttempt='';weatherToken++;go(0)}
async function boot(){
 const fail=(title,body)=>{main.innerHTML='<div class="card stack"><h2>'+esc(title)+'</h2><p>'+esc(body)+'</p><button class="primary" onclick="location.reload()">Повторить</button></div>'}
 if(!tgInit&&!localEnabled()){
  main.innerHTML='<div class="card stack"><h2>Life OS</h2><p>Открой Mini App в Telegram для личного аккаунта или попробуй локально. Локальные данные остаются только в этом браузере, без синхронизации и ИИ.</p><button class="primary" onclick="startLocal()">Попробовать в браузере</button></div>';return
 }
 try{
 const r=await fetch('/api/session',{cache:'no-store',headers:telegramHeaders()})
 const result=await r.json()
 if(!r.ok){
  if(r.status===403&&result.error==='beta_access'){fail('Закрытое тестирование','Твой код для доступа: '+result.telegramId+'. Передай его владельцу Life OS для добавления в список.');return}
  if(r.status===401){fail('Сессия истекла','Закрой Mini App и открой его заново из Telegram.');return}
  if(r.status===503){fail('Life OS ещё настраивается','Владелец пока не подключил сервер или бота.');return}
  throw Error()
 }
 session=result;revision=session.etag;aiAvailable=!!result.ai;webSearchAvailable=!!result.webSearch
 if(session.state){useState(session.state);return launch()}
 introduce()
 }catch{fail('Профиль не загрузился','Проверь соединение и попробуй снова.')}
}
boot()
