// ДНК стиля 2.0 — три независимых блока: цветотип, фигура, типаж.
// Фото отправляются внешнему ИИ только после согласия. Без отправки фото работает прежний
// приватный режим (introduce(true): мерки и опрос, разбор силуэта прямо на устройстве).
const DNA_TYPES=['Гамин-романтик','Гамин','Мягкий гамин','Яркий гамин','Романтик','Театральный романтик','Классик','Мягкий классик','Драматический классик','Натурал','Мягкий натурал','Яркий натурал','Драматик','Мягкий драматик','Ингенью']
const dnaState=()=>db.dna??={}
let dnaPhoto=null,dnaFace=null // объектные ссылки живут только до перезагрузки
const okHex=h=>/^#[0-9a-f]{6}$/i.test(h||'')
const swatch=(c,big)=>okHex(c?.hex)?`<span class="sw${big?' big':''}" style="background:${c.hex}" title="${esc(c.name||'')}"></span>`:''

async function styleSample(){const c=await window.__lifeCaps;return c?.sample||null}
function prepImage(file,max=1100){return new Promise((resolve,reject)=>{
 if(!file||file.size>30000000||/svg/.test(file.type))return reject(Error('file'))
 const url=URL.createObjectURL(file),img=new Image()
 img.onload=()=>{const k=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas')
  c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k)
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height)
  c.toBlob(b=>b?resolve({blob:b,url}):reject(Error('blob')),'image/jpeg',.88)}
 img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('decode'))}
 img.src=url})}

function dnaShell(title,body,back='dnaHome()'){
 $('header').hidden=true;scrollTo(0,0)
 main.innerHTML=`<div class="welcome dna2"><strong>Life OS</strong><div class="card intro"><div class="row"><small>ДНК стиля</small><button type="button" class="soft" onclick="${back}">${back==='dnaExit()'?'Готово':'Назад'}</button></div><h1>${title}</h1>${body}</div></div>`}
function dnaExit(){for(const p of [dnaPhoto,dnaFace])if(p?.url)URL.revokeObjectURL(p.url);dnaPhoto=dnaFace=null;$('header').hidden=false;view=2;go(4)}

/* ---------- обзор ---------- */
function dnaHome(){
 if(modal.open)modal.close();
 const D=dnaState(),C=D.color,F=D.figure,T=D.type
 const row=(n,t,sub,done,fn)=>`<button type="button" class="dnaRow${done?' done':''}" onclick="${fn}"><b>${n}</b><span><span class="t">${t}</span><small>${sub}</small></span><i>${done?'Обновить':'Начать'}</i></button>`
 dnaShell('Твоя ДНК стиля',`<p>Три коротких блока. Проходи в любом порядке — стилист становится точнее после каждого.</p>
 <div class="vibes"><small>Какой образ ближе?</small><div>${styles.map((t,i)=>`<button type="button" aria-pressed="${db.person.style===i}" onclick="dnaVibe(${i})">${t}</button>`).join('')}</div></div>
 ${row(1,'Цветотип',C?esc(C.season)+' · палитра из '+(C.palette||[]).length+' цветов':'Селфи при дневном свете · 1 минута',!!C,'dnaColor()')}
 ${row(2,'Фигура',F?esc(F.figure||'Пропорции определены'):'Фото в полный рост · 1 минута',!!F,'dnaFigure()')}
 ${row(3,'Типаж',T?esc(T.type)+(T.alt?' / '+esc(T.alt):''):'Селфи и 6 вопросов · 2 минуты',!!T,'dnaType()')}
 ${C||F||T?`<div class="dnaSum">${dnaSummaryHTML()}</div>`:''}
 <small class="dnaPrivacy">Фото отправляются в OpenAI только с твоего согласия, если ИИ подключён. Life OS сохраняет выводы, но не сохраняет эти снимки. У провайдера действуют его правила обработки данных. Не хочешь отправлять фото — <button type="button" class="link" onclick="introduce(true)">приватный режим</button>: мерки и опрос, разбор силуэта прямо на устройстве.</small>`,'dnaExit()')
}
function dnaVibe(i){db.person.style=db.person.style===i?null:i;save();dnaHome()}

/* ---------- 1. цветотип ---------- */
function dnaColor(){
 dnaShell('Цветотип',`<div class="photoNote"><b>Селфи без макияжа или с минимальным</b><p>Встань лицом к окну при дневном свете, без фильтров и вспышки. Убери волосы с лица, на тебе — белое или светло-серое.</p></div>
 <input type="file" id="dnaIn" accept="image/*" capture="user" hidden><button class="primary" type="button" onclick="$('#dnaIn').click()">${dnaFace?'Взять другое селфи':'Сделать или выбрать селфи'}</button>${dnaFace?'<button type="button" class="soft" onclick="dnaColorRun()">Анализировать это селфи</button>':''}<button type="button" class="soft" onclick="dnaManualColor()">Выбрать палитру вручную</button><div id="dnaOut" aria-live="polite"></div>`)
 $('#dnaIn').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const p=await prepImage(f);if(dnaFace)URL.revokeObjectURL(dnaFace.url);dnaFace=p;dnaColorRun()}catch{$('#dnaOut').innerHTML='<p>Не получилось открыть фото. Попробуй JPEG или PNG.</p>'}}
}
async function dnaColorRun(){
 const out=$('#dnaOut'),s=await styleSample()
 if(!s){out.innerHTML='<p>ИИ не подключён. Выбери палитру вручную или пройди приватный режим.</p><button class="soft" onclick="dnaManualColor()">Выбрать палитру</button>';return}
 if(!confirm('Отправить селфи в OpenAI для примерной оценки цветотипа?'))return;
 out.innerHTML='<p class="wait"><span class="spin"></span> ИИ предполагает цветотип — до минуты…</p>'
 try{
  const r=await s.json(`Ты — колорист-стилист. На селфи пользовательница приложения Life OS. Определи цветотип по системе 12 сезонов: подтон кожи (тёплый/холодный/нейтральный), контраст между кожей, волосами и глазами, светлоту и насыщенность. Учитывай, что освещение и камера искажают цвет: если фото тёмное, с фильтром, с цветным светом или лица не видно — честно скажи об этом в "issue" и снизь confidence. Не оценивай внешность и привлекательность.
Ответь только JSON: {"season":"напр. Мягкое лето","undertone":"тёплый|холодный|нейтральный","contrast":"низкий|средний|высокий","summary":"2 предложения на ты: что это значит для одежды","palette":[{"name":"цвет по-русски","hex":"#rrggbb"}] — 12 лучших цветов, первые 4 — базовые нейтральные,"avoid":[{"name":"","hex":"#rrggbb"}] — 4 цвета, которые лучше не носить у лица,"metals":"золото|серебро|оба","confidence":0-100,"issue":"проблема с фото или пустая строка"}`,{images:[dnaFace.blob],modelTier:'complex'})
  if(!r?.season||!Array.isArray(r.palette))throw Error()
  const palette=r.palette.filter(c=>okHex(c?.hex)).slice(0,14).map(c=>({name:String(c.name||''),hex:c.hex})),avoid=(r.avoid||[]).filter(c=>okHex(c?.hex)).slice(0,6).map(c=>({name:String(c.name||''),hex:c.hex}))
  if(palette.length<4)throw Error()
  const res={season:String(r.season),undertone:String(r.undertone||''),contrast:String(r.contrast||''),summary:String(r.summary||''),palette,avoid,metals:String(r.metals||''),confidence:+r.confidence||0,issue:String(r.issue||''),date:today()}
  if(res.issue&&res.confidence<50){out.innerHTML=`<div class="summaryFit"><small>Нужно другое фото</small><p>${esc(res.issue)}</p><button type="button" class="primary" onclick="$('#dnaIn').click()">Сделать новое селфи</button></div>`;return}
  dnaDrape(res,0,0)
 }catch(e){out.innerHTML=`<p>${e?.code==='rate_limited'?'Слишком много запросов — попробуй через пару минут.':e?.code==='not_granted'?'Нужно разрешить отправку фото.':'Не получилось разобрать фото. Попробуй другое селфи при дневном свете.'}</p>`}
}
// Проверка «на глаз»: лицо на фоне лучшего и неподходящего цвета, 3 пары
function dnaDrape(res,i,agree){
 const pairs=Math.min(3,res.avoid.length,res.palette.length-4)
 if(i>=pairs||!dnaFace){res.check=pairs?agree+' из '+pairs:'';dnaState().color=res;save();return dnaColorResult()}
 const good=res.palette[4+i]||res.palette[i],bad=res.avoid[i],left=Math.random()<.5
 const tile=(c,isGood)=>`<button type="button" class="drape" style="background:${c.hex}" onclick="dnaDrapePick(${isGood})"><img src="${dnaFace.url}" alt=""></button>`
 window.dnaDrapePick=g=>dnaDrape(res,i+1,agree+(g?1:0))
 dnaShell('Где лицо свежее?',`<p>Сравни, на каком фоне кожа выглядит ровнее, а глаза ярче. Пара ${i+1} из ${pairs}.</p><div class="drapes">${left?tile(good,1)+tile(bad,0):tile(bad,0)+tile(good,1)}</div><small>Выбирай первое впечатление — это проверка предположения ИИ твоими глазами.</small>`)
}
function dnaColorResult(){
 const C=dnaState().color
 dnaShell(esc(C.season),`<small>Ориентир для примерки, зависит от освещения и твоего выбора.</small><p>${esc(C.summary)}</p>${C.check?`<p class="note">Проверка на глаз: совпало ${esc(C.check)}.${parseInt(C.check)<2?' Результат неуверенный — попробуй селфи у окна днём.':''}</p>`:''}
 <div><small>Твоя палитра</small><div class="pal">${C.palette.map(c=>`<span>${swatch(c,1)}<em>${esc(c.name)}</em></span>`).join('')}</div></div>
 ${C.avoid.length?`<div><small>Лучше не у лица</small><div class="pal soft">${C.avoid.map(c=>`<span>${swatch(c)}<em>${esc(c.name)}</em></span>`).join('')}</div></div>`:''}
 <p>Подтон: ${esc(C.undertone)} · контраст: ${esc(C.contrast)}${C.metals?' · металл: '+esc(C.metals):''}</p>
 <button class="primary" type="button" onclick="dnaHome()">Дальше</button>`)
}

/* ---------- 2. фигура ---------- */
function dnaFigure(){
 dnaShell('Фигура',`<div class="photoNote"><b>Фото в полный рост</b><p>Встань прямо лицом к камере, руки чуть в стороны. Подойдёт обычная одежда по фигуре — джинсы и футболка, без объёмных вещей. Камера на уровне груди, в кадре от макушки до стоп.</p></div>
 <input type="file" id="dnaIn" accept="image/*" hidden><button class="primary" type="button" onclick="$('#dnaIn').click()">Выбрать фото</button>
 <label>Рост, см · по желанию<input id="dnaH" type="number" min="120" max="220" inputmode="numeric" value="${esc(closet.profile[0]||'')}"></label><button class="soft" type="button" onclick="introduce(true)">Локальный разбор по фото и меркам</button><div id="dnaOut" aria-live="polite"></div>`)
 $('#dnaIn').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(dnaPhoto)URL.revokeObjectURL(dnaPhoto.url);dnaPhoto=await prepImage(f,1400);dnaFigureRun()}catch{$('#dnaOut').innerHTML='<p>Не получилось открыть фото. Попробуй JPEG или PNG.</p>'}}
}
async function dnaFigureRun(){
 const out=$('#dnaOut'),s=await styleSample(),h=$('#dnaH').value
 if(!s){out.innerHTML='<p>ИИ не подключён. Можно определить пропорции локально.</p><button onclick="introduce(true)">Приватный режим</button>';return}
 if(!confirm('Отправить фото в OpenAI для примерной оценки пропорций?'))return;
 out.innerHTML='<p class="wait"><span class="spin"></span> ИИ смотрит на пропорции…</p>'
 try{
  const r=await s.json(`Ты — стилист. На фото в полный рост пользовательница приложения Life OS${h?' ростом '+h+' см':''}. Оцени только пропорции для подбора кроя одежды, без оценок внешности, веса и привлекательности. Учитывай, что одежда может скрывать линии; если фото не в полный рост или поза искажает пропорции — опиши это в "issue".
Ответь только JSON: {"shoulders":"wider|equal|narrower" (плечи относительно бёдер),"waist":"defined|slight|straight" (насколько выражена талия),"vertical":"long|balanced|compact" (общая вертикаль и масштаб),"legs":"long|balanced|short" (длина ног относительно корпуса),"figure":"Песочные часы|Груша|Перевёрнутый треугольник|Прямоугольник|Яблоко|Песочные часы с акцентом на бёдрах","notes":["3 коротких наблюдения на ты для кроя"],"confidence":0-100,"issue":""}`,{images:[dnaPhoto.blob],modelTier:'complex'})
  if(!r?.shoulders)throw Error()
  dnaFigureConfirm({shoulders:r.shoulders,waist:r.waist,vertical:r.vertical,legs:r.legs,figure:String(r.figure||''),notes:(r.notes||[]).map(String).slice(0,4),confidence:+r.confidence||0,issue:String(r.issue||''),h})
 }catch(e){out.innerHTML=`<p>${e?.code==='rate_limited'?'Слишком много запросов — попробуй через пару минут.':'Не получилось разобрать фото. Попробуй другое фото в полный рост.'}</p>`}
}
const FIG_Q=[['shoulders','Плечи относительно бёдер',[['wider','Шире'],['equal','Примерно равны'],['narrower','Уже']]],['waist','Талия',[['defined','Выражена'],['slight','Немного'],['straight','Прямая линия']]],['vertical','Общая линия',[['long','Вытянутая'],['balanced','Сбалансированная'],['compact','Компактная']]],['legs','Ноги относительно корпуса',[['long','Длиннее'],['balanced','Пропорционально'],['short','Короче']]]]
function dnaFigureConfirm(f){
 window.dnaFig=f
 dnaShell('Всё верно?',`${f.issue?`<p class="note">${esc(f.issue)}</p>`:''}<p>Проверь предложенные пропорции. Поправь, если со стороны видно иначе — ты знаешь свою фигуру лучше.</p>
 ${FIG_Q.map(([k,t,o])=>`<fieldset class="seg"><legend>${t}</legend>${o.map(([v,l])=>`<label><input type="radio" name="${k}" value="${v}" ${f[k]===v?'checked':''}><span>${l}</span></label>`).join('')}</fieldset>`).join('')}
 <button class="primary" type="button" onclick="dnaFigureSave()">Сохранить</button>`)
}
function dnaFigureSave(){
 const f=window.dnaFig;FIG_Q.forEach(([k])=>{const c=main.querySelector(`input[name=${k}]:checked`);if(c)f[k]=c.value})
 if(FIG_Q.some(([k,,opts])=>!opts.some(([v])=>v===f[k]))){notify('Ответь на все вопросы о пропорциях');return}
 const upper=f.shoulders==='wider',lower=f.shoulders==='narrower',defined=f.waist!=='straight',narrow=f.shoulders==='narrower'&&f.waist!=='defined'
 const vertical=f.vertical==='long'||(f.legs==='long'&&f.vertical!=='compact'),compact=f.vertical==='compact'
 let key
 if(vertical)key=upper?'VW':defined?'VF':narrow?'VN':'VB'
 else if(compact)key=defined?'CP':'VP'
 else if(upper)key=defined?'CW':'VW'
 else if(defined)key=lower||f.waist==='defined'?'CF':'CB'
 else key=lower?'VN':'VB'
 f.key=key;f.date=today();if(f.h)closet.profile[0]=f.h
 dnaState().figure=f
 db.assessment={version:2,method:'photo',style:db.dna.type?.type||profiles[key][0],selected:key,candidates:[key],why:'Пропорции по фото, подтверждённые тобой.',evidence:f.notes,tip:profiles[key][1],extra:''}
 if(!db.dna.type)closet.profile[4]=profiles[key][0]
 save();dnaFigureResult()
}
function dnaFigureResult(){
 const f=dnaState().figure
 dnaShell(esc(f.figure||'Твои пропорции'),`<p>Лучше всего работает: <b>${lineText[f.key[0]]}</b> и <b>${lineText[f.key[1]]}</b>.</p>${f.notes.length?'<ul>'+f.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':''}<div class="summaryFit"><small>Попробуй</small><p>${esc(profiles[f.key][1])}</p><p>${esc(profiles[f.key][2])}</p></div><button class="primary" type="button" onclick="dnaHome()">Дальше</button>`)
}

/* ---------- 3. типаж ---------- */
const TYPE_Q=[[9,'Какие очертания заметнее у скул и подбородка?'],[10,'Какая форма заметнее у глаз и бровей без макияжа?'],[11,'Какие серьги на тебе видны, но не перетягивают внимание?'],[0,'Что заметнее на фото в полный рост?'],[2,'В каком жакете из похожей ткани меньше заломов?'],[6,'Какая длина верха чаще подходит к любимым брюкам?']]
function dnaType(){
 const prev=dnaState().typeAnswers||{}
 dnaShell('Типаж',`<p>Шесть вопросов и селфи. ИИ сопоставит ответы с цветотипом и фигурой.</p>
 ${TYPE_Q.map(([q,t])=>`<fieldset class="seg"><legend>${t}</legend>${questions[q].slice(1).map((l,i)=>`<label><input type="radio" name="q${q}" value="${i}" ${prev[q]===i?'checked':''}><span>${esc(l)}</span></label>`).join('')}</fieldset>`).join('')}
 <input type="file" id="dnaIn" accept="image/*" capture="user" hidden>
 <div class="row"><button type="button" class="soft" onclick="$('#dnaIn').click()">${dnaFace?'Селфи выбрано ✓':'Добавить селфи'}</button><small>${dnaFace?'Используем селфи из цветотипа':'Без селфи — только по ответам'}</small></div>
 <button class="primary" type="button" onclick="dnaTypeRun()">Определить типаж</button><div id="dnaOut" aria-live="polite"></div>`)
 $('#dnaIn').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const a=dnaAnswers();if(dnaFace)URL.revokeObjectURL(dnaFace.url);dnaFace=await prepImage(f);dnaType();dnaRestore(a)}catch{}}
}
const dnaAnswers=()=>Object.fromEntries(TYPE_Q.map(([q])=>[q,main.querySelector(`input[name=q${q}]:checked`)?.value]).filter(x=>x[1]!=null).map(([q,v])=>[q,+v]))
const dnaRestore=a=>Object.entries(a).forEach(([q,v])=>{const i=main.querySelector(`input[name=q${q}][value="${v}"]`);if(i)i.checked=true})
async function dnaTypeRun(){
 const a=dnaAnswers(),out=$('#dnaOut'),s=await styleSample()
 if(Object.keys(a).length<4){out.innerHTML='<p>Ответь хотя бы на 4 вопроса.</p>';return}
 if(!s){out.innerHTML='<p>ИИ не подключён. Локальный тест учитывает мерки и длину ног.</p><button class="soft" onclick="introduce(true)">Пройти локальный тест</button>';return}
 if(!confirm('Отправить ответы, параметры и выбранное селфи (если есть) в OpenAI для стилистической рекомендации?'))return;
 dnaState().typeAnswers=a
 const D=db.dna,ans=TYPE_Q.filter(([q])=>a[q]!=null).map(([q,t])=>t+' — '+questions[q][a[q]+1]).join('\n')
 out.innerHTML='<p class="wait"><span class="spin"></span> ИИ предполагает типаж…</p>'
 try{
  const r=await s.json(`Ты — стилист, работающий с системой типажей Кибби и её русской адаптацией. Определи стилистический типаж пользовательницы приложения Life OS по ответам${dnaFace?', селфи (черты лица: угловатость/округлость, масштаб, резкость линий)':''} и данным о фигуре. Выбирай строго из списка: ${DNA_TYPES.join(', ')}. Смешанные типажи вроде «Гамин-романтик» — полноценный вариант, если сочетаются компактность, контраст и мягкость. Не оценивай привлекательность.
Ответы:\n${ans}
${D.figure?'Фигура (подтверждена ей): плечи '+D.figure.shoulders+', талия '+D.figure.waist+', вертикаль '+D.figure.vertical+', ноги '+D.figure.legs+(D.figure.h?', рост '+D.figure.h+' см':'')+'.':closet.profile[0]?'Рост '+closet.profile[0]+' см.':''}
${closet.profile.slice(0,4).some(Boolean)?'Мерки (рост, грудь, талия, бёдра): '+closet.profile.slice(0,4).join(', ')+' см.':''}
${db.lengths?.some(Boolean)?'Длина ног и корпуса: '+db.lengths.join(', ')+' см.':''}
${D.color?'Цветотип: '+D.color.season+', контраст '+D.color.contrast+'.':''}
Ответь только JSON: {"type":"из списка","alt":"второй близкий типаж из списка или пустая строка","why":"2 предложения на ты: какие признаки привели к выводу","rules":["3 личных правила стиля на ты, конкретно"],"try":["3 конкретные вещи для примерки"],"avoid":["2 вещи, которые скорее не подойдут"]}`,{images:dnaFace?[dnaFace.blob]:undefined,modelTier:'complex'})
  if(!DNA_TYPES.includes(r?.type))throw Error()
  const t={type:r.type,alt:DNA_TYPES.includes(r.alt)&&r.alt!==r.type?r.alt:'',why:String(r.why||''),rules:(r.rules||[]).map(String).slice(0,4),try:(r.try||[]).map(String).slice(0,4),avoid:(r.avoid||[]).map(String).slice(0,3),date:today()}
  D.type=t;closet.profile[4]=t.type
  if(db.assessment?.version===2){db.assessment.style=t.type;db.assessment.tip=(t.try[0]||db.assessment.tip)}
  else db.assessment={version:2,method:'ai',style:t.type,selected:'',candidates:[],why:t.why,evidence:[],tip:t.try.join('. '),extra:''}
  save();dnaTypeResult()
 }catch(e){out.innerHTML=`<p>${e?.code==='rate_limited'?'Слишком много запросов — попробуй через пару минут.':'Не получилось определить типаж. Попробуй ещё раз.'}</p>`}
}
function dnaTypeResult(){
 const t=dnaState().type
 dnaShell(esc(t.type),`<small>Предварительная стилистическая гипотеза, не объективная классификация.</small>${t.alt?`<p class="note">Близко к типажу «${esc(t.alt)}» — сравни на примерке.</p>`:''}<p>${esc(t.why)}</p>
 <div class="summaryFit"><small>Твои правила</small><ul>${t.rules.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul></div>
 <div class="summaryFit"><small>Примерь</small><ul>${t.try.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul>${t.avoid.length?'<small>Скорее не твоё</small><ul>'+t.avoid.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':''}</div>
 <button class="primary" type="button" onclick="dnaHome()">Дальше</button>`)
}

/* ---------- карточка для Стилиста ---------- */
function dnaSummaryHTML(){
 const D=db.dna||{},C=D.color,F=D.figure,T=D.type
 return `${T?`<p><small>Типаж</small><b>${esc(T.type)}</b>${T.alt?' · близко к «'+esc(T.alt)+'»':''}</p>`:''}${C?`<p><small>Цветотип</small><b>${esc(C.season)}</b></p><div class="pal mini">${C.palette.slice(0,10).map(c=>swatch(c)).join('')}</div>`:''}${F?`<p><small>Фигура</small><b>${esc(F.figure||'')}</b> · ${lineText[F.key[0]]}, ${lineText[F.key[1]]}</p>`:''}${T?.rules?.length?`<ul>${T.rules.slice(0,3).map(x=>'<li>'+esc(x)+'</li>').join('')}</ul>`:''}`
}
function dnaCardHTML(){
 const D=db.dna||{},n=['color','figure','type'].filter(k=>D[k]).length
 if(!n&&db.assessment?.style)return `<div class="card tint stack dnaCard"><small>ДНК стиля · приватный режим</small><h2>${esc(db.assessment.style)}</h2><p>Можно дополнить цветотипом и уточнить типаж по селфи.</p><button class="primary" type="button" onclick="dnaHome()">Открыть ДНК стиля</button></div>`
 if(!n)return `<div class="card tint stack dnaCard"><small>3 блока · по 1–2 минуты</small><h2>ДНК стиля</h2><p>Цветотип по селфи, пропорции по фото и типаж. После этого стилист подбирает вещи под твой силуэт и палитру.</p><button class="primary" type="button" onclick="dnaHome()">Пройти ДНК стиля</button></div>`
 return `<div class="card tint stack dnaCard"><div class="row"><small>ДНК стиля · ${n} из 3</small><button class="soft" type="button" onclick="dnaHome()">${n<3?'Продолжить':'Открыть'}</button></div>${dnaSummaryHTML()}</div>`
}

// Manual palette is a personal preference, never a diagnosis inferred from a selfie.
const manualPalettes=[
 ['Весна','тёплый',['#fff2dc','#d6ae81','#f6a66f','#e88b79','#86bdb0','#b9ce7a']],
 ['Лето','холодный',['#f0ebee','#b4afc4','#9eb6cc','#d0a6b1','#8c8fa9','#829caa']],
 ['Осень','тёплый',['#f1dfbf','#895738','#c27c50','#87935b','#9c623e','#536e66']],
 ['Зима','холодный',['#ffffff','#18263b','#25222b','#bd2873','#2258a9','#5c3585']]
]
function dnaManualColor(){
 dnaShell('Палитра по твоему выбору',`<p>Сравни эти оттенки у лица при дневном свете. Выбери группу, которая тебе нравится. Это не автоматическое определение цветотипа.</p>${manualPalettes.map(([name,_,colors],i)=>`<button class="soft" type="button" onclick="dnaSavePalette(${i})">${name} <span class="pal mini">${colors.map(hex=>swatch({hex})).join('')}</span></button>`).join('')}`,'dnaColor()')
}
function dnaSavePalette(i){
 const p=manualPalettes[i];if(!p)return
 dnaState().color={season:p[0]+' · личный выбор',undertone:p[1],contrast:'не определён',summary:'Палитра выбрана тобой; оттенки можно уточнять на примерке.',palette:p[2].map(hex=>({hex,name:hex})),avoid:[],metals:'',confidence:0,date:today()};save();dnaColorResult()
}
