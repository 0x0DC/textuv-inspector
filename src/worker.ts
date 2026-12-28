import { analyze } from './core/analyze'
import { compare } from './core/compare'
import { clean } from './core/clean'
self.onmessage=({data})=>{
  const {job,a,b,x,y}=data
  try{
    const result=job==='analyze'?analyze(a):job==='compare'?compare(a,b,x,y):clean(a,b)
    self.postMessage({result})
  }catch{self.postMessage({failed:true})}
}
