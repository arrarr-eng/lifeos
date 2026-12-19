// Pure wardrobe rules, shared by outfit suggestions, replacement choices and audit.
function planContexts(tasks=[]){
 const patterns=[[/офис|работ|совещан|переговор|презентац|командировк/i,1],[/прогул|парк|поход|экскурс|шопинг|магазин/i,2],[/театр|свидан|ресторан|ужин|вечерин|концерт|бар\b/i,3],[/йог|трениров|фитнес|пилатес|спортзал|бег|растяжк/i,4],[/поездк|перел[её]т|аэропорт|вокзал|путешеств/i,5],[/дома|уборк|домашн/i,6]]
 return [...new Set(tasks.flatMap(t=>patterns.filter(([re])=>re.test(t.title||'')).map(([,id])=>id)))]
}
function garmentContexts(x){return Array.isArray(x.contexts)&&x.contexts.length?x.contexts:[x.ctx||0]}
function coversContext(x,c){const list=garmentContexts(x);return !c||list.includes(0)||list.includes(c)}
function rainRisk(x){return x.rain===1||x.rain!==2&&/замш|нубук/i.test([x.name,...(x.materials||[])].join(' '))}
function eligible(x,t,rain){return x.status!==2&&(!t||(x.seasons?.length?x.seasons.some(s=>[[2,3],[0,2],[1]][t-1]?.includes(s)):!x.temp||x.temp===t))&&!(rain&&rainRisk(x))}
function requiredGaps(xs,t){
 const has=c=>xs.some(x=>x.cat===c)
 return [...(!has(5)?[0,1]:[]),3,...(t===1||t===2?[2]:[])].filter(c=>!has(c))
}
function contextWarnings(xs,plans){
 // Check top/bottom/dress and shoes; accessories are not dress-code requirements.
 return plans.filter(c=>xs.some(x=>[0,1,3,5].includes(x.cat)&&!coversContext(x,c)))
}
function wearStats(item,records={}){
 const dates=Object.keys(records).filter(k=>records[k]?.ids?.includes(item.id)).sort().reverse()
 return {count:dates.length,last:dates[0]||''}
}
function checkDue(item,now){
 return item.status===2?'replace':item.status===1||item.reviewOn&&item.reviewOn<=now?'review':''
}
function mixScore(x,out){
 const accent=out.filter(y=>y.tone&&y.cat!==6)
 if(!x.tone)return 2
 return accent.some(y=>y.tone===x.tone)?3:accent.length>=2?-5:accent.length?-2:1
}
function auditCloset(items,t,rain,plans=[]){
 const ready=items.filter(x=>eligible(x,t,rain))
 const fit=ready.filter(x=>plans.every(c=>coversContext(x,c)))
 const gaps=requiredGaps(fit,t)
 return {gaps,ready,fit}
}
