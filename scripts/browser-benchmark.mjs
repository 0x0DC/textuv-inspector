import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({locale:'it-IT',viewport:{width:1380,height:890}})
  await page.goto('http://127.0.0.1:4173/')
  await page.locator('#offline[data-ready=true]').waitFor()
  console.log('Chrome',browser.version(),'· headless · warm cache · milliseconds')
  const rows=await page.evaluate(async()=>{
    const field=document.querySelector('#editor')
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const result=[]
    const postRender=async()=>{await frame();await frame()}
    const edit=value=>{
      field.dispatchEvent(new InputEvent('beforeinput',{inputType:'insertText'}))
      field.value=value
      field.dispatchEvent(new InputEvent('input',{inputType:'insertText'}))
    }
    const measure=async(label,trial)=>{
      const times=[]
      for(let i=0;i<23;i++){
        const ms=await trial(i)
        if(i>=3) times.push(ms)
      }
      times.sort((a,b)=>a-b)
      result.push([label,((times[9]+times[10])/2).toFixed(1),times[18].toFixed(1)])
    }
    const pending=()=>!document.querySelector('#progress').hidden
    const complete=async()=>{
      const limit=performance.now()+5000
      while(pending()){
        if(performance.now()>limit)throw new Error('Analysis timeout')
        await frame()
      }
      await postRender()
    }
    field.focus()
    const sample={ASCII:'One item 42.\n',mixed:'aкλ 漢字 مثال 文字 क\n',emoji:'👩‍💻🧑🏽‍🚀🇮🇹❤️\n',combining:'e\u0301a\u0300\u0323o\u0308\n',line:'abcde',controls:'\t\u0000\u200b\n\u00ad\u2066\u2069'}
    for(const [name,token] of Object.entries(sample)){
      const text=Array.from(token.repeat(Math.ceil(9999/Array.from(token).length))).slice(0,9999).join('')
      await measure('first-'+name,async()=>{
        edit('')
        await frame()
        const t=performance.now()
        edit(text)
        await complete()
        return performance.now()-t
      })
      await measure('type-'+name,async i=>{
        const t=performance.now()
        edit(text+String(i%10))
        await postRender()
        const elapsed=performance.now()-t
        await complete()
        return elapsed
      })
    }
    await measure('cancel-100000',async i=>{
      edit('A'.repeat(99999)+String(i%10))
      const stop=document.querySelector('#progress button')
      if(!stop||!pending())throw new Error('Expected an active job')
      const start=performance.now()
      stop.click()
      if(!document.querySelector('#progress').textContent.includes('interrotto'))throw new Error('Stop failed')
      await postRender()
      return performance.now()-start
    })
    return result
  })
  console.log('scenario | median | p95')
  for(const row of rows)console.log(row.join(' | '))
}finally{await browser.close()}
