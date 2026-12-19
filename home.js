const previews=[
['My Beauty','Уход','Утренний и вечерний уход с учётом средств на полке.','Собрать рутину','Утро · Очищение, увлажняющий крем и SPF. Вечер · Снять макияж и нанести крем.'],
['My Health','Сон и энергия','Сводка сна и активности за неделю.','Посмотреть неделю','Средний сон за 7 дней — 7 ч 35 мин. Самый ранний отход ко сну был во вторник.'],
['My Food','Меню на двоих','Меню на несколько дней с учётом офисных вечеров.','Составить меню','Вторник · Приготовить запечённую курицу и булгур на два дня. Среда · Собрать тёплый боул из готовых ингредиентов. Четверг · Заказать ужин на двоих.'],
['My Time','Планирование','Подбор свободного времени между встречами.','Найти окно','Свободно с 15:30 до 16:15. Можно выделить 30 минут на прогулку и 15 минут на подготовку к встрече.'],
['My Leisure','Досуг','Идеи для вечера с учётом двух расписаний.','Подобрать свидание','Суббота с 17:00 · Мастер-класс по керамике для двоих и ужин рядом с мастерской.'],
['My Travel','Поездки','Маршруты и капсула под программу поездки.','Собрать чемодан','Три дня в Париже · Тренч, джинсы, брюки, рубашка, джемпер и лоферы. На вечер — серьги и маленькая сумка.'],
['My Growth','Развитие','План обучения маленькими шагами.','Разбить цель','Практика йоги · Во вторник разобрать три асаны, в пятницу составить последовательность, в воскресенье провести короткое занятие.'],
['My Finance','Покупки','Расчёт стоимости одного выхода для новых вещей.','Оценить покупку','Пальто за 36 000 ₽ при 60 выходах обойдётся в 600 ₽ за один выход.']]
let weatherCache,requestTime=0
function studio(){
let dashboard=$('.dashboard'),left=dashboard.firstElementChild,right=$('.right'),ideaPanel=$('.dashboard .tint'),habitPanel=right.lastElementChild
let saved=closet.saved[key],items=saved?saved.ids.map(findItem).filter(Boolean):closet.items.length?[]:[[2,4,10,12,14],[0,5,8,12,14],[3,7,9,13,15]][db.person.style??1].map(i=>samples[i])
let model=document.createElement('div')
model.className='model'
model.innerHTML=`<div class="halo"></div><img id="portrait" src="avatar.webp" alt="Демонстрационный аватар"><button class="editModel" onclick="avatarBox()">${ic('pen')} <span>Аватар</span></button>`
dashboard.insertBefore(model,right)
left.insertAdjacentHTML('afterbegin','<div id="sky" class="card">Загружаю прогноз…</div>')
right.insertAdjacentHTML('afterbegin',`<div class="card daylook"><div class="row"><h2>Образ дня</h2>${ic('dress')}</div><small>${fmt(key)} · ${saved?.demo||!saved&&!closet.items.length?'Демо':'Мой гардероб'}</small><div class="rack">${items.map(photo).join('')||'Выбери образ из своих вещей с учётом планов и погоды.'}</div><button class="soft" onclick="styleDay()">${saved?'Открыть образ':'Подобрать образ'}</button></div>`)
dashboard.insertAdjacentHTML('afterend','<div class="grid extras"><div class="right"></div></div>')
$('.extras .right').append(habitPanel);$('.extras').append(ideaPanel)
main.insertAdjacentHTML('beforeend',`<div id="modules" class="card"><h2>Что добавить в Life OS?</h2><p>Демонстрации будущих модулей. Твой выбор сохранится в аккаунте.</p><div class="modules">${previews.map(([name,ru],i)=>`<button onclick="previewModule(${i})"><span>${name} ${db.wishes?.includes(i)?'♡':''}</span>${ru}</button>`).join('')}</div></div>`)
if(db.avatar)picture('portrait').then(src=>{if(src&&$('#portrait')){$('#portrait').src=src;$('#portrait').classList.add('personal')}}).catch(()=>{})
paint();sky()
}
function styleDay(){
wearDate=key;view=0;demo=closet.saved[key]?.demo??!closet.items.length;lockId=forecast='';context=temp=0;wet=false;autoWeather=true;weatherAttempt='';weatherToken++
let w=conditions(key)
if(w&&Date.now()-requestTime<1800000){applyForecast(w);weatherAttempt=db.person.city+':'+key}
go(4);if(closet.saved[key])historyBox()
}
function avatarBox(){
openBox('Мой аватар',`<p>Сейчас ${db.avatar?'показано твоё фото':'на главной демонстрационная модель'}. Можно выбрать свой снимок в полный рост. Одежда на фото не меняется при выборе образа.</p><label>Фото хранится в аккаунте<input id="selfpic" type="file" accept="image/*"></label><small id="uploadStatus"></small>${db.avatar?'<button class="soft" id="resetPic">Удалить фото и вернуть модель</button>':''}`)
$('#selfpic').onchange=async e=>{let file=e.target.files[0];if(!file)return;try{let src=crop(await fileImage(file));await picture('portrait',src);db.avatar=true;modal.close();save()}catch{if($('#uploadStatus'))$('#uploadStatus').textContent='Фото не сохранилось. Попробуй JPEG.'}}
if($('#resetPic'))$('#resetPic').onclick=async()=>{await picture('portrait',null);db.avatar=false;modal.close();save()}
}
function conditions(k){let i=weatherCache?.time.indexOf(k)??-1;if(i<0||weatherCache.apparent_temperature_min[i]==null)return null
return {low:Math.round(weatherCache.apparent_temperature_min[i]),high:Math.round(weatherCache.apparent_temperature_max[i]),rain:weatherCache.precipitation_probability_max[i]}}
async function sky(){if(!db.person.city){$('#sky').innerHTML='Погода<button class="soft" onclick="introduce()">Выбрать город</button>';return}
try{
if(!weatherCache||Date.now()-requestTime>1800000){let res=await fetch(await forecastURL(),{signal:AbortSignal.timeout(7000)});if(!res.ok)throw Error();weatherCache=(await res.json()).daily;requestTime=Date.now()}
let w=conditions(key);if(!$('#sky'))return
$('#sky').innerHTML=w?`<div><div>${esc(cityName())} · ${fmt(key)}</div><h2>${w.low}° … ${w.high}°</h2><small>По ощущениям · Осадки ${w.rain??'—'}%</small></div><div class="meteo"><svg viewBox="0 0 64 48" fill="none" stroke="white" stroke-width="2.4"><circle cx="40" cy="17" r="13" fill="#ffdbc5aa"/><path d="M13 38a9 9 0 0 1 0-18 14 14 0 0 1 27-1 10 10 0 1 1 3 19Z" fill="#f3d9e8"/>${w.rain>=50?'<path d="M16 41l-3 6m14-6-3 6m14-6-3 6"/>':''}</svg><a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></div>`:'На эту дату прогноза пока нет.'
}catch{if($('#sky'))$('#sky').innerHTML='Прогноз недоступен<button class="soft" onclick="sky()">Повторить</button>'}}
function previewModule(i,show=false){
let [name,ru,intro,btn,result]=previews[i]
openBox(name,`<small>Демо · ${ru}</small><p>${intro}</p>${show?'<p class="example">'+result+'</p>':'<button class="soft" onclick="previewModule('+i+',true)">'+btn+'</button>'}<button class="primary" onclick="vote(${i})">${db.wishes?.includes(i)?'Убрать из пожеланий':'Хочу эту функцию'}</button>`)
}
function vote(i){let a=db.wishes||[];db.wishes=a.includes(i)?a.filter(x=>x!==i):[...a,i];modal.close();save();notify('Выбор сохранён в аккаунте')}
const baseRender=render
render=function(){baseRender();if(tab===0)studio()}
