import {spawnSync,execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createRequire} from 'node:module'

const require=createRequire(import.meta.url)
// Keep Firefox profile metadata out of the user's macOS home.
const home=process.platform==='darwin'?mkdtempSync(join(tmpdir(),'textuv-browser-')):null
try{
  const args=[require.resolve('@playwright/test/cli'),'test',...process.argv.slice(2)]
  const {status,error}=spawnSync(process.execPath,args,{
    env:home?{...process.env,TEXTUV_TEST_HOME:home}:process.env,stdio:'inherit'
  })
  if(error)throw error
  process.exitCode=status??1
}finally{
  if(home){
    execFileSync('/bin/chmod',['-RPN',home])
    rmSync(home,{recursive:true,force:true,maxRetries:3})
  }
}
