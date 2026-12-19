// The official Telegram script supplies these values. Validation is server-side.
const tgApp=window.Telegram?.WebApp
const tgInit=tgApp?.initData||''
function telegramHeaders(){return {'X-Telegram-Init-Data':tgInit}}
function initTelegram(){
 if(!tgInit)return
 for(const [method,...args] of [['setHeaderColor','#f3e1e8'],['setBackgroundColor','#f7edef'],['setBottomBarColor','#f7edef'],['expand'],['enableClosingConfirmation'],['ready']]){
  try{tgApp[method]?.(...args)}catch{}
 }
}
function closeTelegram(){
 if(queue||writing){notify('Дождись сохранения изменений.');return}
 if(tgInit)tgApp.close()
}
document.addEventListener('click',event=>{
 const link=event.target.closest('a[href]')
 if(!tgInit||!link)return
 try{
  const url=new URL(link.href,location.href)
  if(url.origin!==location.origin&&['https:','http:'].includes(url.protocol)&&tgApp.openLink){
   event.preventDefault()
   tgApp.openLink(url.href)
  }
 }catch{}
})
initTelegram()
