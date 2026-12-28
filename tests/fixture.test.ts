import {expect, test} from 'vitest'
import {readFileSync} from 'node:fs'
test('D50 is stored with its original signature and all three line endings',()=>{
  const data = readFileSync(new URL('./fixtures/d50.txt', import.meta.url))
  expect(data.byteLength).toBe(28)
  expect(data.toString('utf8')).toBe('\uFEFFco\u200Bdice\r\n\u{1F469}\u200D\u{1F4BB}\rA\n')
})
