import {analyze,type Analysis} from '../core/analyze'
import {compare,type Comparison} from '../core/compare'
import {clean,type CleanOptions,type CleanPreview} from '../core/clean'
import {t} from './language'
import {el,node} from './dom'
type Jobs={
  analyze:[string]
  compare:[string,string,Uint8Array|null,Uint8Array|null]
  clean:[string,CleanOptions]
}
type Results={analyze:Analysis,compare:Comparison,clean:CleanPreview}
const jobs=new Map<string,Worker>()
export const maxUnits=128_000, maxBytes=384_000
export function stop(){
  for(const worker of jobs.values())worker.terminate()
  jobs.clear()
  const bar=el('#progress')
  bar.replaceChildren()
  bar.hidden=true
}
function message(value:string,ctrl:string,action:()=>void){
  const button=node('button','outline',ctrl)
  button.onclick=action
  const bar=el('#progress')
  bar.hidden=false
  bar.replaceChildren(node('span','',value),button)
}
export function run<K extends keyof Jobs>(key:string,job:K,args:Jobs[K],done:(r:Results[K])=>void,retry:()=>void){
  jobs.get(key)?.terminate()
  jobs.delete(key)
  const [a,b,x,y]=args
  const failed=()=>{
    stop()
    message(t('Elaborazione non riuscita. Testi conservati.','Processing failed. Texts retained.'),t('Riprova','Retry'),retry)
  }
  if(a.length+(typeof b==='string'?b.length:0)<=10_000){
    let result:Analysis|Comparison|CleanPreview
    try{
      result=job==='analyze'?analyze(a):job==='clean'?clean(a,b as CleanOptions):compare(a,b as string,x,y)
    }catch{failed();return}
    done(result as Results[K])
    return
  }
  message(t('Analisi in corso…','Analyzing…'),t('Interrompi','Stop'),()=>{
    stop()
    message(t('Calcolo interrotto. Risultati incompleti.','Stopped. Results incomplete.'),t('Riprendi','Resume'),retry)
  })
  let worker:Worker
  try{worker=new Worker(new URL('../worker.ts',import.meta.url),{type:'module'})}catch{failed();return}
  jobs.set(key,worker)
  worker.onerror=(e)=>{e.preventDefault();if(worker===jobs.get(key))failed()}
  worker.onmessage=({data})=>{
    if(worker!==jobs.get(key))return
    if(data.failed){failed();return}
    worker.terminate()
    jobs.delete(key)
    el('#progress').hidden=jobs.size===0
    done(data.result)
  }
  worker.postMessage({job,a,b,x,y})
}
