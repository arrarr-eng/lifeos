// Estimate visible widths only. Each row is compared to the wall on both sides.
function outline(data,w,h){
 const bands=[], margin=Math.floor(w*.06)
 for(let y=0;y<h;y++){
  const rgb=x=>4*(y*w+x)
  const wall=x=>[0,1,2].map(k=>{
   let sum=0
   for(let j=x;j<x+margin;j++)sum+=data[rgb(j)+k]
   return sum/margin
  })
  const a=wall(0),b=wall(w-margin)
  let runs=[],start=-1,last=-1
  for(let x=margin;x<w-margin;x++){
   let distance=0
   for(let k=0;k<3;k++)distance+=Math.abs(data[rgb(x)+k]-a[k]-(b[k]-a[k])*x/w)
   if(distance>92){
    if(start<0)start=x
    last=x
   }
   if(start>=0&&(x-last>Math.max(2,w*.009)||x===w-margin-1)){
    if(last-start>w*.025)runs.push([start,last,y])
    start=-1
   }
  }
  bands.push(runs)
 }
 const mid=r=> (r[0]+r[1])/2,span=r=>r[1]-r[0]
 const rows=bands.flat().filter(r=>Math.abs(mid(r)-w/2)<w*.19&&span(r)<w*.79)
 if(rows.length<h*.36)return null
 const top=rows[0][2],bottom=rows.at(-1)[2],len=bottom-top
 if(top<h*.01||bottom>h*.99||len<h*.58)return null
 function pick(low,high,q){
  const rr=rows.filter(r=>r[2]>=top+low*len&&r[2]<=top+high*len&&span(r)>len*(low<.1?.055:.09)&&span(r)<len*.34&&Math.abs(mid(r)-w/2)<w*.125)
  if(rr.length<(high-low)*len*.6)return null
  return rr.sort((a,b)=>span(a)-span(b))[Math.floor(q*rr.length)]
 }
 const head=pick(.035,.115,.5),shoulders=pick(.165,.205,.5),waist=pick(.34,.44,.18),hips=pick(.48,.57,.72)
 if(!head||!shoulders||!waist||!hips||span(head)>span(shoulders)*.82)return null
 const set=[shoulders,waist,hips]
 if(set.some(r=>Math.abs(mid(r)-mid(waist))>len*.05)||!validWidths(set))return null
 return set
}
function validWidths(rows){
 const [a,b,c]=rows.map(r=>r[1]-r[0])
 return a>0&&c>0&&a/c>.6&&a/c<1.65&&b/c>.4&&b/c<1.25&&b/a>.38&&b/a<1.3
}
function fromPhoto(rows,p=[],lengths=[],ratio=0){
 const [s,t,h]=rows.map(r=>r[1]-r[0])
 const info=proportions(p,lengths,ratio)
 const upper=s>h*1.12,lower=h>s*1.12
 const defined=info.curve??(t<Math.min(s,h)*.82)
 const narrow=s<h*.92
 let key
 if(info.vertical)key=upper?'VW':defined?'VF':narrow?'VN':'VB'
 else if(info.compact&&(info.short||!upper))key=defined?'CP':'VP'
 else if(upper)key=defined?'CW':'VW'
 else if(defined)key=lower?'CF':narrow?'CN':t/h<.71?'CF':'CB'
 else key=lower?'VN':'VB'
 const evidence=[upper?'Плечи выглядят шире бёдер.':lower?'Бёдра выглядят шире плеч.':'Плечи и бёдра выглядят примерно одной ширины.',defined?'Выбрали акцент на талии.':'Предлагаем более прямую посадку.']
 const candidates=info.rel||+p[0]?[key]:[key,defined?(key==='CF'?'CB':'CF'):(key==='VB'?'VP':'VB')]
 const why=(info.vertical?'Рост или длина ног подсказывают попробовать вытянутый силуэт. ':info.compact?'Предлагаем сравнить короткий верх с удлинённым. ':'Ориентируемся на соотношение плеч, талии и бёдер. ')+(info.curve===null?'Талию оценили по фото.':'Для акцента на талии сравнили введённые обхваты.')
 return personalize({version:2,method:'photo',style:profiles[key][0],candidates,selected:candidates.length===1?key:'',evidence,why,extra:''},p,lengths,ratio)
}
function photoStep(){
 draft.photoResult=null
 return `<div id="dna"><div class="row"><small>Личный стиль</small><button type="button" id="skip">Пропустить</button></div>
 <div id="photoWork"><h1>Типаж по фото</h1><p>Подберу образ под твои пропорции. На фото можно отметить длину ног и корпуса.</p>
 <div class="photoNote"><b>Одно фото в полный рост</b><p>Встань без обуви в брюках или легинсах лицом к камере по центру кадра, отведи руки немного в стороны. Оставь место над головой и под стопами.</p><small>Лучше всего подойдёт одежда по фигуре на контрастном однотонном фоне. Держи камеру ровно на уровне груди.</small></div></div>
 <input hidden type="file" id="localPhoto" accept="image/*"><button class="primary" type="button" id="pickPhoto">Выбрать фото</button>
 <small id="privacy">Снимок остаётся на устройстве. После подтверждения сохраним выводы, рекомендации и введённые мерки. Это примерная оценка по силуэту.</small>
 <button type="button" id="manualQuiz">Ввести мерки и пройти опрос</button></div>`
}
function mountPhoto(){
 const input=$('#localPhoto'),pick=$('#pickPhoto'),next=$('#next'),area=$('#photoWork')
 next.hidden=true
 $('#skip').onclick=()=>{draft.skip=true;$('.intro').requestSubmit()}
 $('#manualQuiz').onclick=()=>{draft.quiz=true;draft.photoResult=null;step(2)}
 pick.onclick=()=>input.click()
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  input.value=''
  draft.photoResult=null
  next.hidden=true
  pick.disabled=true
  area.textContent='Проверяю снимок…'
  const url=URL.createObjectURL(file)
  try{
   if(file.size>30000000||file.type.includes('svg'))throw Error()
   const img=new Image()
   img.src=url
   await img.decode()
   if(!area.isConnected)return
   const scale=Math.min(1,900/img.naturalHeight,900/img.naturalWidth)
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
   const w=canvas.width=Math.round(img.naturalWidth*scale),h=canvas.height=Math.round(img.naturalHeight*scale)
   if(w<120||h<240)throw Error()
   canvas.id='portraitCanvas'
   ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h)
   const pixels=ctx.getImageData(0,0,w,h)
   let rows=outline(pixels.data,w,h),points=[],levels=null
   area.innerHTML='<h2>Проверь отметки</h2><p id="markHelp" aria-live="polite"></p><div id="canvasBox"></div><div class="row"><button id="resetMarks" type="button">Отметить самой</button><button type="button" id="confirmMarks" class="primary">Всё верно</button></div><div id="photoAdvice"></div>'
   $('#canvasBox').append(canvas)
   const help=$('#markHelp'),reset=$('#resetMarks'),confirm=$('#confirmMarks'),result=$('#photoAdvice')
   function paint(){
    ctx.putImageData(pixels,0,0)
    const unit=w/(canvas.clientWidth||300)
    ctx.lineCap='round'
    for(const [a,b,y] of rows||[]){
     for(const [color,width] of [['#542339',4],['#fff',2]]){
      ctx.strokeStyle=color;ctx.lineWidth=width*unit;ctx.beginPath();ctx.moveTo(a,y);ctx.lineTo(b,y);ctx.stroke()
     }
     for(const x of [a,b]){
      ctx.fillStyle='#bc5276';ctx.beginPath();ctx.arc(x,y,5*unit,0,7);ctx.fill();ctx.stroke()
     }
    }
    const ready=rows?.length===3&&points.length!==5
    confirm.hidden=!ready
    reset.hidden=!ready&&!points.length
    reset.textContent=ready?'Отметить самой':'Сначала'
    canvas.style.cursor=ready?'default':'crosshair'
    help.textContent=ready?'Белые отрезки должны совпадать с шириной плеч, талии и бёдер. Руки в ширину талии и бёдер не включай.':(!points.length?'Не удалось проверить контур автоматически. Выбери другое фото или поставь 6 точек. ':'')+'Коснись '+['левого края плеч на снимке','правого края плеч','левого края талии','правого края талии','левого края бёдер в самой широкой части','правого края бёдер'][points.length]+' ('+(points.length+1)+' из 6).'
   }
   reset.onclick=()=>{rows=[];points=[];paint();help.textContent='Коснись левого края плеч на снимке (1 из 6).'}
   canvas.onclick=e=>{
    const box=canvas.getBoundingClientRect(),x=(e.clientX-box.left)*w/box.width,y=(e.clientY-box.top)*h/box.height
    if(levels){
     if(levels.length===2)return
     if(!levels.length&&y<=rows[1][2]||levels.length&&y<=levels[0]+h*.15){help.textContent='Коснись чуть ниже. '+(levels.length?'Нужен уровень пола у стоп.':'Нужно место соединения штанин.');return}
     if(levels.length){
      const ratio=(y-levels[0])/(levels[0]-rows[0][2])
      if(ratio<.55||ratio>2){help.textContent='Проверь точки. Нажми «Заново» или введи длины в мерках.';return}
     }
     levels.push(y)
     ctx.beginPath();ctx.moveTo(w*.14,y);ctx.lineTo(w*.86,y);ctx.strokeStyle='#ffb4ca';ctx.lineWidth=4*w/canvas.clientWidth;ctx.stroke()
     help.textContent=levels.length===1?'2 из 2 · Коснись пола у стоп.':'Проверь розовые линии. Верхняя проходит там, где сходятся штанины, нижняя — у пола.'
     if(levels.length===2)confirm.textContent='Показать результат'
     return
    }
    if(rows?.length===3&&points.length!==5)return
    const prev=points.at(-1)
    if(points.length%2&&x<=prev[0]+w*.04){help.textContent='Выбери правый край на фото, правее первой точки.';return}
    if(points.length&&!(points.length%2)&&y<=prev[1]+h*.02){help.textContent='Следующая отметка должна быть ниже предыдущей.';return}
    points.push([x,y])
    rows=[]
    for(let i=0;i<points.length;i+=2)rows.push([points[i][0],points[i+1]?.[0]??points[i][0],points[i][1]])
    paint()
    if(points.length===6&&!validWidths(rows)){confirm.hidden=true;help.textContent='Проверь края плеч, талии и бёдер. Попробуй отметить их ещё раз или смени фото.'}
   }
   confirm.onclick=()=>{
    if(rows?.length!==3||!validWidths(rows))return
    if(!levels){
     levels=[]
     canvas.style.cursor='crosshair'
     help.textContent='1 из 2 · Коснись места, где сходятся штанины. Если его не видно, можно продолжить без отметок.'
     reset.textContent='Заново'
     reset.onclick=()=>{levels=[];paint();canvas.style.cursor='crosshair';reset.textContent='Заново';confirm.textContent='Без отметок';help.textContent='1 из 2 · Коснись места, где сходятся штанины.'}
     confirm.textContent='Без отметок'
     result.innerHTML=lengthForm(true)
     result.after(confirm.parentElement)
     result.querySelector('details').addEventListener('input',()=>{confirm.textContent='Показать результат'})
     if(draft.lengths[0]){result.querySelector('summary').textContent='Мерки из профиля · изменить';help.textContent='Использую длины из профиля. Чтобы заменить их отметками, очисти обе длины.';confirm.textContent='Показать результат'}
     return
    }
    if(!readLengths())return
    const ratio=levels.length===2?(levels[1]-levels[0])/(levels[0]-rows[0][2]):0
    draft.photoResult=fromPhoto(rows,draft.params,draft.lengths,ratio)
    area.innerHTML='<h1>Как подчеркнуть фигуру</h1>'+displayAssessment(draft.photoResult)+measureSummary(draft.params,draft.upper)
    next.hidden=false
    next.textContent=db.person?'Сохранить результат':'Создать профиль'
    area.scrollIntoView({block:'start'})
   }
   paint()
   pick.textContent='Выбрать другое фото'
   area.scrollIntoView({block:'start'})
  }catch{area.textContent='Не получилось открыть фото. Попробуй другой снимок в полный рост в формате JPEG или PNG до 30 МБ.'}
  finally{URL.revokeObjectURL(url);pick.disabled=false}
 }
}
