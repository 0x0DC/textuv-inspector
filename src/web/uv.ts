import {kinds,cluster,type Kind,type Analysis} from '../core/analyze'
import {marker} from '../core/unicode'
import type {TextDocument} from '../core/document'
import {el,node,codeOf} from './dom'
import {t,count} from './language'
import {labels,btn} from './frame'
import {inspect} from './inspector'

const size=420
type Spaces='none'|'all'|'leading'|'trailing'|'repeated'
export function showUV(doc:TextDocument, data:Analysis, initial:Kind|null, onSelect:()=>void){
  const toolbar=el('#uv-tools'),view=el('#projection'),aside=el('#inspector')
  const {text}=doc,{starts,hits}=data
  let filter=initial, spaces:Spaces='none'
  let pos=-1, cursor=Math.max(0,cluster(starts,doc.rawIndex(doc.selection.start)))
  let page=Math.floor(cursor/size)
  const pages=Math.max(1,Math.ceil((starts.length-1)/size))
  toolbar.hidden=false
  toolbar.innerHTML=`<span class="readonly">${t('Ordine logico · sola lettura','Logical order · read only')}</span>
  <select id="category" aria-label="${t('Categoria','Category')}"><option value="">${t('Tutti','All')}</option>${kinds.map(k=>`<option value="${k}">${labels()[k]}</option>`).join('')}</select>
  <select id="sp" aria-label="${t('Spazi comuni','Ordinary spaces')}">
    <option value="none">${t('Nascondi SP','Hide SP')}</option><option value="all">${t('Mostra SP','Show SP')}</option>
    <option value="leading">${t('SP iniziali','Leading SP')}</option><option value="trailing">${t('SP finali','Trailing SP')}</option>
    <option value="repeated">${t('SP ripetuti','Repeated SP')}</option></select>
  <div class="grow"></div>
  <span id="paging">${btn('prevpage','up',t('Pagina precedente','Previous page'))}<span id="pagenum"></span>${btn('nextpage','down',t('Pagina successiva','Next page'))}</span>
  <span class="navset">${btn('prev','up',t('Rilevamento precedente','Previous finding'))}<b id="match"></b>${btn('next','down',t('Rilevamento successivo','Next finding'))}</span>`
  el('#paging').hidden=pages===1
  let list:number[]=[], common=new Set<number>()
  const cat=el<HTMLSelectElement>('#category')
  cat.value=filter||''
  const controls=()=>{
    el('#pagenum').textContent=t('Pag. ','Page ')+(page+1)+' / '+pages
    el('#match').textContent=count(list.indexOf(pos)+1)+' / '+count(list.length)
    for(const id of ['#prev','#next']) el<HTMLButtonElement>(id).disabled=!list.length
    el<HTMLButtonElement>('#prevpage').disabled=page===0
    el<HTMLButtonElement>('#nextpage').disabled=page+1>=pages
  }
  function close(){
    pos=-1
    aside.hidden=true
    aside.replaceChildren()
    const active=view.querySelector('[aria-pressed=true]')
    active?.removeAttribute('aria-pressed')
    controls()
  }
  function choose(raw:number, focus=false){
    if(raw<0 || raw>=text.length)return
    pos=raw
    cursor=cluster(starts,pos)
    const nextPage=Math.floor(cursor/size)
    if(page!==nextPage){page=nextPage;paint()}
    const prev=view.querySelector<HTMLElement>('[tabindex="0"]')
    if(prev) prev.tabIndex=-1
    view.querySelector('[aria-pressed=true]')?.removeAttribute('aria-pressed')
    const current=el<HTMLButtonElement>('#c'+cursor,view)
    current.setAttribute('aria-pressed','true')
    current.tabIndex=0
    doc.select(doc.viewIndex(starts[cursor]),doc.viewIndex(starts[cursor+1]))
    onSelect()
    aside.hidden=false
    inspect(aside,doc,data,pos,choose,()=>{close();current.focus()})
    controls()
    if(focus) current.focus({preventScroll:true})
    current.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function paint(){
    const frag=document.createDocumentFragment()
    for(let i=page*size;i<Math.min(starts.length-1,(page+1)*size);i++){
      const index=starts[i], s=text.slice(index,starts[i+1])
      const key=node('button','cluster')
      key.id='c'+i
      key.tabIndex=i===cursor?0:-1
      const natural=node('bdi','glyph')
      const tags:HTMLElement[]=[]
      let j=index,point=index,visible=false
      const group=s==='\r\n'
      let raw='', name=''
      for(const char of s){
        const cp=char.codePointAt(0)!
        const mark=marker(cp)
        if(!mark||cp===32&&!common.has(j))visible=true
        if(!mark||mark.kind==='hidden'||mark.kind==='space') raw+=char
        if(mark && (cp!==32||common.has(j)) && (!group||j===index)){
          if(tags.length===0) point=j
          if(tags.length<6){
            const label=group?'CRLF':mark.label
            const tag=node('span','tag '+mark.kind+(filter&&mark.kind!==filter?' dim':''),label)
            tags.push(tag)
            name+=' '+label+' '+codeOf(cp)
          }
        }
        j+=char.length
      }
      if(visible){natural.textContent=raw;key.append(natural)}
      if(!tags.length&&!s.trim()) key.setAttribute('aria-label',t('Spazio ','Space ')+codeOf(s.codePointAt(0)!))
      if(tags.length){
        key.append(...tags)
        key.setAttribute('aria-label',t('Indicatore','Marker')+name)
      }
      key.onclick=()=>choose(point)
      key.onkeydown=(e)=>{
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){
          e.preventDefault()
          go(e.key==='ArrowDown'?1:-1,true)
        }else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
          e.preventDefault()
          const k=i+(e.key==='ArrowRight'?1:-1)
          if(k>=0&&k<starts.length-1) choose(starts[k],true)
        }
      }
      frag.append(key)
      if(/[\r\n]/.test(s))frag.append(node('br'))
    }
    view.replaceChildren(frag)
    view.scrollTop=0
    controls()
  }
  function go(dir:number,focus=false){
    const from=list.indexOf(pos)
    if(list.length)choose(list[from<0?(dir>0?0:list.length-1):(from+dir+list.length)%list.length],focus)
  }
  function refresh(start:boolean){
    close()
    common=new Set(spaces==='none'?[]:data.spaces[spaces])
    list=(filter?[...hits[filter]]:kinds.flatMap(k=>hits[k]))
    if(!filter||filter==='space')list=list.concat([...common])
    list.sort((a,b)=>a-b)
    paint()
    if(start&&list.length)go(1)
    else view.querySelector<HTMLElement>('[tabindex="0"]')?.scrollIntoView({block:'nearest'})
  }
  cat.onchange=()=>{filter=(cat.value||null) as Kind|null;refresh(true)}
  el('#sp').onchange=e=>{
    spaces=(e.target as HTMLSelectElement).value as Spaces
    if(spaces!=='none'&&filter){filter='space';cat.value='space'}
    refresh(true)
  }
  for(const [id,d] of [['prev',-1],['next',1]] as const){
    el('#'+id).onclick=()=>go(d)
    el('#'+id+'page').onclick=()=>{close();page+=d;cursor=page*size;paint()}
  }
  refresh(initial!==null)
  view.onkeydown=e=>{
    if(e.target!==view)return
    if(e.key==='Enter'||e.key==='ArrowRight'){
      e.preventDefault()
      if(starts.length>1) choose(starts[cursor],true)
    }
  }
}
