import './style.css'
import {TextDocument} from './core/document'
import {kinds,type Kind,type Analysis} from './core/analyze'
import {el,node,download} from './web/dom'
import {icon} from './web/icons'
import {frame,type Mode} from './web/frame'
import {prefs,configure,t,count,ending} from './web/language'
import {modal,toast,settings,help,privacy,type Action} from './web/dialogs'
import {showSuite} from './web/suite'
import {run,stop,maxUnits,maxBytes} from './web/process'
import {showUV} from './web/uv'
import {initOffline} from './web/offline'
import {renderComparison,setupClean} from './web/results'

const a=new TextDocument(maxUnits), b=new TextDocument(maxUnits)
const sides=[a,b]
const partials=new Set<TextDocument>()
const suffix=(d:TextDocument)=>d===a?'':'B'
const part=<T extends HTMLElement=HTMLElement>(d:TextDocument,id:string)=>el<T>('#'+id+suffix(d))
const editor=(d:TextDocument)=>part<HTMLTextAreaElement>(d,'editor')
let mode:Mode='analyze', uv=false, offline=false, expanded=false
let filter:Kind|null=null, info:Analysis|undefined
let session=0, scroll=0, sample=false, scanned=false
function ready(value:boolean){
  offline=value
  el('#offline').dataset.ready=String(value)
  el('#privacy').title=value?t('Pronto offline','Ready offline'):t('Offline non confermato','Offline not confirmed')
}
function stats(d:TextDocument,data?:Analysis){
  const area=part(d,'stats')
  area.replaceChildren()
  if(!data){area.textContent=t('Statistiche in attesa','Statistics pending');return}
  const entries:[number|null,string][]=[
    data.graphemes===null?[data.points,t('punti di codice','code points')]:[data.graphemes,data.graphemes===1?t('grafema','grapheme'):t('grafemi','graphemes')],
    [data.words,data.words===1?t('parola','word'):t('parole','words')],[data.lines,data.lines===1?t('riga','line'):t('righe','lines')],[data.bytes+(d.bom?3:0),data.bytes===1&&!d.bom?'byte':t('byte','bytes')]
  ]
  for(const [n,label] of entries){
    const span=node('span')
    span.append(node('b','',count(n)),' '+label)
    area.append(span)
  }
  area.append(node('div','grow'),node('span','encoding','UTF-8'+(d.bom?' + BOM':'')),node('span','ending',ending(data.eol)))
  if(data.graphemes===null)area.append(node('span','',t('Grafemi non disponibili','Graphemes unavailable')))
  selectionStats(d)
}
function selectionStats(d:TextDocument){
  const area=part(d,'stats')
  area.querySelector('.selection')?.remove()
  const {start,end}=d.selection
  if(start!==end){
    const bytes=new TextEncoder().encode(d.text.slice(d.rawIndex(start),d.rawIndex(end))).length
    area.append(node('span','selection',t('Selezione ','Selection ')+count(bytes)+' B'))
  }
}
function controls(){
  for(const d of sides){
    const button=(key:string,enabled:boolean)=>part<HTMLButtonElement>(d,key).disabled=!enabled
    button('undo',d.canUndo)
    button('redo',d.canRedo)
    button('restore',d.canRestore)
    button('copy',!!d.text)
    button('download',d.hasContent)
    button('clear',sides.some(x=>x.hasContent))
    const n=part(d,'notice')
    n.hidden=!d.mixedEndings&&!d.bom&&!partials.has(d)
    n.textContent=(partials.has(d)?t('Estratto parziale. ','Partial excerpt. '):'')+(d.bom?t('Firma UTF-8 · 3 byte inclusi. ','UTF-8 BOM · 3 bytes included. '):'')+
      (d.mixedEndings?t('Fine riga misti. Le nuove righe useranno LF.','Mixed line endings. New lines will use LF.'):'')
  }
  el('#empty').hidden=!!a.text||uv||mode!=='analyze'
}
function badges(data?:Analysis){
  el('#total').textContent=data?.total?count(data.total):''
  for(const k of kinds){
    const btn=el<HTMLButtonElement>('#filter-'+k)
    btn.disabled=!data?.hits[k].length
    btn.title=t('Esamina in UV Mode','Inspect in UV Mode')
    el('b',btn).textContent=data?count(data.hits[k].length):'—'
  }
}
function refresh(){
  stop()
  controls()
  info=undefined
  badges()
  el('#results').replaceChildren()
  el('#rules').replaceChildren()
  const pair=mode==='compare'
  for(const d of pair?sides:[a]){
    stats(d)
    run('stats'+suffix(d),'analyze',[d.text],data=>{
      stats(d,data)
      if(d!==a)return
      info=data
      badges(data)
      if(uv)project()
    },refresh)
  }
  if(pair&&(a.hasContent||b.hasContent)){
    run('compare','compare',[a.text,b.text,partials.has(a)?null:a.original,partials.has(b)?null:b.original],r=>renderComparison(el('#results'),r,a,b),refresh)
  }
  if(mode==='clean')setupClean(el('#rules'),a,(options,done)=>{
    run('clean','clean',[a.text,{...options,bom:a.bom}],done,refresh)
  },plan=>{
    if(!plan.canApply)return
    a.clean(plan.text)
    changeMode('analyze')
    toast(t('Pulizia applicata. Puoi annullarla in un passaggio.','Cleaned. You can undo this in one step.'))
  })
}
function sync(d:TextDocument,focus=false){
  const input=editor(d)
  if(input.value!==d.view)input.value=d.view
  if(focus)input.focus({preventScroll:true})
  input.setSelectionRange(d.selection.start,d.selection.end)
}
function project(){
  if(!info)return
  if(!a.text){
    const blank=node('div','uv-empty')
    const back=node('button','outline',t('Torna alla scrittura','Return to editing'))
    back.onclick=()=>toggleUV()
    blank.append(node('p','',t('La vista UV è in sola lettura. Inserisci un testo o apri un TXT.','UV Mode is read-only. Add text or open a TXT file.')),back)
    el('#projection').replaceChildren(blank)
    return
  }
  showUV(a,info,filter,()=>{sync(a);selectionStats(a)})
  if(sample&&!scanned&&prefs.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    scanned=true
    el('#projection').classList.add('scan')
  }
}
function projectionState(){
  el('#uv').setAttribute('aria-pressed',String(uv))
  editor(a).hidden=uv
  el('#projection').hidden=!uv
  el('#uv-tools').hidden=true
  el('#inspector').hidden=true
  for(const id of ['#projection','#uv-tools','#inspector'])el(id).replaceChildren()
  el('#projection').classList.remove('scan')
  el('#projection').onkeydown=null
  el('#paste').toggleAttribute('disabled',uv)
}
function toggleUV(k:Kind|null=null){
  if(!uv)scroll=editor(a).scrollTop
  uv=k!==null||!uv
  filter=k
  projectionState()
  controls()
  if(uv){
    project()
    if(k===null)el('#projection').focus({preventScroll:true})
    else el('#uv-tools').scrollIntoView({block:'nearest'})
  }else{
    sync(a,true)
    editor(a).scrollTop=scroll
  }
}
function changeMode(next:Mode,keepUV=false){
  mode=next
  if(!keepUV){uv=false;filter=null}
  el('main').dataset.mode=mode
  for(const m of ['analyze','compare','clean']){
    const button=el('#'+m)
    if(m===mode)button.setAttribute('aria-current','page')
    else button.removeAttribute('aria-current')
  }
  el('#title').textContent=mode==='analyze'?t('Analizza testo','Analyze text'):mode==='compare'?t('Confronta testi','Compare texts'):t('Pulisci testo','Clean text')
  el('#panelB').hidden=mode!=='compare'
  el('#findings').hidden=mode!=='analyze'
  el('#uv').hidden=mode!=='analyze'
  el('#expand').hidden=mode!=='analyze'
  if(mode!=='analyze')expand(false)
  projectionState()
  sides.forEach(d=>sync(d))
  refresh()
}
function expand(next:boolean){
  expanded=next
  document.body.classList.toggle('expanded',next)
  const button=el('#expand')
  button.title=next?t('Riduci','Collapse'):t('Espandi','Expand')
  button.setAttribute('aria-label',button.title)
  button.innerHTML=icon(next?'shrink':'expand')
}
function changed(d:TextDocument){
  if(d===a){sample=false;if(uv){uv=false;projectionState()}}
  sync(d,true)
  refresh()
}
function saveFile(d:TextDocument){
  const go=()=>{
    try{download(d.bytes())}catch{modal(t('Download bloccato','Download blocked'),t('Il testo contiene un surrogato UTF-16 isolato.','Text contains an isolated UTF-16 surrogate.'))}
  }
  if(!d.bom&&d.text.startsWith('\uFEFF')){
    modal('U+FEFF',t('Il primo carattere di testo potrà essere letto come firma UTF-8 alla riapertura.','The first character may be interpreted as a UTF-8 signature when reopening.'),[[t('Scarica','Download'),go]])
  }else go()
}
function replace(docs:TextDocument[],action:()=>void){
  const occupied=docs.filter(d=>d.hasContent)
  if(!occupied.length){action();return}
  const buttons:Action[]=occupied.map(d=>[t('Scarica TXT ','Download TXT ')+(suffix(d)||'A'),()=>saveFile(d),'outline', true])
  buttons.push([t('Sostituisci','Replace'),action])
  modal(t('Sostituire il testo?','Replace text?'),t('Il nuovo contenuto sostituirà testo e cronologia in ','The new content will replace the text and history in ')+occupied.map(d=>suffix(d)||'A').join(', ')+'.',buttons)
}
function example(i:number){
  const pair=i===1||i===3
  replace(pair?sides:[a],()=>{
    partials.delete(a)
    if(pair)partials.delete(b)
    a.loadExample([
      'co\u200Bdice 👩‍💻', 'caffè', 'Text\u00A0UV  \r\nA\tB\rC\n', 'a', 'ABC \u2067العربية\u2069 123 \u200F'
    ][i])
    if(pair)b.loadExample(i===1?'caffe\u0300':'\u0430')
    sample=i===0
    changeMode(pair?'compare':'analyze')
    if(sample)toast(t('Attiva UV Mode per scoprire cosa si nasconde in “codice”.','Turn on UV Mode to see what’s hidden in “codice”.'))
  })
}
function clear(){
  modal(t('Svuotare tutto?','Clear everything?'),t('Eliminerai entrambi i testi, gli originali, le anteprime e la cronologia. Questa operazione è irreversibile.','Both texts, originals, previews and edit history will be discarded. This cannot be undone.'),
    [[t('Svuota tutto','Clear all'),()=>{
      session++
      partials.clear()
      stop()
      sample=false
      scroll=0
      for(const d of sides){d.clear();part<HTMLInputElement>(d,'file').value=''}
      el('#toast').hidden=true
      el('#toast').textContent=''
      changeMode('analyze')
      editor(a).focus()
    },'danger']])
}

function excerpt(length:number,unit:string,apply:(start:number,end:number)=>void,limit=unit==='byte'?maxBytes:maxUnits){
  const group=node('div','options')
  const fields=[0,Math.min(length,limit,maxUnits)].map((value,i)=>{
    const label=node('label','',i?t('Fine esclusa','End exclusive'):t('Inizio da 0','Start from 0'))
    const n=node('input')
    n.type='number';n.min='0';n.max=String(length);n.value=String(value)
    label.append(n)
    group.append(label)
    return n
  })
  const error=node('p','error')
  group.append(error)
  modal(t('Scegli un estratto','Choose an excerpt'),t('Dimensione ','Size ')+count(length)+' '+unit+t('. Limite provvisorio ','. Provisional limit ')+count(limit)+' '+unit+t('. Verrà usato solo l’intervallo indicato. Evita di dividere caratteri UTF-8 o coppie UTF-16.','. Only the chosen range will be used. Avoid splitting UTF-8 characters or UTF-16 pairs.'),[[t('Usa estratto','Use excerpt'),()=>{
    const [start,end]=fields.map(n=>n.valueAsNumber)
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>length||end-start>limit||start>=end){
      error.textContent=t('Intervallo non valido.','Invalid range.')
      return
    }
    el<HTMLDialogElement>('dialog').close()
    apply(start,end)
  },'primary',true]],group)
}
const invalid=(text:string)=>/[\ud800-\udfff]/u.test(text)
function insert(d:TextDocument,raw:string,partial=false){
  const {start,end}=d.selection
  const next=d.text.length-d.rawIndex(end)+d.rawIndex(start)+raw.length
  if(next>maxUnits){
    const remaining=maxUnits-(next-raw.length)
    if(remaining<=0){
      modal(t('Documento troppo lungo','Document too long'),t('Riduci la selezione da incollare o libera spazio nel documento. Limite di 128.000 unità UTF-16.','Paste less text or free space in the document. Limit of 128,000 UTF-16 units.'))
      return
    }
    excerpt(raw.length,'UTF-16',(l,r)=>insert(d,raw.slice(l,r),true),remaining)
    return
  }
  if(invalid(raw)){toast(t('UTF-16 non valido. Seleziona un intervallo diverso.','Invalid UTF-16. Choose another range.'));return}
  try{d.paste(raw,start,end)}catch{toast(t('Incolla non riuscito.','Paste failed.'));return}
  if(partial)partials.add(d)
  changed(d)
}
async function openFile(d:TextDocument,file:Blob,partial=false){
  if(file.size>maxBytes){
    excerpt(file.size,'byte',(start,end)=>void openFile(d,file.slice(start,end),true))
    return
  }
  const epoch=session,revision=d.revision
  try{
    const bytes=new Uint8Array(await file.arrayBuffer())
    if(epoch!==session||revision!==d.revision)return
    const test=new TextDocument()
    test.loadFile(bytes)
    if(test.text.length>maxUnits){
      excerpt(test.text.length,'UTF-16',(start,end)=>{
        const selected=test.text.slice(start,end)
        if(invalid(selected)){toast(t('Il taglio divide una coppia UTF-16.','The range splits a UTF-16 pair.'));return}
        replace([d],()=>{
          d.loadExample(selected)
          partials.add(d)
          changed(d)
        })
      })
      return
    }
    replace([d],()=>{
      d.loadFile(bytes)
      if(partial)partials.add(d)
      else partials.delete(d)
      if(d===a)sample=false
      changed(d)
      if(partial)toast(t('Estratto caricato. I byte si riferiscono al solo estratto.','Excerpt loaded. Byte positions refer to the excerpt only.'))
    })
  }catch{
    if(epoch===session)modal(t('Impossibile aprire il file','Cannot open file'),t('Scegli un TXT leggibile con codifica UTF-8 valida. Il lavoro corrente è intatto.','Choose a readable, valid UTF-8 TXT. Current work is intact.'))
  }
}
function bindDocument(d:TextDocument){
  const input=editor(d)
  const file=part<HTMLInputElement>(d,'file')
  const zone=part(d,'panel')
  let composing=false, hint: {start:number,end:number,type:string}|undefined
  const select=()=>{
    if(!composing&&d.view===input.value){
      d.select(input.selectionStart,input.selectionEnd)
      selectionStats(d)
    }
  }
  input.addEventListener('select',select)
  input.addEventListener('keyup',select)
  input.addEventListener('click',select)
  input.onblur=select
  input.addEventListener('compositionstart',()=>{
    composing=true
    hint={start:input.selectionStart,end:input.selectionEnd,type:'insertCompositionText'}
  })
  const commit=()=>{
    if(composing)return
    const before=hint
    hint=undefined
    const value=input.value
    if(value===d.view)return
    if(value.length>maxUnits||invalid(value)){
      sync(d)
      toast(t('Modifica non applicata. Controlla la lunghezza e la codifica UTF-16.','Change rejected. Check length and UTF-16 encoding.'))
      return
    }
    try{
      d.edit(value,before?.start,before?.end,before?.type)
    }
    catch(error){
      sync(d)
      if(error instanceof RangeError){
        toast(t('Limite di lunghezza superato.','Length limit reached.'))
        return
      }
      modal(t('Fine riga incerti','Uncertain line endings'),t('La modifica potrebbe cambiare altri separatori. Puoi usare una copia con tutti i fine riga LF.','This edit could affect other line endings. You can use a copy with all LF endings.'),[[t('Usa copia LF','Use LF copy'),()=>{d.clean(value);changed(d)}]])
      return
    }
    if(d===a)sample=false
    d.select(input.selectionStart,input.selectionEnd)
    refresh()
  }
  input.addEventListener('compositionend',()=>{composing=false;commit()})
  input.addEventListener('beforeinput',event=>{
    const e=event as InputEvent
    if(composing||e.isComposing)return
    if(e.inputType==='historyUndo'||e.inputType==='historyRedo'){
      e.preventDefault()
      if(e.inputType==='historyUndo')d.undo();else d.redo()
      changed(d)
    }else hint={start:input.selectionStart,end:input.selectionEnd,type:e.inputType}
  })
  input.oninput=commit
  input.onkeydown=e=>{
    if(composing||input.readOnly||!(e.ctrlKey||e.metaKey))return
    const key=e.key.toLowerCase()
    if(key==='z'||key==='y'){
      e.preventDefault()
      if(key==='y'||e.shiftKey)d.redo();else d.undo()
      changed(d)
    }
  }
  input.oncopy=e=>{
    if(!e.clipboardData||input.selectionStart===input.selectionEnd)return
    e.preventDefault()
    select()
    e.clipboardData.setData('text/plain',d.text.slice(d.rawIndex(d.selection.start),d.rawIndex(d.selection.end)))
  }
  input.onpaste=e=>{
    e.preventDefault()
    if(input.readOnly||!e.clipboardData)return
    select()
    insert(d,e.clipboardData.getData('text/plain'))
  }
  part(d,'paste').onclick=async()=>{
    const epoch=session,revision=d.revision
    try{
      const text=await navigator.clipboard.readText()
      if(epoch===session&&revision===d.revision&&!input.hidden&&!input.readOnly)insert(d,text)
    }catch{
      if(epoch!==session)return
      sync(d,true)
      toast(t('Accesso agli appunti negato. Usa ⌘V, Ctrl+V o Incolla dal menu di sistema.','Clipboard access denied. Use ⌘V, Ctrl+V or Paste in the system menu.'))
    }
  }
  part(d,'copy').onclick=async()=>{
    const {start,end}=d.selection
    const text=start===end?d.text:d.text.slice(d.rawIndex(start),d.rawIndex(end))
    try{
      await navigator.clipboard.writeText(text)
      toast((start===end?t('Testo copiato','Text copied'):t('Selezione copiata','Selection copied'))+' · '+(suffix(d)||'A'))
    }catch{toast(t('Copia negata. Seleziona il testo e usa il comando di sistema.','Copy denied. Select text and use the system command.'))}
  }
  for(const name of ['undo','redo','restore'] as const)part(d,name).onclick=()=>{d[name]();changed(d)}
  part(d,'download').onclick=()=>saveFile(d)
  part(d,'open').onclick=()=>file.click()
  part(d,'clear').onclick=clear
  file.onchange=()=>{
    const f=file.files?.[0]
    file.value=''
    if(f)void openFile(d,f)
  }
  zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')}
  zone.ondragleave=()=>zone.classList.remove('over')
  zone.ondrop=e=>{
    e.preventDefault()
    zone.classList.remove('over')
    const files=e.dataTransfer?.files
    if(files?.length===1)void openFile(d,files[0])
    else if(files?.length)toast(t('Apri un solo TXT alla volta.','Open one TXT at a time.'))
    else if(e.dataTransfer&&!input.readOnly&&!input.hidden)insert(d,e.dataTransfer.getData('text/plain'))
  }
}
function closeMenus(){
  for(const menu of document.querySelectorAll<HTMLElement>('.menu')){
    menu.hidden=true
    menu.previousElementSibling?.setAttribute('aria-expanded','false')
  }
}
function mount(){
  const remembered=sides.map(d=>document.querySelector<HTMLTextAreaElement>('#editor'+suffix(d))?.scrollTop||0)
  configure()
  el('#app').innerHTML=frame()
  ready(offline)
  for(const d of sides)bindDocument(d)
  for(const m of ['analyze','compare','clean'] as const)el('#'+m).onclick=()=>changeMode(m)
  el('#uv').onclick=()=>toggleUV()
  el('#projection').oncopy=e=>{
    if(!uv||!e.clipboardData)return
    e.preventDefault()
    const {start,end}=a.selection
    e.clipboardData.setData('text/plain',start===end?a.text:a.text.slice(a.rawIndex(start),a.rawIndex(end)))
  }
  el('#expand').onclick=()=>expand(!expanded)
  el('#demo').onclick=()=>example(0)
  for(let i=0;i<5;i++)el('#sample'+i).onclick=()=>example(i)
  for(const k of kinds)el('#filter-'+k).onclick=()=>{
    toggleUV(k)
  }
  for(const id of ['language','examples']){
    const button=el('#'+id)
    const menu=button.nextElementSibling as HTMLElement
    button.onclick=e=>{
      e.stopPropagation()
      const open=menu.hidden
      closeMenus()
      menu.hidden=!open
      button.setAttribute('aria-expanded',String(open))
    }
  }
  for(const lang of ['it','en'] as const)el('#'+lang).onclick=()=>{prefs.language=lang;mount()}
  el('#suite').onclick=showSuite
  el('#privacy').onclick=()=>privacy(offline,()=>initOffline(ready))
  el('#settings').onclick=settings
  el('#help').onclick=help
  changeMode(mode,true)
  sides.forEach((d,i)=>{editor(d).scrollTop=remembered[i]})
}
document.addEventListener('click',closeMenus)
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||el<HTMLDialogElement>('dialog').open)return
  const open=document.querySelector<HTMLElement>('[aria-expanded=true]')
  if(open){closeMenus();open.focus()}
  else if(expanded)expand(false)
  else if(uv)toggleUV()
})
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>e.preventDefault())
mount()
initOffline(ready)
