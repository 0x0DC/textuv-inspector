import {marker} from './unicode-markers'

export const kinds = ['hidden','space','control','bidi'] as const
export type Kind = typeof kinds[number]
export type Analysis = ReturnType<typeof analyze>
const segments = (granularity: 'word'|'grapheme') =>
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('en',{granularity}) : null
const chars = segments('grapheme')
const tokens = segments('word')

/** Raw UTF-16 offsets. Count a CRLF once. Keep ordinary spaces out of special totals. */
export function analyze(text:string) {
  const starts:number[]=[], hits: Record<Kind,number[]>={hidden:[],space:[],control:[],bidi:[]}
  const spaces={all:[] as number[], leading:[] as number[],trailing:[] as number[],repeated:[] as number[]}
  let points=0, lines=text ? 1:0, mask=0, words=0, n=0
  for(let i=0;i<text.length;){
    const cp=text.codePointAt(i)!
    const crlf=cp===13 && text.charCodeAt(i+1)===10
    if(!chars) starts.push(i)
    points+=crlf?2:1
    if(cp===13||cp===10){lines++; mask|=crlf?4:cp===13?2:1}
    if(cp===32){
      const start=i
      while(text[i]===' ') i++
      const leading=start===0 || /[\r\n]/.test(text[start-1])
      const trailing=i===text.length || /[\r\n]/.test(text[i])
      for(let j=start;j<i;j++){
        spaces.all.push(j)
        if(leading) spaces.leading.push(j)
        if(trailing) spaces.trailing.push(j)
        if(i-start>1) spaces.repeated.push(j)
        if(!chars&&j>start) starts.push(j)
      }
      points+=i-start-1
      continue
    }
    const mark=marker(cp)
    if(mark){hits[mark.kind].push(i); n++}
    i+=crlf||cp>0xffff?2:1
  }
  if(chars) for(const {index} of chars.segment(text)) starts.push(index)
  starts.push(text.length)
  if(tokens) for(const item of tokens.segment(text)) if(item.isWordLike) words++
  return {
    hits,spaces,points,lines,total:n,words:tokens?words:null,
    eol:['','LF','CR','mixed','CRLF','mixed','mixed','mixed'][mask],
    bytes:new TextEncoder().encode(text).length,
    starts:Uint32Array.from(starts),graphemes:chars?starts.length-1:null,
  }
}
export function cluster(starts:Uint32Array,offset:number){
  let a=0,b=starts.length
  while(a+1<b){const m=(a+b)>>>1;if(starts[m]<=offset)a=m;else b=m}
  return Math.min(a,starts.length-2)
}
