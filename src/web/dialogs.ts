import {t,save,prefs,configure} from './language'
import {el,node} from './dom'
let timer=0
export function toast(message:string){
  const n=el('#toast')
  clearTimeout(timer)
  n.textContent=message
  n.hidden=false
  timer=window.setTimeout(()=>{n.hidden=true;n.textContent=''},4400)
}
export type Action=[label:string,action:()=>void,style?:string,stay?:boolean]
export function modal(title:string,details:string,actions:Action[]=[], extra?:HTMLElement){
  const dialog=el<HTMLDialogElement>('dialog')
  if(dialog.open)dialog.close()
  const h=node('h2','',title)
  h.id='dialog-title'
  const controls=node('div','actions')
  const cancel=node('button','outline',actions.length?t('Annulla','Cancel'):t('Chiudi','Close'))
  cancel.onclick=()=>dialog.close()
  controls.append(cancel)
  for(const [label,action,style,stay] of actions){
    const button=node('button',style??'primary',label)
    button.onclick=()=>{if(!stay)dialog.close();action()}
    controls.append(button)
  }
  dialog.replaceChildren(h,node('p','',details))
  if(extra)dialog.append(extra)
  dialog.append(controls)
  dialog.onclose=()=>{if(!dialog.open)dialog.replaceChildren()}
  dialog.showModal()
}
export function settings(){
  const group=node('div','options')
  const fields={large:t('Ingrandisci il testo','Larger text'),contrast:t('Contrasto elevato','High contrast'),motion:t('Scansione nel primo esempio','Scan effect in first example'),save:t('Ricorda lingua e preferenze su questo dispositivo','Remember language and preferences on this device')}
  const values={...prefs,save}
  for(const k of Object.keys(fields) as (keyof typeof fields)[]){
    const input=node('input')
    input.type='checkbox'
    input.checked=values[k]
    input.onchange=()=>{values[k]=input.checked}
    const label=node('label')
    label.append(input,fields[k])
    group.append(label)
  }
  modal(t('Impostazioni','Settings'),t('Le preferenze restano in questa scheda, salvo tua scelta.','Preferences stay in this tab unless you opt in to saving them.'),[[t('Applica','Apply'),()=>{
    const {save:remember,...rest}=values
    Object.assign(prefs,rest)
    if(!configure(remember))toast(t('Memoria locale non accessibile.','Local storage unavailable.'))
  }]],group)
}
export function privacy(ready:boolean,retry:()=>void){
  const extra=node('div','privacy')
  extra.append(node('h3','',ready?t('Pronto offline','Ready offline'):t('Offline non confermato','Offline not confirmed')),
    node('p','',t('La cache contiene solo risorse dell’app, incluso il dizionario. Il browser può eliminarla. Svuota tutto cancella i due testi e la cronologia della scheda. Appunti e download restano sul dispositivo.','Only app resources including the dictionary are cached. The browser may evict them. Clear all removes both texts and the edit history in this tab. The system clipboard and downloads remain on your device.')),
    node('p','',t('Tastiere, estensioni, browser e recupero della memoria sono fuori dal controllo dell’app.','Keyboards, extensions, browsers and memory recovery are outside the app’s control.')))
  modal(t('Solo in locale','Local only'),t('TextUV elabora i testi qui, senza inviarli a un server né salvarli nelle preferenze. La chiusura o la ricarica della scheda può far perdere il lavoro.','TextUV processes text here without sending it to a server or saving it in preferences. Closing or reloading this tab can discard your work.'),ready?[]:[[t('Riprova','Retry'),retry]],extra)
  if(!ready)el('dialog button.primary').id='retry'
}
export function help(){
  const extra=node('div')
  for(const [h,p] of [
    [t('1. Analizza','1. Analyze'),t('Incolla del testo o apri un TXT UTF-8. UV Mode mostra gli indicatori in ordine logico. Seleziona un carattere per vedere nome e posizione. Usa le frecce ← → sui caratteri e ↑ ↓ sui pulsanti di navigazione. Esci da UV per modificare.','Paste text or open a UTF-8 TXT. UV Mode shows markers in logical order. Select a character for its name and position. Use ← → on characters and the up/down navigation buttons. Exit UV to edit.')],
    [t('2. Confronta','2. Compare'),t('A conserva il testo. Inserisci B e controlla la prima differenza e l’equivalenza NFC. Prova gli accenti nel menu Esempi.','A keeps your text. Add B to see the first difference and NFC equivalence. Try the accents example.')],
    [t('3. Pulisci','3. Clean'),t('Seleziona le regole per A e controlla l’anteprima. Scarica il risultato o annulla in un solo passaggio.','Select rules for A and review the preview. Download the result or undo in a single step.')],
    ['Unicode 18.0.0',t('Nomi e proprietà nel dizionario locale. Grafemi, parole e NFC dipendono dal browser e possono differire dallo standard 18.0.0. I rilevamenti descrivono caratteri e contesto, senza certificare la sicurezza del testo.','The local dictionary provides names and properties. Graphemes, words and NFC depend on your browser and can differ from Unicode 18.0.0. Findings describe text and context without certifying safety.')]
  ])extra.append(node('h3','',h),node('p','',p))
  modal(t('Guida rapida','Quick guide'),'TextUV · Reveal the invisible.',[],extra)
}
