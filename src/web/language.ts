interface Prefs {language:'it'|'en', contrast:boolean, large:boolean, motion:boolean}
const key='textuv.settings'
export let save=false
export const prefs:Prefs={language:navigator.language.toLowerCase().startsWith('it')?'it':'en',contrast:false,large:false,motion:true}
try{
  const json=localStorage.getItem(key)
  if(json){
    const v=JSON.parse(json)
    if(v.language==='it'||v.language==='en') prefs.language=v.language
    for(const k of ['large','contrast','motion'] as const) if(typeof v[k]==='boolean') prefs[k]=v[k]
    save=true
  }
}catch{/* Browser policy may disallow storage. */}
export function configure(remember=save){
  document.documentElement.lang=prefs.language
  document.body.classList.toggle('large',prefs.large)
  document.body.classList.toggle('contrast',prefs.contrast)
  try {
    if(remember) localStorage.setItem(key,JSON.stringify(prefs))
    else if(save) localStorage.removeItem(key)
    save=remember
    return true
  }catch{return false}
}
export const t=(it:string,en:string)=>prefs.language==='it'?it:en
export const count=(n:number|null)=>n===null?'—':n.toLocaleString(prefs.language)
export const ending=(s:string)=>s==='mixed'?t('Misti','Mixed'):s||'—'
