const hints={
'Гамин':'Примерь укороченный жакет с небольшим контрастным воротником.',
'Гамин-романтик':'Попробуй короткий жакет с округлым вырезом и маленькие серьги с жемчугом.',
'Романтик':'Сравни жёсткую рубашку с блузой с мягкой драпировкой у талии.',
'Классик':'Начни с полуприлегающего жакета и прямых брюк одного оттенка.',
'Драматик':'Примерь длинное пальто с чётким плечом поверх однотонного комплекта.',
'Натурал':'Попробуй расслабленную рубашку из фактурной ткани и прямые джинсы.'}
function typeAdvice(type){return db.assessment?.style===type&&db.assessment.tip?[esc(db.assessment.tip)]:Object.hasOwn(hints,type)?[hints[type]]:[]}
const measures=[
['Рост','Встань без обуви спиной к стене. Измерь расстояние от пола до макушки.'],
['Обхват груди','Проведи ленту через самые выступающие точки груди и горизонтально по спине.'],
['Обхват талии','Обвяжи талию тонкой резинкой. Наклонись в сторону и выпрямись. Измерь по линии, где легла резинка.'],
['Обхват бёдер','Измерь по самой широкой части бёдер и ягодиц.'],
['Верхний обхват бёдер','Проведи ленту по верхней части бёдер на уровне выступов тазовых костей, выше самого широкого места. Эта мерка уточняет пропорции.']]
const questions=[
['Что заметнее на фото в полный рост?','Длинная линия сверху вниз','Линия огибает грудь и бёдра, возвращаясь к талии'],
['Как на тебе сидит прямое платье из мягкой ткани подходящего размера?','Свободно падает вниз','Спереди или по бокам поднимается, нужны вытачки'],
['В каком жакете из похожей ткани меньше заломов?','В прямом удлинённом','В жакете, повторяющем изгибы фигуры'],
['Сравни плечи и бёдра спереди','Плечи заметно шире','Плечи и бёдра примерно равны','Плечи заметно уже'],
['Как сидит рубашка, если по груди она впору?','Тесно в плечах или спине','Плечевые швы сползают на руки','Швы на месте, двигаться удобно','Приходится укорачивать и рукава, и саму рубашку'],
['Что повторяется при примерке жакетов разных марок?','Тесно, когда свожу руки перед собой','Много лишней ткани по бокам и в плечах','Пропорции обычно подходят','Карманы, талия и край рукава оказываются ниже нужного'],
['Какая длина верха чаще подходит к любимым брюкам?','Короткий верх до пояса','До середины бедра','Длинный верх, продолжающий линию брюк'],
['Что замечаешь, когда примеряешь платье?','Нужно убрать лишнюю ткань по талии','Верх требует свободы в спине','Лучше всего сидит узкий прямой крой','Нужна укороченная модель целиком','Обычно подходит стандартный крой'],
['Что важнее всего для хорошей посадки пальто?','Свобода в плечах','Отсутствие лишнего объёма по ширине','Небольшие детали и карманы','Видимый переход от талии к бёдрам','Умеренный объём без крупных акцентов'],
['Какие очертания заметнее у скул и подбородка?','Чёткие углы','Плавная дуга','Сочетаются разные линии'],
['Какая форма заметнее у глаз и бровей без макияжа?','Вытянутые линии','Округлые линии','Есть и прямые, и округлые'],
['Какие серьги на тебе видны, но не перетягивают внимание?','Маленькие','Средние','Крупные']]
const signals=['VC','VC','VC','WBF','WNBP','WNBP','PBN','FWNPB','WNPFB']
const cuts=['Не указано','Удлинённый прямой','Мягкий по фигуре','Свободный в плечах','Умеренный полуприлегающий','Укороченный','Узкий и чёткий']
const profiles={
VN:['Драматик','Удлинённый жакет с узкими лацканами и прямые брюки в тон.','Сравни узкий и широкий лацкан на длинном жакете.',[1,6]],
VF:['Мягкий драматик','Длинное платье с боковой драпировкой или прямые брюки и топ с запахом.','Сравни два длинных платья, одно прямое, другое с драпировкой на талии.',[1,2]],
VW:['Яркий натурал','Длинное свободное пальто с открытым воротом и широкие брюки.','Сравни длинный тренч с регланом и пальто с узким втачным рукавом.',[3,1]],
VB:['Драматический классик','Прямые брюки и слегка удлинённый жакет с ровной линией плеча.','Примерь с теми же брюками обычный и удлинённый на ладонь жакет.',[4,1]],
VP:['Яркий гамин','Короткий жакет с чётким краем, прямые брюки и контрастный пояс.','Сравни короткий и длинный жакеты с одинаковыми брюками.',[5,6]],
CN:['Театральный романтик','Приталенное платье с узким поясом и небольшой асимметричной деталью.','Сравни узкий пояс и широкую драпировку на одном платье.',[2,6]],
CF:['Романтик','Платье с запахом и мягким поясом или блуза с драпировкой и юбка по фигуре.','Примерь модель с запахом и прямое платье из похожей ткани.',[2]],
CW:['Мягкий натурал','Блуза с открытым вырезом, свободой в плечах и мягкой линией талии.','Сравни свободную блузу с мягким поясом и жёсткий приталенный жакет.',[3,2]],
CB:['Мягкий классик','Полуприлегающий жакет с плавными лацканами и расширяющаяся юбка.','Сравни лёгкое приталивание и выраженные сборки у талии.',[4,2]],
CP:['Мягкий гамин','Укороченный жакет с округлым вырезом и юбка с высокой посадкой.','Сравни две мягкие блузы, одну заправь, вторую оставь навыпуск.',[5,2]]}
const lineText={V:'непрерывная линия по длине',C:'крой, повторяющий изгибы',P:'компактный масштаб',W:'свобода в плечах',B:'умеренные пропорции',N:'узкий силуэт',F:'акцент на изгибах талии и бёдер'}
function accessory(a){
const faces=[a[9],a[10]].filter(v=>Number.isInteger(v)&&v>=0&&v<3)
const design=faces.length===2?(faces.every(v=>v===0)?'геометрической формы':faces.every(v=>v===1)?'округлой формы':'с сочетанием дуг и прямых линий'):''
const size=['небольшие','средние по размеру','крупные'][a[11]]
return size||design?'Для сравнения примерь '+(size?size+' ':'')+'серьги '+design+'.':''
}
function assess(a,p=[],choice='',lengths=[]){
const info=proportions(p,lengths)
const codes=signals.map((row,i)=>row[a[i]]||'-')
const count=c=>codes.filter(k=>k===c).length
const extra=accessory(a),none=why=>({style:'',why,extra})
if(count('V')+count('C')<2||codes.slice(3).filter(c=>c!=='-').length<3)return none('Пока мало наблюдений. Нужны два ответа о линии силуэта и хотя бы три о посадке и пропорциях. Можно сохранить только мерки.')
let mains=+p[0]>=168?['V']:count('V')===count('C')?info.long?['V']:info.curve?['C']:['V','C']:[count('V')>count('C')?'V':'C']
const ranked=[...'WNBPF'].map(k=>[k,count(k)]).sort((a,b)=>b[1]-a[1])
const best=ranked[0][1]
if(best<2)return none('Признаки не повторяются. Сравни два жакета одной длины с разной посадкой в плечах, затем уточни ответы.')
let other=ranked.filter(([,v])=>v>=2&&v>=best-1).map(([k])=>k)
if(other.length>1){
 const pref=info.short&&other.includes('P')?'P':info.curve&&other.includes('F')?'F':info.long&&other.includes('N')?'N':''
 if(pref)other=[pref]
}
let candidates=mains.flatMap(m=>other.map(k=>m+k))
if(candidates.length>2)return none('Есть несколько равных сочетаний. Сравни прямое платье и платье с запахом и уточни, в каком ткань лежит ровнее.')
const pair=candidates.length===2
const selected=candidates.includes(choice)?choice:pair?'':candidates[0]
const [m,k]=selected||candidates[0]
let why=(+p[0]>=168?'При росте от 168 см сначала проверяем длину силуэта. ':'')+
(selected?'Важны '+lineText[m]+' и '+lineText[k]+'.':'Есть два близких варианта. Сравни их на примерке или сохрани оба ориентира.')
let evidence=codes.flatMap((c,i)=>(selected?[m,k].includes(c):candidates.some(v=>v.includes(c)))?[questions[i][a[i]+1]]:[])
let style=selected?profiles[selected][0]:candidates.map(k=>profiles[k][0]).join(' / ')
let tip=(selected?profiles[selected][1]:candidates.map(k=>profiles[k][1]).join(' '))+(extra?' '+extra:'')
return personalize({style,why,tip,extra,evidence,candidates,selected,method:'Life OS · линии и посадка',version:2},p,lengths)
}
function displayAssessment(r){
if(r?.version!==2)return ''
if(r.guide)return guideHTML(r)
return `<div class="summaryFit"><small>Стилевой ориентир</small><h3>${esc(r.style)}</h3><p>${esc(r.why)}</p><details><summary>${r.method==='photo'?'Что видно на фото':'Какие ответы повлияли'}</summary><ul>${r.evidence.map(t=>'<li>'+esc(t)+'</li>').join('')}</ul></details><p>${esc(r.tip)}</p><details><summary>Как проверить на примерке</summary>${r.candidates.map(c=>'<p><b>'+profiles[c][0]+'.</b> '+profiles[c][2]+'</p>').join('')}<p>Сделай два фото на одной высоте. Сравни, где ткань лежит ровно, плечи свободны и длина выглядит естественно.</p></details></div>`
}
function lineBonus(item,assessment){
if(assessment?.version!==2||!assessment.style)return 0
const keys=assessment.selected?[assessment.selected]:assessment.candidates
let cut=item.cut??[4,2,3,5,1,1,4,6,2,5,1,3][item.pic]
return Math.max(0,...keys.map(k=>profiles[k]?.[3].includes(cut)?(keys.length===1?4:2):0))
}
function shape([height,b,w,h],u){
if(!(+b&&+w&&+h))return ''
const [B,W,H]=[b,w,h].map(v=>Number(v)/2.54),d=H-B,drop=H-W,top=B-W
if(d>=-1&&d<3.6&&(top>=9||drop>=10))return 'Песочные часы'
if(d>=3.6&&d<10&&drop>=9&&+u&&+u/+w<1.193)return 'Песочные часы с акцентом на бёдрах'
if(d< -1&&d> -10&&top>=9)return 'Песочные часы с акцентом на верхней части фигуры'
if(d>2&&drop>=7&&+u&&+u/+w>=1.193)return 'Выраженный объём в верхней части бёдер'
if(d>=3.6&&drop<9)return 'Треугольник'
if(d<=-3.6&&top<9)return 'Перевёрнутый треугольник'
if(Math.abs(d)<3.6&&top<9&&drop<10)return 'Прямоугольник'
return ''
}
function measureSummary(p,u){
let [height,b,w,h]=p,s=shape(p,u),parts=[]
if(+height)parts.push('Рост '+Number(height)+' см. Сравни длину изделия на модели с длиной любимой вещи.')
if(+w&&+h){let delta=Math.round((h-w)*10)/10
parts.push(delta>0?'Обхват бёдер больше обхвата талии на '+delta.toLocaleString('ru')+' см. При выборе брюк сверь обе мерки с таблицей бренда.':'Для брюк проверь, комфортно ли в поясе сидя.')}
if(+b&&+h&&+b!==+h)parts.push(+b>+h?'При примерке платья проверь свободу по груди.':'При примерке платья проверь свободу по бёдрам.')
if(!s&&+b&&+h&&+w)parts.push(!+u&&h-b>5&&h-w>=17.78?'Верхний обхват бёдер поможет уточнить категорию.':'Мерки не дают однозначной категории.')
if(!parts.length&&!s)return ''
return '<div class="summaryFit"><small>Пропорции по меркам</small>'+(s?'<h3>'+s+'</h3>':'')+'<p>'+parts.join(' ')+'</p></div>'
}
function dnaStep(){
let n=draft.page
let title=['Твои мерки','Линии силуэта','Плечи и пропорции','Крой и посадка','Лицо и украшения','Твой ориентир'][n]
let content=''
if(!n)content=`<p>Введи знакомые мерки в сантиметрах. Неизвестные можно оставить пустыми.</p><details><summary>Как правильно снять мерки</summary><p>Встань прямо в тонкой одежде. Держи ленту горизонтально, без натяжения.</p>${measures.map(([l,t])=>`<p><b>${l}.</b> ${t}</p>`).join('')}<a href="https://simplicity.com/size-charts/" target="_blank" rel="noopener">Памятка Simplicity</a></details>
<div class="sizes">${measures.map(([label],i)=>`<label>${label}<span><input id="p${i}" type="number" step="0.1" min="1" max="300" inputmode="decimal" value="${esc(i===4?draft.upper:draft.params[i]||'')}" placeholder="—"><small>см</small></span></label>`).join('')}</div>
${lengthForm()}<label>Что хочется подчеркнуть?<input id="p5" maxlength="120" placeholder="Например, талию" value="${esc(draft.params[5]||'')}"></label><small>Мерки и ответы сохранятся в профиле после подтверждения.</small>`
else if(n<5){
let instructions=['','Посмотри на фото в полный рост. Снимай прямо, с уровня груди, без наклона камеры. Загружать фото не нужно.','Сравни несколько рубашек или жакетов твоего размера. Один неудачный крой может сбить с толку.','Вспомни вещи, которые хорошо сидят. Если сомневаешься, ответ можно пропустить.','Эти ответы помогут подобрать форму и размер украшений. На типаж фигуры они не влияют.']
content=`<p>${instructions[n]}</p>${questions.slice((n-1)*3,n*3).map(([title,...opts],j)=>{
let i=(n-1)*3+j
return `<fieldset><legend>${title}</legend>${[...opts,'Сложно сказать'].map((t,v)=>`<label><input type="radio" name="q${i}" value="${v}" ${draft.answers[i]===v?'checked':''}>${t}</label>`).join('')}</fieldset>`}).join('')}`
}else{
let r=assess(draft.answers,draft.params,draft.choice,draft.lengths)
content=`<div id="previewType">${displayAssessment(r)||'<p>'+esc(r.why)+'</p><p>'+esc(r.extra)+'</p>'}</div>`
if(r.candidates?.length===2)content+=`<fieldset><legend>Какой вариант лучше сидит на тебе?</legend>${r.candidates.map(k=>`<label><input type="radio" name="compare" value="${k}" ${r.selected===k?'checked':''}>${stylesGuide[k][0]} · ${lineText[k[1]]}, ${lineText[k[0]]}</label>`).join('')}<label><input type="radio" name="compare" value="" ${!r.selected?'checked':''}>Пока оставлю оба</label></fieldset>`
content+=measureSummary(draft.params,draft.upper)+(!r.style&&draft.params[4]?'<p>Сохраним прежний типаж из профиля.</p>':'')+methodInfo()
}
return `<div id="dna"><div class="row"><small>Опрос · ${n+1} из 6</small><button type="button" id="skip">Пропустить</button></div><h1>${title}</h1>${content}<small>«Пропустить» завершит знакомство без сохранения изменений в опросе.</small></div>`
}
function readParams(){
if(!draft.page){for(let i of [0,1,2,3,5])draft.params[i]=$('#p'+i).value.trim();draft.upper=$('#p4').value}
document.querySelectorAll('#dna input[name^=q]:checked').forEach(x=>draft.answers[+x.name.slice(1)]=+x.value)
}
function mountDNA(){
$('#next').textContent=draft.page===5?db.person?'Сохранить':'Создать профиль':draft.page===4?'К результату':'Дальше'

$('#skip').onclick=()=>{draft.skip=true;$('.intro').noValidate=true;$('.intro').requestSubmit()}
document.querySelectorAll('#dna input[name=compare]').forEach(x=>x.onchange=()=>{draft.choice=x.value;$('#previewType').innerHTML=displayAssessment(assess(draft.answers,draft.params,draft.choice,draft.lengths))})
document.querySelectorAll('#dna input:not([name=compare])').forEach(x=>x.oninput=()=>draft.choice='')
}
function methodInfo(){return `<details class="method"><summary>Как получен результат</summary><p>Life OS использует собственную анкету по мотивам <a href="https://kibbe.ru/test" target="_blank" rel="noopener">kibbe.ru</a> и <a href="https://style.me.uk/kibbe-personal-line-guide/" target="_blank" rel="noopener">описания линий Кибби</a>.</p><p>Первые три ответа помогают различить прямую и плавную линии. От 168 см сначала рассматриваем вертикаль. Затем ищем повторяющийся признак в шести вопросах о посадке. При близких ответах учитываем соотношение обхватов груди, талии и бёдер и соотношение длин ног и корпуса. Если остаются два варианта, предлагаем их сравнить. Черты лица влияют только на украшения.</p><p>Пропорции рассчитываем отдельно по правилам <a href="https://www.calculator.net/body-type-calculator.html" target="_blank" rel="noopener">Body Type Calculator</a>. Перепроверь мерки при пограничном результате. Анкета даёт ориентир для примерки, у неё нет подтверждённой точности.</p></details>`}

const stylesGuide={
 CP:['Гамин-романтик','Короткие вещи подчёркивают талию, а округлые детали смягчают образ.','Кардиган до пояса, небольшие круглые пуговицы и серьги-капли.','Юбка слегка расширяется от талии. У платья ищи шов на талии и мягкие складки.','Короткий жакет, заправленный топ, прямые джинсы и балетки.'],
 VP:['Гамин-драматик','Чёткие края и небольшие контрасты добавят выразительности.','Короткая куртка с графичным воротником и миниатюрная сумка жёсткой формы.','Прямая юбка с разрезом или платье с контрастной отделкой у выреза.','Короткий блейзер, белая футболка, брюки со стрелками и лоферы.'],
 CF:['Романтик','Мягкая ткань и сборки на талии повторяют изгибы фигуры.','Блуза с запахом и небольшие серьги округлой формы.','Платье с мягким поясом или юбка по косой, которая свободно движется при ходьбе.','Трикотажный топ с вырезом сердечком, струящаяся юбка и туфли с округлым носом.'],
 CN:['Романтик-драматик','Мягкий объём у талии сочетается с одной острой деталью.','Приталенный топ с асимметричным вырезом и тонкие серьги-подвески.','Платье с боковыми складками или узкая юбка с разрезом.','Блуза с запахом, юбка-карандаш, остроносые туфли и маленькая сумка.'],
 CW:['Натурал-романтик','Оставь свободу в плечах и мягко обозначь талию.','Свободная блуза с открытым воротом и фактурная сумка.','Платье-рубашка с поясом или юбка с мягкими складками.','Рубашка с закатанными рукавами, джинсы слегка клёш и замшевые ботильоны.'],
 VW:['Натурал-драматик','Свободные плечи и длинные вещи создают выразительный силуэт.','Жакет без жёстких подплечников, открытый ворот и крупный браслет.','Длинная юбка с разрезом или свободное платье с вертикальным рядом пуговиц.','Расстёгнутый тренч, простой топ, широкие брюки в тон и кеды.'],
 CB:['Классик-романтик','Лёгкое приталивание и плавные края подчеркнут пропорции.','Жакет по фигуре с округлыми лацканами и небольшие серьги с жемчугом.','Юбка с небольшим расширением книзу или платье с мягким поясом.','Тонкий джемпер, юбка миди, сумка с короткими ручками и туфли.'],
 VB:['Классик-драматик','Аккуратная посадка и чёткие края собирают образ.','Однобортный жакет с узкими лацканами и прямоугольная сумка.','Прямая юбка с разрезом сзади или платье-футляр с V-вырезом.','Белая рубашка, прямые брюки со стрелками, кожаный ремень и лоферы.'],
 VN:['Драматик','Непрерывный цвет и вытянутые детали подчёркивают длину силуэта.','Прямой жакет с острыми лацканами и длинные серьги.','Платье-колонна или прямая длинная юбка с высоким разрезом.','Топ и брюки одного оттенка, распахнутое пальто и остроносые ботильоны.'],
 VF:['Драматик-романтик','Удлинённые вещи с мягкими складками выделяют талию.','Блуза с объёмным воротом и заметные серьги-капли.','Длинное платье с запахом или юбка со сборкой на одном боку.','Топ с драпировкой, брюки палаццо в тон, длинное пальто и туфли.']
}
function proportions(p,lengths=[],ratio=0){
 const [height,b,w,h]=p.slice(0,4).map(Number),[leg,body]=lengths.map(Number)
 const rel=leg&&body?leg/body:ratio
 const short=rel>0&&rel<1.09,long=rel>1.28
 const curve=w&&h?w/h<.78||(b>0&&w/b<.76&&w/h<.84):w&&b?w/b<.76:null
 const compact=(height>0&&height<=164&&!long)||(!height&&short)
 const vertical=height>=168||long
 const notes=[],tips=[]
 if(rel){
 notes.push((leg&&body?'По меркам':'По отметкам на фото')+' ноги составляют около '+Math.round(100*rel/(1+rel))+'% расстояния от плеч до пола.')
 tips.push(short?'Чтобы визуально удлинить ноги, примерь брюки с высокой посадкой до верха обуви. Заправь топ и выбери обувь в тон брюкам.':long?'Чтобы дать больше места верху, попробуй среднюю посадку и джемпер до косточек таза. Сравни его с заправленным топом.':'Попробуй пояс на естественной талии. Сравни верх до пояса и на ладонь ниже.')
 }else notes.push('Длина ног и корпуса пока не учтена.')
 if(height)notes.push('Рост '+height+' см.')
 if(w&&h){
 notes.push('Разница обхватов бёдер и талии — '+Math.round((h-w)*10)/10+' см.')
 tips.push(curve?'Подбирай брюки по бёдрам. Если пояс отстаёт от спины, попробуй модели с вытачками сзади или посадкой Curve.':'Примерь гладкий широкий пояс без сборок. Проверь сидя, что он не давит на талию.')
 }
 if(b&&w)notes.push('Грудь и талия — '+b+' и '+w+' см.')
 if(b&&h)tips.push(h>b+5?'Для платья с прилегающим верхом попробуй свободную юбку, чтобы ткань не натягивалась на бёдрах.':b>h+5?'В рубашке проверь, что между пуговицами нет зазоров. Попробуй модель с вытачками на груди.':'При примерке платья проверь посадку одновременно по груди и бёдрам.')
 return {short,long,compact,vertical,curve,notes,tips,rel}
}
function personalize(r,p,lengths,ratio=0){
 if(!r.style)return r
 const info=proportions(p,lengths,ratio)
 const list=r.selected?[r.selected]:r.candidates
 const style=list.map(k=>stylesGuide[k][0]).join(' / ')
 return {...r,style,guide:true,fit:info.tips,evidence:[...r.evidence,...info.notes],tip:[...list.map(k=>stylesGuide[k][4]),...info.tips].join(' ')}
}
function guideHTML(r){
 const keys=r.selected?[r.selected]:r.candidates
 return '<div class="summaryFit"><small>Твой ориентир · Life OS</small>'+keys.map((k,i)=>{
 const [name,meaning,top,skirt,look]=stylesGuide[k]
 return `<section class="fitGuide">${i?'<small>Ещё один вариант</small>':''}<h3>${name}</h3><small>${profiles[k][0]}</small><p>${meaning}</p><p><b>Верх и детали</b> ${top}</p><p><b>Платья и юбки</b> ${skirt}</p><div class="outfitIdea"><b>Готовый образ</b><p>${look}</p></div></section>`
 }).join('')+(r.fit.length?'<h3>С учётом твоих пропорций</h3>'+r.fit.map(x=>'<p>'+esc(x)+'</p>').join(''):'')+(r.extra?'<p>'+esc(r.extra)+'</p>':'')+'<details><summary>Почему такой вариант</summary><p>'+esc(r.why)+'</p><ul>'+r.evidence.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><p>Названия сочетаний и правила подбора — версия Life OS. Это идеи для примерки, точный типаж Кибби по меркам установить нельзя.</p></details><details><summary>Как проверить на себе</summary>'+keys.map(k=>'<p>'+profiles[k][2]+'</p>').join('')+'</details></div>'
}
function lengthForm(photo=false){
 return `<details id="moreFit" ${photo?'':'open'}><summary>${photo?'Уточнить мерки · по желанию':'Длина ног и корпуса · по желанию'}</summary><p>Без обуви измерь ногу от места соединения штанин по внутренней стороне до пола. Для корпуса измерь расстояние по вертикали от плеча до уровня соединения штанин. Удобно отметить обе высоты у стены.</p><div class="sizes">${[...(photo?measures.slice(0,4).map(x=>x[0]):[]),'Нога','Корпус'].map((l,i)=>{
 const j=photo?i:i+4
 return `<label>${l}<span><input id="len${j}" type="number" step="0.1" min="1" max="300" inputmode="decimal" placeholder="—" value="${esc((j<4?draft.params[j]:draft.lengths[j-4])||'')}"><small>см</small></span></label>`
 }).join('')}</div><p>Для сравнения нужны обе длины. Если указать их, они заменят оценку по фото.</p><small role="alert" id="lenError"></small></details>`
}
function readLengths(){
 if(!$('#len4'))return true
 const fields=Array.from(document.querySelectorAll('#moreFit input'))
 const error=t=>{$('#moreFit').open=true;$('#lenError').textContent=t;return false}
 if(fields.some(x=>!x.validity.valid))return error('Проверь значения в сантиметрах.')
 const a=$('#len4').value,b=$('#len5').value,height=+($('#len0')||$('#p0')).value
 if(!!a!==!!b)return error('Дополни вторую длину или очисти обе.')
 if(a&&(+a/+b<.55||+a/+b>2||height&&(+a + +b>=height||+a + +b<height*.6)))return error('Проверь длины. Вместе они должны давать расстояние от плеч до пола, меньше роста.')
 draft.lengths=[a,b]
 if($('#len0'))for(let i=0;i<4;i++)draft.params[i]=$('#len'+i).value
 $('#lenError').textContent=''
 return true
}
