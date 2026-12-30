import {icon,type Glyph} from './icons'
import {t,prefs} from './language'
import {wave} from './wave'
import {kinds} from '../core/analyze'
export type Mode='analyze'|'compare'|'clean'
export function labels(){
  return {hidden:t('Invisibili','Invisible'),space:t('Spazi speciali','Special spaces'),control:t('Controlli','Controls'),bidi:t('Bidirezionali','Bidirectional')}
}
export const btn=(id:string,g:Glyph,label:string,show=false,cls='')=>
  `<button tabindex="0" type="button" class="${cls}" id="${id}" aria-label="${label}" title="${label}">${icon(g)}${show?'<span>'+label+'</span>':''}</button>`
const split='<i class="rule"></i>'
function panel(b:boolean){
  const suffix=b?'B':''
  const tool=(id:string,g:Glyph,label:string,show=false)=>btn(id+suffix,g,label,show)
  return `<section class="panel" id="panel${suffix}" aria-label="${t('Testo','Text')} ${b?'B':'A'}">
    <div class="toolbar">
      <b class="side">${b?'B':'A'}</b>
      ${tool('paste','paste',t('Incolla','Paste'),true)}
      ${tool('open','folder',t('Apri TXT','Open TXT'),true)}
      <input hidden type="file" id="file${suffix}" accept=".txt,text/plain" aria-label="TXT ${b?'B':'A'}">
      ${split}${tool('undo','undo',t('Annulla','Undo'))}${tool('redo','redo',t('Ripeti','Redo'))}
      ${tool('restore','restore',t('Ripristina','Restore'))}
      <div class="grow"></div>
      ${tool('copy','copy',t('Copia','Copy'),true)}${tool('download','download',t('Scarica TXT','Download TXT'),true)}
      ${b?'':split+tool('expand','expand',t('Espandi','Expand'))}
      ${tool('clear','trash',t('Svuota tutto','Clear all'))}
    </div>
    <div class="notice" id="notice${suffix}" hidden></div>
    <div class="surface">
      <textarea id="editor${suffix}" dir="auto" aria-label="${t('Testo','Text')} ${b?'B':'A'}" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" placeholder="${t('Scrivi o incolla il testo','Type or paste text')} ${b?'B':'A'}"></textarea>
      ${b?'':`<div id="empty">
        ${wave()}
        <strong>${t('Scrivi o incolla il tuo testo','Type or paste your text')}</strong>
        <div>${t('Trascina un file TXT o','Drop a TXT file or')} <button tabindex="0" id="demo">${t('prova un esempio','try an example')}${icon('right',15)}</button></div>
      </div>
      <div id="projection" role="group" tabindex="0" aria-label="${t('Ordine logico, sola lettura','Logical order, read only')}" hidden></div>`}
    </div>
    <div class="stats" id="stats${suffix}"></div>
  </section>`
}
export function frame(){
  return `<header><div class="head inner">
    <button class="brand" id="suite" type="button" aria-haspopup="dialog" title="UV Suite by Orbita DC">
      <img src="./mark.svg" width="36" height="36" alt="">
      <span>Text<b>UV</b><small>UV Suite ${icon('down',12)}</small></span>
    </button>
    <nav aria-label="${t('Strumenti','Tools')}">
      ${btn('analyze','scan',t('Analizza','Analyze'),true)}
      ${btn('compare','compare',t('Confronta','Compare'),true)}
      ${btn('clean','sparkle',t('Pulisci','Clean'),true)}
    </nav>
    <div class="grow"></div>
    <button tabindex="0" id="privacy" title="Privacy" aria-label="${t('Solo in locale','Local only')} · Privacy"><span id="offline" data-ready="false">${icon('shield',17)}</span><span>${t('Solo in locale','Local only')}</span></button>
    ${split}
    <div class="dropdown">
      <button tabindex="0" id="language" aria-expanded="false" aria-label="${prefs.language.toUpperCase()} · ${t('Lingua','Language')}">${icon('globe',17)}${prefs.language.toUpperCase()}${icon('down',14)}</button>
      <div class="menu" hidden><button tabindex="0" id="it" lang="it">Italiano</button><button tabindex="0" id="en" lang="en">English</button></div>
    </div>
    ${btn('settings','gear',t('Impostazioni','Settings'))}
  </div></header>
  <main class="inner">
    <div class="titlebar">
      <h1 id="title"></h1>
      <div class="grow"></div>
      <div class="dropdown">
        <button tabindex="0" id="examples" class="outline" aria-expanded="false">${icon('flask')}${t('Esempi','Examples')}${icon('down',15)}</button>
        <div class="menu" hidden>
          <button tabindex="0" id="sample0">${t('Invisibili ed emoji','Invisibles and emoji')}</button>
          <button tabindex="0" id="sample1">${t('Accenti e confronto NFC','Accents and NFC')}</button>
          <button tabindex="0" id="sample2">${t('Spazi e fine riga','Spaces and line endings')}</button>
          <button tabindex="0" id="sample3">${t('Latino e cirillico','Latin vs Cyrillic')}</button>
          <button tabindex="0" id="sample4">${t('Direzione del testo','Text direction')}</button>
        </div>
      </div>
      <button tabindex="0" class="primary" id="uv" aria-pressed="false">${icon('scan',20)}UV Mode<i class="switch"></i></button>
    </div>
    <div id="progress" role="status" hidden></div>
    <div id="uv-tools" hidden></div>
    <div id="workspace">
      ${panel(false)}${panel(true)}
      <aside id="inspector" hidden aria-label="Character Inspector"></aside>
    </div>
    <div id="findings">
      <h2>${t('Rilevamenti','Findings')} <span id="total"></span></h2>
      <div class="cards">${kinds.map(k=>`<button tabindex="0" id="filter-${k}" class="card ${k}"><i>${icon(k,20)}</i>${labels()[k]}<b>0</b>${icon('next',16)}</button>`).join('')}</div>
    </div>
    <section id="results" aria-live="polite"></section>
    <div id="rules"></div>
    <footer><span>TextUV <b>·</b> Unicode 18.0.0</span><button tabindex="0" id="help">${icon('info',15)}${t('Guida rapida','Quick guide')}</button></footer>
  </main>
  <dialog aria-labelledby="dialog-title"></dialog>
  <div id="toast" role="status" hidden></div>`
}
