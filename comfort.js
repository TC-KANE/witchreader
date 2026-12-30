import {ocr} from './comfort-ocr'
import {zipSync,strToU8} from 'fflate'

export function comfort({$,el,action,dialog,toast,read,save,turn,notebook,books,view,modal,details,render,scanPage,openReference,settings}){
 const native=window.ReaderComfort
 window.wrTurn=turn
 const style=el('style',`
 #reader.black{--reading:#000;--letters:#fff}
 #reader.black:not(.original) .paper>canvas:first-child{filter:invert(1) hue-rotate(180deg)}
 #reader.access article{letter-spacing:.045em;word-spacing:.13em;hyphens:none}
 #reader #stage article{padding-inline:var(--sides,clamp(22px,5vw,44px))}
 #details .choice{flex-wrap:wrap}
 #details .choice button{flex:1 0 auto;min-width:65px;width:auto}
 #details .toolsRow{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(125px,100%),1fr));gap:7px;margin-top:12px}
 #details .toolsRow button{margin:0;padding:8px;line-height:1.35;overflow-wrap:anywhere}
 #stage::after{content:'';position:absolute;inset:0;background:#000;opacity:var(--shade,0);pointer-events:none;z-index:3}
 #stage.dual{margin-right:50%}
 #parallel{position:absolute;inset:var(--top) 0 calc(var(--bottom) + var(--meter)) 50%;overflow:auto;border-left:1px solid var(--border);background:var(--reading);color:var(--letters)}
 #parallel .refTools{display:flex;align-items:center;gap:6px;position:sticky;top:0;z-index:2;background:var(--panel);color:var(--ink);padding:6px}
 #parallel .refTools small{flex:1;overflow-wrap:anywhere}
 #reader .inkLayer{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;filter:none}
 #reader.drawing .inkLayer{pointer-events:auto;touch-action:none}
 #reader.drawing #viewport{touch-action:none}
 #reader .penBar{position:absolute;top:var(--top);left:50%;transform:translateX(-50%);display:flex;gap:4px;background:var(--panel);border-radius:10px;z-index:5;padding:4px}
 .penBar input{width:48px;padding:2px}
 #details .flipCard{min-height:150px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7;padding:14px}
 `)
 document.head.append(style)
 const root=$('reader'),stage=$('stage')
 let prefs,elapsed=0,last=0,tracked,at=0,timer,deadline,ref,pen,strokeBar
 function apply(p){
  prefs=p
  root.classList.toggle('black',p.mode==='amoled')
  root.classList.toggle('access',p.font==='dys')
  if(p.font==='dys')stage.style.setProperty('--face','opendyslexic,system-ui,sans-serif')
  stage.style.setProperty('--shade',String(1-(p.light??100)/100))
  if(p.margin)stage.style.setProperty('--sides',p.margin+'%')
  else stage.style.removeProperty('--sides')
  native?.volume(!!(p.volume&&read()&&!modal.open))
  native?.orient(read()?Number(p.orientation)||0:0)
 }
 new MutationObserver(()=>native?.volume(!!(prefs?.volume&&read()&&!modal.open))).observe(modal,{attributes:true,attributeFilter:['open']})
 function persist(){
  try{localStorage.setItem('wr-options',JSON.stringify(prefs))}catch{toast('Sin espacio para guardar el ajuste.')}
 }
 let drag
 view.addEventListener('touchstart',e=>{
  drag=null
  const t=e.touches[0]
  if(prefs.edge&&e.touches.length===1&&t.clientX<30&&!pen)drag={x:t.clientX,y:t.clientY,v:prefs.light??100}
 },{passive:true})
 view.addEventListener('touchmove',e=>{
  if(!drag||e.touches.length!==1)return
  const t=e.touches[0],dy=drag.y-t.clientY
  if(Math.abs(t.clientX-drag.x)>Math.abs(dy))return
  if(e.cancelable)e.preventDefault()
  prefs.light=Math.round(Math.min(100,Math.max(25,drag.v+dy/3)));apply(prefs)
 },{passive:false})
 view.addEventListener('touchend',()=>{if(drag)persist();drag=null})
 function enter(){
  tracked=read().page;elapsed=0;at=last=Date.now();apply(prefs)
 }
 function position(){
  const b=read()
  if(!b||!last)return
  const now=Date.now()
  if(b.page===tracked+1&&now-at>2500&&now-at<300000&&elapsed>2){
   b.readSeconds=(b.readSeconds||0)+Math.round(elapsed)
   b.readSamples=(b.readSamples||0)+1
  }
  if(tracked!==b.page){tracked=b.page;elapsed=0;at=last=now;stopVoice()}
 }
 setInterval(()=>{
  const now=Date.now()
  if(read()&&!document.hidden&&!modal.open&&now-last<2500)elapsed+=(now-last)/1000
  last=now
 },1000)
 function stopVoice(){native?.read('');window.speechSynthesis?.cancel()}
 function voice(text){
  if(!text)return toast('La página no tiene texto seleccionable. En PDF podés probar OCR.')
  if(native)native.read(text)
  else{
   const synth=window.speechSynthesis
   const voice=synth?.getVoices().find(v=>v.localService&&/^es/i.test(v.lang))
   if(!voice)return toast('Instalá una voz local en español para leer en voz alta.')
   synth.cancel()
   for(const part of text.match(/[\s\S]{1,240}(?:\s|$)|[\s\S]{1,240}/g)||[]){
    const u=new SpeechSynthesisUtterance(part);u.voice=voice;u.lang=voice.lang;synth.speak(u)
   }
  }
  modal.close()
 }
 window.speechSynthesis?.getVoices()
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVoice()})
 const row=(...buttons)=>{const r=el('div','','toolsRow');r.append(...buttons);return r}
 function actions(isPdf,container=details){
  const b=read()
  const tools=row()
  if(b){
   const minutes=b.readSamples?Math.ceil((b.count-b.page)*b.readSeconds/b.readSamples/60):0
   if(minutes>0)container.append(el('small','Tiempo restante estimado · '+minutes+' min'))
   const target=view.querySelector('.current')||view
   tools.append(action('Leer página en voz alta',()=>voice(target.innerText.trim())),action('Detener voz',stopVoice),action('Temporizador',clock),action('Herramientas de estudio',()=>study(isPdf)))
   if(!native&&innerWidth>=880&&books.size>1)tools.append(action(ref?'Cerrar segunda lectura':'Abrir otro documento',()=>ref?closeRef():chooseRef()))
  }
  tools.append(action('Pantalla y gestos',display))
  tools.classList.add("readingMenuTools");container.append(tools)
 }
 function display(){
  const range=el('input'),label=el('h3')
  range.type='range';range.min=25;range.max=100;range.value=prefs.light??100
  range.setAttribute('aria-label','Brillo de lectura')
  range.oninput=()=>{prefs.light=+range.value;label.textContent='Brillo de lectura · '+range.value+' %';apply(prefs)}
  range.onchange=persist;range.oninput()
  const toggle=(field,title)=>{
   const btn=action(title,()=>{prefs[field]=!prefs[field];btn.setAttribute('aria-pressed',String(prefs[field]));persist();apply(prefs)})
   btn.setAttribute('aria-pressed',String(!!prefs[field]));return btn
  }
  dialog({page:true,back:settings},el('h2','Pantalla y gestos'),label,range,toggle('edge','Deslizar en el borde izquierdo para ajustar el brillo'))
  if(native){
   const select=el('select')
   select.setAttribute('aria-label','Orientación')
   for(const name of ['Automática','Vertical','Horizontal'])select.add(new Option(name,select.length))
   select.value=prefs.orientation||0
   select.onchange=()=>{prefs.orientation=+select.value;persist();apply(prefs)}
   details.append(toggle('volume','Pasar página con el volumen'),el('h3','Orientación al leer'),select)
  }
  details.append(action('Listo',()=>modal.close(),'primary'))
 }
 function clock(){
  const duration=el('input')
  duration.type='number';duration.min=1;duration.max=180;duration.value=25;duration.setAttribute('aria-label','Minutos')
  dialog({page:true,back:settings},el('h2','Temporizador'),el('small',timer?'Quedan '+Math.ceil((deadline-Date.now())/60000)+' min':'¿Cuántos minutos querés leer?'),duration,action('Iniciar sesión',()=>{
   if(!duration.value||!duration.reportValidity())return
   clearTimeout(timer)
   deadline=Date.now()+duration.value*60000
   timer=setTimeout(()=>{timer=null;stopVoice();toast('Terminó tu sesión de lectura. Es hora de descansar.')},duration.value*60000)
   modal.close()
  },'primary'))
  if(timer)details.append(action('Cancelar sesión',()=>{clearTimeout(timer);timer=null;modal.close()}))
 }
 function study(pdf){
  const b=read()
  dialog({page:true,back:settings},el('h2','Estudio'),el('p',b.title),row(action('Crear tarjeta',()=>createCard()),action('Repasar',review),action('Cuaderno',()=>notebook()),action('Exportar apuntes',exportsMenu)))
  if(pdf)details.append(row(action('Reconocer texto · OCR',recognize),action('Dibujar sobre PDF',draw)))
 }
 const pageRoot=()=>view.querySelector('.current')||view
 async function recognize(){
  const b=read(),canvas=pageRoot().querySelector('.paper canvas')
  if(!canvas)return
  const status=el('p','Reconociendo texto en español en este dispositivo…')
  dialog({back:()=>study(true)},el('h2','OCR local'),status)
  try{
   const text=await ocr(canvas.width<1450?await scanPage():canvas)
   if(!text)throw Error()
   if(read()!==b||!status.isConnected||!modal.open)return
   const field=el('textarea');field.value=text;field.style.height='40vh';field.setAttribute('aria-label','Texto reconocido')
   dialog({page:true,back:()=>study(true)},el('h2','Revisá el texto'),field,row(action('Escuchar',()=>voice(field.value)),action('Guardar nota',()=>{
    if(field.value.trim()){const notes=[{text:field.value.trim(),page:b.page,offset:b.offset},...b.notes];if(save({...b,notes})){b.notes=notes;notebook()}}
   })))
  }catch{status.textContent='No se pudo reconocer el texto. Probá ampliar el PDF.'}
 }
 function createCard(note){
  const b=read(),q=el('input'),a=el('textarea')
  q.placeholder='Pregunta';q.maxLength=300;a.placeholder='Respuesta';a.value=note?.text||'';a.maxLength=10000
  dialog(el('h2','Nueva tarjeta'),q,a,action('Guardar tarjeta',()=>{
   if(!q.value.trim())return q.focus()
   if(!a.value.trim())return a.focus()
   const notes=[{page:note?.page||b.page,offset:note?.offset??b.offset,text:a.value.trim(),question:q.value.trim(),due:0},...b.notes]
   if(save({...b,notes})){b.notes=notes;notebook()}
  },'primary'))
 }
 function review(){
  const b=read(),cards=b.notes.filter(n=>n.question).sort((a,b)=>a.due-b.due),card=cards[0]
  if(!card||card.due>Date.now())return dialog(el('h2','Repaso'),el('p',card?'Próximo repaso · '+new Date(card.due).toLocaleString('es-AR'):'Todavía no creaste tarjetas para este libro.'),action('Crear tarjeta',()=>createCard()))
  const answer=action('Mostrar respuesta',()=>{
   answer.remove()
   const next=days=>{
    const notes=b.notes.map(n=>n===card?{...card,due:Date.now()+days*86400000,interval:days}:n)
    if(save({...b,notes})){b.notes=notes;review()}
   }
   const easy=Math.min(120,Math.max(3,(+card.interval||1)*2))
   details.append(el('p',card.text),el('small','Volver a practicar en'),row(action('10 min',()=>next(1/144)),action('1 día',()=>next(1)),action(easy+' días',()=>next(easy))))
  },'primary')
  dialog(el('h2','Repaso'),el('p',card.question,'flipCard'),answer)
 }
 function exportsMenu(){
  const b=read()
  const lines=[b.title,b.author||'',...b.notes.slice().reverse().flatMap(n=>['','Pág. '+n.page+' · '+(n.question|| (n.quote?'Cita':n.mark?'Marcador':'Nota')),n.text])]
  function exportFile(ext){
   const doc=ext==='docx'
   let data=lines.map((s,i)=>i===0?'# '+s:s).join('\n\n')
   if(doc){
    const paragraphs=lines.flatMap(l=>l.split('\n')).map(s=>'<w:p><w:r><w:t xml:space="preserve">'+s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'</w:t></w:r></w:p>').join('')
    data=zipSync({
     '[Content_Types].xml':strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
     '_rels/.rels':strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
     'word/document.xml':strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+paragraphs+'</w:body></w:document>')
    })
   }
   if(native){
    if(doc){let bytes='';for(let i=0;i<data.length;i+=16384)bytes+=String.fromCharCode(...data.subarray(i,i+16384));data=btoa(bytes)}
    native.exportNotes(data,ext)
   }else{
    const a=el('a');a.href=URL.createObjectURL(new Blob([data]));a.download='Cuaderno.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
   }
  }
  dialog(el('h2','Exportar apuntes'),el('small','Notas, citas, marcadores y tarjetas de este libro'),row(action('Word',()=>exportFile('docx')),action('Markdown',()=>exportFile('md'))))
  if(!native)details.append(action('Imprimir o guardar en PDF',()=>{
   const sheet=el('div',lines.join('\n'),'printNotes')
   sheet.style.whiteSpace='pre-wrap';sheet.style.overflowWrap='anywhere'
   const printCSS=el('style','@media print{body>*:not(.printNotes){display:none!important}body{background:white;color:black;overflow:visible!important;height:auto!important}.printNotes{line-height:1.8}}')
   document.head.append(printCSS);modal.close();document.body.append(sheet)
   window.print();sheet.remove();printCSS.remove()
  }))
 }
 function drawLayer(canvas,lines){
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,canvas.width,canvas.height)
  for(const line of lines){
   ctx.strokeStyle=line.color;ctx.lineJoin=ctx.lineCap='round';ctx.lineWidth=canvas.width*.004
   ctx.beginPath()
   for(const [x,y] of line.points)ctx.lineTo(x*canvas.width,y*canvas.height)
   ctx.stroke()
  }
 }
 function addInk(){
  for(const page of view.querySelectorAll('.paper')){
   const number=+page.closest('[data-page]')?.dataset.page||read().page
   const lines=read().ink?.[number]
   page.querySelector('.inkLayer')?.remove()
   if(lines?.length||pen){
    const layer=el('canvas','','inkLayer'),paper=page.querySelector('canvas')
    layer.width=paper.width;layer.height=paper.height;page.append(layer)
    drawLayer(layer,lines||[])
   }
  }
 }
 function finishInk(){
  pen=false;root.classList.remove('drawing');strokeBar?.remove();strokeBar=null
  addInk()
 }
 function draw(){
  const b=read(),page=b.page
  const color=el('input');color.type='color';color.value='#e12c56';color.setAttribute('aria-label','Color del lápiz')
  const lines=[...b.ink?.[page]||[]]
  getSelection()?.removeAllRanges();$('selectionTools').hidden=true
  modal.close();pen=true;root.classList.add('drawing');addInk()
  const layer=pageRoot().querySelector('.inkLayer')
  for(const other of view.querySelectorAll('.inkLayer'))if(other!==layer)other.style.pointerEvents='none'
  let current
  const point=e=>{
   if(!current||current.points.length>1200)return
   const r=layer.getBoundingClientRect()
   current.points.push([+((e.clientX-r.left)/r.width).toFixed(4),+((e.clientY-r.top)/r.height).toFixed(4)])
   drawLayer(layer,lines)
  }
  layer.onpointerdown=e=>{
   if(lines.length>=150)return toast('Límite de trazos por página alcanzado.')
   current={points:[],color:color.value};lines.push(current);layer.setPointerCapture(e.pointerId);point(e)
  }
  layer.onpointermove=point
  layer.onpointerup=layer.onpointercancel=()=>current=null
  strokeBar=el('div','','penBar')
  strokeBar.append(color,action('Deshacer',()=>{lines.pop();drawLayer(layer,lines)}),action('Guardar',()=>{
   const ink={...b.ink,[page]:lines}
   if(save({...b,ink})){b.ink=ink;finishInk()}
  }),action('Salir',finishInk))
  root.append(strokeBar)
 }
 function closeRef(refresh=true){
  if(!ref)return
  ref.doc?.destroy();ref.dispose();ref.panel.remove();ref=null;stage.classList.remove('dual')
  if(refresh&&read())render()
 }
 addEventListener('resize',()=>{if(innerWidth<880)closeRef()})
 function chooseRef(){
  dialog({page:true,back:settings},el('h2','Lectura paralela'),el('small','La consulta del segundo libro no cambia su progreso.'))
  for(const b of books.values())if(b!==read())details.append(action(b.title,async()=>{
   try{
    const data=await openReference(b)
    if(!read()||!modal.open){data.doc?.destroy();return}
    closeRef(false)
    const panel=el('section'),bar=el('div','','refTools'),text=el('small'),area=el('div')
    panel.id='parallel';panel.append(bar,area);root.append(panel);stage.classList.add('dual')
    let page=b.page,token=0,release=()=>{}
    const self=ref={panel,doc:data.doc,dispose:()=>release()}
    async function move(dir){
     const run=++token
     page=Math.max(1,Math.min(data.count,page+dir));text.textContent=b.title+' · '+page+' / '+data.count
     const urls=[],clean=()=>urls.forEach(url=>URL.revokeObjectURL(url))
     try{
      const content=await data.paint(page,panel.clientWidth-16,urls)
      if(run!==token||ref!==self){clean();return}
      for(const a of content.querySelectorAll('a'))a.onclick=null
      release();release=clean;area.replaceChildren(content);panel.scrollTop=0
     }catch{clean();toast('No se pudo mostrar la página de consulta.')}
    }
    bar.append(text,action('‹',()=>move(-1)),action('›',()=>move(1)),action('Cerrar',()=>closeRef()))
    modal.close();render();move(0)
   }catch{toast('No se pudo abrir el segundo libro.')}
  }))
 }
 function leave(){
  stopVoice();clearTimeout(timer);timer=null;closeRef(false)
  if(pen)finishInk()
  native?.volume(false);native?.orient(0)
 }
 return {actions,enter,position,leave,apply,addInk,createCard,review,exportsMenu,finishInk,drawing:()=>pen}
}
