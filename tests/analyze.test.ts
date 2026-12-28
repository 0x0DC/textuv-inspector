import {it,expect} from 'vitest'
import {analyze,cluster} from '../src/core/analyze'
import {readFileSync} from 'node:fs'
it('locates the joiner and maps the single line break without consuming BOM',()=>{
  const text=new TextDecoder().decode(readFileSync('tests/fixtures/d50.txt'))
  const summary=analyze(text)
  expect(summary.hits.hidden).toEqual([2,11])
  expect(summary.hits.control).toEqual([7,14,16])
  expect(summary.lines).toBe(4)
  expect(summary.bytes).toBe(25)
  expect(summary.eol).toBe('mixed')
  for(const [index,value] of [[11,'👩‍💻'],[7,'\r\n'],[8,'\r\n']] as const){
    const s=cluster(summary.starts,index)
    expect(text.slice(summary.starts[s],summary.starts[s+1])).toBe(value)
  }
  expect(new TextEncoder().encode(text.slice(0,2)).length+3).toBe(5)
})
it('counts ordinary spaces separately from Unicode findings',()=>{
  const stats=analyze('  A \u00a0\u2067\n  ')
  expect(stats.total).toBe(3)
  expect(stats.spaces.repeated).toEqual([0,1,7,8])
  expect(stats.spaces.leading).toEqual([0,1,7,8])
  expect(stats.spaces.trailing).toEqual([7,8])
  expect(analyze('').lines).toBe(0)
})
