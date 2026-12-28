export function el<T extends HTMLElement=HTMLElement>(selector:string,root:ParentNode=document):T{
  const node=root.querySelector<T>(selector)
  if(!node) throw new Error('Missing interface element')
  return node
}
export function node<K extends keyof HTMLElementTagNameMap>(tag:K, cls='',value=''){
  const n=document.createElement(tag)
  if(tag==='button')n.tabIndex=0
  if(cls) n.className=cls
  if(value) n.textContent=value
  return n
}
export function download(data:Uint8Array) {
  const blob=new Blob([new Uint8Array(data)],{type:'text/plain;charset=utf-8'})
  const url=URL.createObjectURL(blob)
  const anchor=node('a')
  anchor.download='TextUV.txt'
  anchor.href=url
  anchor.click()
  setTimeout(()=>URL.revokeObjectURL(url),20000)
}
export const hex=(cp:number)=>cp.toString(16).toUpperCase().padStart(4,'0')
export const codeOf=(cp:number)=>'U+'+hex(cp)
