import {comfort} from './comfort'
import {journal,grouping,saga} from './journal'
import {textBook} from './textbook'
import {shelfTools} from './shelf'
import {setupScanner} from './scanner'
import {pageMotion} from './motion'
import {classify,studyHint} from './classify'
import {createIcons,Heart,SlidersHorizontal,ChevronDown,UserRound,Bookmark,Plus,CircleCheck,Library,BookOpen,GraduationCap,ArrowLeft,Settings,ChevronRight,ChevronLeft,NotebookPen,X,ShieldCheck,Search,FolderOpen,CircleQuestionMark} from 'lucide'
import * as disk from './storage'
import {pdf,epub,paint} from './formats'
createIcons({icons:{Heart,SlidersHorizontal,ChevronDown,UserRound,Bookmark,Plus,CircleCheck,Library,BookOpen,GraduationCap,ArrowLeft,Settings,ChevronRight,ChevronLeft,NotebookPen,X,ShieldCheck,Search,FolderOpen,CircleQuestionMark}})
const $=id=>document.getElementById(id),view=$('viewport'),modal=$('modal'),details=$('details')
function el(tag,text,cls){const e=document.createElement(tag);e.textContent=text||'';if(cls)e.className=cls;return e}
function action(label,fn,cls){const b=el('button',label,cls);b.onclick=fn;return b}
let timer
function toast(s){clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4400)}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
function softEnter(node){
 if(!node||node.hidden||reducedMotion.matches||!node.animate)return
 node.getAnimations?.().filter(a=>a.id==='w4-content').forEach(a=>a.cancel())
 const effect=node.animate([{opacity:.72,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:150,easing:'cubic-bezier(.2,.75,.25,1)'})
 effect.id='w4-content'
}
// One predictable menu shell. Nested screens supply an explicit parent, rather
// than keeping stale controls (or sensitive form values) in a hidden history.
let menuParent=null
function dialog(...children){
 const options=children[0]&&!(children[0] instanceof Node)?children.shift():{}
 const heading=children.find(node=>node?.tagName==='H2')
 const title=heading?.textContent||'Menú'
 const already=modal.open
 menuParent=typeof options.back==='function'?options.back:null
 const label=$('modalTitle')
 label.textContent=title
 $('menuBack').hidden=!menuParent
 modal.dataset.kind=options.page?'page':'card'
 details.replaceChildren(...children.filter(node=>node!==heading))
 details.scrollTop=0
 if(!already)modal.showModal();else softEnter(details)
 label.focus({preventScroll:true})
}
function menuBack(){
 if(menuParent){const parent=menuParent;menuParent=null;parent()}
 else modal.close()
}
$('menuBack').onclick=menuBack
$('close').onclick=()=>modal.close()
modal.addEventListener('cancel',event=>{event.preventDefault();menuBack()})
modal.addEventListener('close',()=>{
 if(modal.open)return
 menuParent=null
 details.querySelectorAll('input[type=password]').forEach(field=>field.value='')
 // Leave the non-sensitive content in place during the short exit animation.
 const old=details.firstChild
 setTimeout(()=>{if(!modal.open&&details.firstChild===old)details.replaceChildren()},reducedMotion.matches?0:180)
})
$('help').onclick=()=>dialog({page:true},el('h2','WitchReader 1.7.4'),el('small','Powered By The Covenant · WitchUI 4'),el('h3','Cómo leer'),action('Exportar anotaciones y progreso',backup),action('Restaurar copia',()=>document.getElementById('restore').click()),el('p','Elegí PDF, EPUB, TXT, FB2 o MOBI clásico sin protección. Los tres últimos se muestran como texto. Usá Organizar biblioteca para ordenar, agrupar sagas o consultar pendientes. Tocá una portada para leer. Mantenela presionada para ver la ficha y añadir el libro a Estudio. Estudio reúne los manuales y apuntes detectados en el dispositivo. Podés corregir la categoría desde la ficha. Al avanzar hasta la última página, el libro pasa a Terminados. También podés marcarlo a mano desde su ficha.'),el('p','Seleccioná texto para guardar una cita. El cuaderno reúne tus citas y notas. En un PDF escaneado sin texto podés escribir notas.'),el('p','La lupa busca palabras en todo el libro. El marcador guarda la página en el cuaderno. Deslizá hacia los lados para cambiar de página. Tocá el texto para ocultar o mostrar los controles. Usá la rueda para cambiar el tamaño y el tema.'),el('p','Cada perfil del dispositivo guarda su biblioteca. Borrar los datos de la aplicación o desinstalarla elimina las copias y anotaciones. Los originales quedan intactos.'))
const books=new Map(),covers=new Map()
let active,book,epoch=0,busy=false,available=true
const key=b=>'witchreader:'+b.id
function save(b){try{localStorage.setItem(key(b),JSON.stringify(b));window.refreshReading?.();return true}catch{toast('No se pudo guardar. Revisá el espacio disponible.');return false}}
const pct=b=>b.finished?100:b.started?Math.min(99,Math.max(1,Math.round(b.page*100/b.count))):0
const progress=b=>b.started?'Pág. '+b.page+' de '+b.count+' · '+pct(b)+'%':'Sin empezar'
function cover(b){
 const wrap=el('div','','cover');wrap.append(el('span',b.title.slice(0,64)))
 if(covers.has(b.id)){const img=new Image();img.alt='Portada';img.src=covers.get(b.id);wrap.append(img)}
 return wrap
}
import {extras} from './extras'
const device=extras({el,dialog,action,toast,backup,books,covers,active:()=>active,openBook,settings})
const log=journal({active:()=>active,el,action,dialog,save,list,books,reading:()=>!!active&&!modal.open,visible:()=>true,info})
const shelf=shelfTools({$,el,dialog,action,books,save,covers,cover,preview,list,toast,openBook,info})
let section='all',suggestNext=false
for(const tab of document.querySelectorAll('#tabs button'))tab.onclick=()=>{
 fav.setAttribute('aria-pressed','false');log.reset();shelf.clear();section=tab.dataset.tab
 for(const item of document.querySelectorAll('#tabs button'))item.removeAttribute('aria-current')
 tab.setAttribute('aria-current','page')
 $('sectionTitle').textContent=section==='all'?'Mi biblioteca':tab.textContent
 $('query').value=$('filter').value=''
 list();window.scrollTo(0,0);softEnter($('profile').hidden?($('shelf').hidden?$('empty'):$('shelf')):$('profile'))
}
function wireCard(card,b){
 let hold,x,y,blocked=false
 const cancel=()=>clearTimeout(hold)
 const inspect=()=>{cancel();blocked=true;if(!modal.open)info(b)}
 card.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return cancel()
  blocked=false;x=e.clientX;y=e.clientY;hold=setTimeout(inspect,500)
 }
 card.onpointermove=e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>10){cancel();blocked=true}}
 card.onpointerup=card.onpointercancel=card.onpointerleave=cancel
 card.oncontextmenu=e=>{e.preventDefault();inspect()}
 card.onkeydown=e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();inspect()}}
 card.onclick=e=>{if(!modal.open&&(!blocked||e.detail===0))openBook(b)}
}
const fav=$('fav')
fav.onclick=()=>{
 fav.setAttribute('aria-pressed',String(fav.getAttribute('aria-pressed')!=='true'))
 list()
}
function list(){
 window.refreshReading?.()
 $('organize').hidden=!books.size||section==='profile'
 const profile=$('profile')
 profile.hidden=section!=='profile'
 if(!profile.hidden){
  $('empty').hidden=$('shelf').hidden=$('more').hidden=true
  profile.replaceChildren(log.stats())
  return
 }
 const n=books.size||section!=='all'
 
 $('empty').hidden=!!n;$('shelf').hidden=!n;$('more').hidden=!n||section==='current'||section==='done'
 const grid=$('grid');grid.replaceChildren()
 const onlyFavorites=fav.getAttribute('aria-pressed')==='true'
 const visible=[]
 for(const b of log.sorted()){
  if(onlyFavorites&&!b.favorite)continue
  if(section==='study'&&!b.study)continue
  if(section==='current'&&(b.study||!b.started||b.finished))continue
  if(section==='done'&&(b.study||!b.finished))continue
  if(!(b.title+' '+b.author+' '+(b.series||'')).toLowerCase().includes($('query').value.toLowerCase()))continue
  visible.push(b)
 }
 for(const group of shelf.arrange(visible,grid)){
  if(group.length>1){grid.append(shelf.stack(group));continue}
  const b=group[0]
  const card=action('',null,'card')
  wireCard(card,b)
  card.setAttribute('aria-label',b.title+' · '+progress(b))
  card.append(cover(b),el('b',(b.favorite?'♥ ':'')+b.title))
  if(grid.classList.contains('rows'))card.append(el('small',b.author+' · '+b.type))
  if(b.pending)card.querySelector('.cover').append(el('small','Pendiente','pendingFlag'))
  if(b.study)card.querySelector('.cover').append(el('small','Estudio','studyFlag'))
  if(b.started||b.finished){
   const line=el('div','','readingLine'),track=el('div'),fill=el('span')
   fill.style.width=pct(b)+'%';track.append(fill);line.append(track,el('em',pct(b)+'%'));card.append(line)
  }else card.append(el('em','Sin empezar'))
  grid.append(card)
 }
 if(n&&!grid.children.length){
  const message=shelf.pending()?'Sin pendientes con estos filtros. Mantené presionada una portada para agregarla.':onlyFavorites?'No hay favoritos con estos filtros. Mantené presionada una portada para marcarla.':$('filter').value||$('query').value?'No hay coincidencias.':section==='done'?'Acá vas a encontrar los libros que termines. También podés mantener presionada una portada para marcarla como terminada.':section==='current'?'Abrí un libro de tu biblioteca para continuar leyéndolo desde acá.':'Agregá material desde esta sección o mantené presionada una portada para incluirla en Estudio.'
  grid.append(el('p',message,'hint'))
 }
}
$('query').oninput=list
function info(b){
 dialog({page:true},cover(b),el('h2',b.title),el('p',b.author),el('small',[b.type,b.count+(b.type==='PDF'?' páginas':' páginas de lectura'),b.size+' MB'].join(' · ')),el('div',b.extra),el('small',progress(b)+' · '+b.notes.length+' anotaciones'),action(b.started?'Continuar leyendo':'Leer ahora',()=>openBook(b),'primary'),...(!b.study?[action(b.finished?'Volver a En lectura':'Marcar como terminado',()=>{
 const updated={...b,finished:!b.finished,started:true,time:Date.now()}
 modal.close();if(save(updated)){books.set(b.id,updated);list();toast(updated.finished?'Libro terminado':'Libro en lectura')}
 })]:[]),action(b.study?'Mover a Libros':'Agregar a Estudio',()=>{
 const updated={...b,study:!b.study,manualType:true}
 modal.close();if(save(updated)){books.set(b.id,updated);list();toast(updated.study?'Agregado a Estudio':'Se conserva en Mi biblioteca')}
 }),...log.organize(b),...shelf.actions(b),action('Quitar de mi biblioteca',()=>dialog({back:()=>info(b)},el('h2','¿Quitar este libro?'),el('p','Se borrarán su copia local, progreso, notas y citas. Tu archivo original se conserva.'),action('Cancelar',()=>info(b)),action('Quitar libro y anotaciones',async()=>{
 localStorage.removeItem(key(b));books.delete(b.id);URL.revokeObjectURL(covers.get(b.id));covers.delete(b.id)
 modal.close();list();await disk.remove(b.id);await disk.remove(b.id+'.jpg')
 },'primary'))))
}
async function preview(data){
 let canvas
 if(data.doc)canvas=await paint(data.doc,1,340,true)
 else if(data.cover){
  const bitmap=await createImageBitmap(new Blob([data.cover]))
  canvas=el('canvas');canvas.width=340;canvas.height=Math.min(800,340*bitmap.height/bitmap.width)
  canvas.getContext('2d').drawImage(bitmap,0,0,340,canvas.height);bitmap.close()
 }else return
 const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.86))
 return new Uint8Array(await blob.arrayBuffer())
}
async function add(files,progress){
 if(busy||active)return
 if(!available){toast('Abrí la versión web desde localhost para guardar archivos.');return}
 busy=true
 const importingTo=section
 const errors=[]
 for(const file of files){
 let data
 try{
 if(progress)progress(file.name);else toast('Abriendo '+file.name)
 if(file.size>128*1024*1024)throw Error('size')
 const bytes=new Uint8Array(await file.arrayBuffer())
 const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 if(books.has(id)){
 if(importingTo==='study'&&!books.get(id).study){
 const updated={...books.get(id),study:true,manualType:true};if(save(updated)){books.set(id,updated);list()};continue
 }
 errors.push('Ya está en tu biblioteca.');continue}
 const type=strHeader(bytes).includes('%PDF-')?'PDF':file.name.match(/\.(txt|fb2|mobi)$/i)?.[1].toUpperCase()||'EPUB'
 data=type==='PDF'?await pdf(bytes.slice()):type==='EPUB'?epub(bytes):textBook(bytes,type)
 const b={id,type,added:Date.now(),subject:String(data.subject||'').slice(0,250),study:importingTo==='study'||await classify(data,file.name),manualType:importingTo==='study',finished:false,title:String(data.title||file.name.replace(/\.(pdf|epub|txt|fb2|mobi)$/i,'')),author:String(data.author||'Autor desconocido'),extra:String(data.extra||'').slice(0,250),size:(file.size/1048576).toFixed(2),count:data.count,page:1,offset:0,zoom:1,time:Date.now(),notes:[]}
 Object.assign(b,data.series?{series:data.series,volume:data.volume}:saga(b.title).series?saga(b.title):saga(file.name.replace(/\.[^.]+$/,'')))
 const jpg=await preview(data).catch(()=>null)
 await disk.write(id,bytes)
 if(jpg){await disk.write(id+'.jpg',jpg);covers.set(id,URL.createObjectURL(new Blob([jpg])))}
 if(!save(b))throw Error('storage')
 books.set(id,b);shelf.clear();fav.setAttribute('aria-pressed','false');$('filter').value=$('query').value='';list()
 }catch(e){console.warn(e);errors.push(e.message==='size'?'Libro demasiado grande.':e.message==='storage'||e.name==='QuotaExceededError'?'No se pudo guardar el libro.':'No pude abrir '+file.name+'. Verificá el formato y la protección.')}
 finally{data?.doc?.destroy()}
 }
 busy=false;$('toast').hidden=true;if(errors.length)toast(errors.length===1?errors[0]:`Procesados: ${files.length-errors.length} de ${files.length}. Repetidos: ${errors.filter(e=>e.startsWith('Ya está')).length}. No se pudieron abrir o guardar: ${errors.filter(e=>!e.startsWith('Ya está')).length}.`);else if(progress)toast('Archivos procesados · '+files.length)
}
function strHeader(bytes){return String.fromCharCode(...bytes.subarray(0,1024))}
const scanner=setupScanner(add)
document.querySelectorAll('.add').forEach(btn=>btn.onclick=()=>{if(!busy&&!active)scanner.open()})
ondragover=e=>e.preventDefault();ondrop=e=>{e.preventDefault();if(!$("scanner").open)add([...e.dataTransfer.files])}
async function openBook(b){
 if(busy)return
 busy=true;modal.close()
 try{
 const bytes=await disk.read(b.id)
 book=b.type==='PDF'?await pdf(bytes):b.type==='EPUB'?epub(bytes):textBook(bytes,b.type)
 suggestNext=!b.finished;b.pending=false;b.added??=b.time;b.lastRead=Date.now()
 log.begin();active=b;comfortUI.enter();b.count=book.count;b.time=Date.now()
 if(b.manualType==null&&!b.study){b.study=await classify(book,b.title);b.manualType=false}
 window.WitchDevice?.readingMode?.(true);$('home').hidden=true;$('reader').hidden=false;$('title').textContent=b.title
 await show(b.page,b.offset)
 }catch(e){console.warn(e);toast('No se pudo recuperar la copia local.')}
 finally{busy=false}
}
const motion=pageMotion(view)
const cache=new Map()
let rendering=false,warmTimer,queued=0
function discard(key){
 const entry=cache.get(key)
 if(!entry)return
 cache.delete(key)
 for(const url of entry.urls)URL.revokeObjectURL(url)
}
function clearPages(){
 clearTimeout(warmTimer);gesture=null;queued=0;motion.cancel()
 for(const key of cache.keys())discard(key)
}
async function renderPage(source,page,zoom,width,urls){
 if(source.doc)return paint(source.doc,page,Math.floor(Math.min(1050,width)*zoom))
 const content=source.pages[page-1].part.cloneNode(true)
 content.style.fontSize=20*zoom+'px'
 for(const img of content.querySelectorAll('img')){
  const bytes=source.files[img.dataset.path];if(!bytes)continue
  img.src=URL.createObjectURL(new Blob([bytes]));urls.push(img.src)
 }
 for(const a of content.querySelectorAll('a')){
  const target=source.pages.findIndex(p=>p.path===a.dataset.ref)
  if(target>=0)a.onclick=()=>show(target+1)
 }
 await Promise.all([...content.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})))
 return content
}
const desktop=!window.DeviceBooks && !window.ReaderFiles
const paired=()=>desktop&&prefs.layout!=='single'&&view.clientWidth>=880&&active?.count>1
const firstPage=(page,pair)=>pair?page-(page-1)%2:page
const shownPair=()=>view.firstElementChild?.classList.contains('spread')
function targetPage(dir){
 const pair=shownPair()
 return firstPage(active.page,pair)+dir*(pair?2:1)
}
async function makeSpread(source,start,zoom,width,urls){
 const spread=el('div','','spread')
 let half=Math.min(740,Math.floor((width-48)/2))
 if(source.doc){
  const style=getComputedStyle(view)
  const usable=view.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)-56
  for(let n=start;n<=Math.min(start+1,source.count);n++){
   const page=await source.doc.getPage(n)
   const box=page.getViewport({scale:1})
   half=Math.min(half,Math.max(320,Math.floor(usable*box.width/box.height)))
  }
 }
 const leafWidth=source.doc?Math.floor(half*zoom):half
 spread.style.width=leafWidth*2+'px'
 for(const page of [start,start+1]){
  const side=el('section')
  spread.append(side)
  if(page>source.count){side.setAttribute('aria-hidden','true');continue}
  side.dataset.page=page;side.setAttribute('aria-label','Página '+page)
  side.append(await renderPage(source,page,zoom,half,urls))
 }
 return spread
}
function prepare(page){
 const width=view.clientWidth,zoom=active.zoom,pair=paired()
 page=firstPage(page,pair)
 const key=[page,width,zoom,pair,pair&&book.doc?view.clientHeight:0].join('/')
 let entry=cache.get(key)
 if(!entry){
  entry={page,width,zoom,urls:[]}
  cache.set(key,entry)
  entry.ready=(pair?makeSpread:renderPage)(book,page,zoom,width,entry.urls).catch(e=>{
   if(cache.get(key)===entry)discard(key)
   throw e
  })
 }
 return entry.ready
}
function warmPages(b,direction){
 clearTimeout(warmTimer)
 const width=view.clientWidth,zoom=b.zoom
 // Bound the number of decoded canvases on high-DPI devices.
 const large=book.doc&&width*zoom*Math.min(devicePixelRatio,2)>1650
 for(const [key,entry] of cache){
  if(entry.width!==width||entry.zoom!==zoom||Math.abs(entry.page-b.page)>(large?0:1))discard(key)
 }
 const next=targetPage(direction||1)
 if(!large&&next>0&&next<=b.count)warmTimer=setTimeout(()=>{
  if(active===b&&!rendering&&!document.hidden)prepare(next).catch(()=>{})
 },125)
}
async function show(page,offset=0,direction=0,speed=0){
 const b=active;if(!b)return
 page=Math.max(1,Math.min(b.count,Math.round(page)||1))
 if(!direction){motion.cancel();gesture=null;queued=0}
 const token=++epoch
 rendering=true;$('selectionTools').hidden=true
 try{
 const content=await prepare(page)
 if(epoch!==token)return
 if(direction)await motion.finish(direction,content,speed)
 if(epoch!==token)return
 if(CSS.highlights)CSS.highlights.delete('found')
 if(direction===1&&page>b.page&&page+Number(content.classList.contains("spread"))>=b.count)b.finished=true
 view.replaceChildren(content);b.page=page;b.started=true;b.offset=offset
 view.scrollTo(0,offset*(view.scrollHeight-view.clientHeight))
 view.classList.toggle('pan',view.scrollWidth>view.clientWidth+2)
 if(!modal.open)view.focus({preventScroll:true})
 syncPosition();comfortUI.addInk();highlight();warmPages(b,direction)
 }catch(e){if(epoch===token){motion.cancel();console.warn(e);toast('Error al mostrar la página.')}}
 finally{
  if(epoch===token){
   rendering=false
   const next=queued;queued=0
   if(next)turn(next)
  }
 }
}
function syncPosition(){
 const b=active,pair=shownPair(),start=firstPage(b.page,pair)
 const end=Math.min(b.count,start+Number(pair))
 for(const side of view.querySelectorAll('.spread>[data-page]'))side.classList.toggle('current',Number(side.dataset.page)===b.page)
 $('unit').textContent=end>start?'Págs. '+start+'–'+end+' · Ir a':'Pág.'
 $('pos').value=b.page;$('pos').max=b.count;$('total').textContent='de '+b.count
 $('pct').textContent=pct(b)+'%';$('progress').value=pct(b)
 $('prev').disabled=start===1;$('next').disabled=end===b.count
 comfortUI.position();save(b);updateBookmark()
}
view.addEventListener('pointerdown',e=>{
 const page=Number(e.target.closest('[data-page]')?.dataset.page)
 if(!rendering&&active&&shownPair()&&page&&page!==active.page){
  active.page=page;syncPosition()
 }
})
view.onscroll=()=>{if(active&&!rendering){active.offset=view.scrollTop/Math.max(1,view.scrollHeight-view.clientHeight);save(active)}}
function turn(dir,speed=0){
 if(!active||modal.open||comfortUI.drawing())return
 if(rendering){queued=dir;return}
 if(targetPage(dir)<1||targetPage(dir)>active.count)return
 show(targetPage(dir),0,dir,speed)
}
$('prev').onclick=()=>turn(-1);$('next').onclick=()=>turn(1)
$('pos').onchange=e=>show(+e.target.value)
$('pos').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
$('theme').onclick=$('appearance').onclick=settings
function back(){
 log.tick()
 if($("scanner").open){scanner.close();return true}
 if($('witchLink')?.open){$('witchLink').dispatchEvent(new Event('cancel',{cancelable:true}))&&$('witchLink').close();return true}
 if(modal.open){menuBack();return true}
 if(!active)return false
 if(comfortUI.drawing()){comfortUI.finishInk();return true}
 if($('reader').classList.contains('focus')){toggleFocus();return true}
 comfortUI.leave()
 const closedBook=active
 ++epoch;rendering=false;clearPages();book?.doc?.destroy();active=book=null;view.replaceChildren()
 $('reader').hidden=$('selectionTools').hidden=true;window.WitchDevice?.readingMode?.(false);$('home').hidden=false;list();if(suggestNext)shelf.suggest(closedBook);return true
}
window.readerBack=back;$('back').onclick=back
onkeydown=e=>{if(!active||modal.open||e.target.tagName==='INPUT')return
 if(e.key==='Escape')back()
 if(e.key.toLowerCase()==='f'&&(e.ctrlKey||e.metaKey)){e.preventDefault();findText()}
 if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();advance()}
 if(e.key==='ArrowRight')$('next').click()
 if(e.key==='ArrowLeft')$('prev').click()
}
let resize
onresize=()=>{clearTimeout(resize);const original=active;resize=setTimeout(()=>{if(active&&active===original&&(book.doc||desktop)&&!rendering&&!comfortUI.drawing())show(active.page,active.offset)},220)}
let selection
document.addEventListener('selectionchange',()=>{
 const s=getSelection()
 if(!active||modal.open||!s.rangeCount||!s.toString().trim()||!view.contains(s.anchorNode)||!view.contains(s.focusNode)){$('selectionTools').hidden=true;return}
 const r=s.getRangeAt(0),prefix=document.createRange()
 const root=r.startContainer.parentElement.closest('[data-page]')||view
 if(!root.contains(r.endContainer)){$('selectionTools').hidden=true;return}
 prefix.selectNodeContents(root);prefix.setEnd(r.startContainer,r.startOffset)
 selection={page:Number(root.dataset.page)||active.page,offset:active.offset,start:prefix.toString().length,text:r.toString(),quote:true}
 $('selectionTools').hidden=false
})
function highlight(){
 if(!CSS.highlights)return
 const groups=new Map()
 for(const name of [...CSS.highlights.keys()])if(name.startsWith('quote-'))CSS.highlights.delete(name)
 for(const root of shownPair()?view.querySelectorAll('.spread>[data-page]'):[view]){
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[]
 let n,i=0
 while(n=walker.nextNode()){nodes.push({n,i});i+=n.length}
 for(const note of active.notes.filter(n=>n.quote&&n.page===(Number(root.dataset.page)||active.page))){
 const end=note.start+note.text.length
 const a=nodes.find(x=>x.i+x.n.length>note.start),b=nodes.find(x=>x.i+x.n.length>=end)
 if(!a||!b)continue
 const range=new Range();range.setStart(a.n,note.start-a.i);range.setEnd(b.n,end-b.i)
 const color=quoteColor(note)
 if(!groups.has(color))groups.set(color,new Highlight())
 groups.get(color).add(range)
 }
 }
 let rules=''
 for(const [color,marks] of groups){
  const name='quote-'+color.slice(1)
  CSS.highlights.set(name,marks)
  rules+='::highlight('+name+'){background-color:'+color+($('reader').classList.contains('original')&&book.doc||prefs.mode!=='night'?'9c':'66')+';text-decoration:underline '+color+';}'
 }
 quoteStyle.textContent=rules
}
$('selectionTools').onpointerdown=e=>e.preventDefault()
const quoteStyle=el('style');document.head.append(quoteStyle)
const colors=[['Baja','#a6e7bb'],['Media','#ffe392'],['Alta','#ffa6ac']]
function quoteColor(n){return typeof n.color==='string'&&/^#[a-f0-9]{6}$/i.test(n.color)?n.color:colors[1][1]}
function colorDialog(note,edit=false){
 const palette=el('div','','palette')
 let chosen=quoteColor(note)
 const custom=el('input');custom.type='color';custom.value=colors.some(c=>c[1]===chosen)?'#bda9ff':chosen
 custom.setAttribute('aria-label','Color personalizado')
 function choose(value){
  chosen=value
  for(const item of palette.children)item.setAttribute('aria-pressed',String(item.dataset.color===value))
 }
 for(const [label,color] of colors){
  const button=action(label,()=>choose(color)),dot=el('span')
  button.dataset.color=color;dot.style.backgroundColor=color;button.prepend(dot);palette.append(button)
 }
 const other=action('Otro',()=>{choose(custom.value);custom.click()})
 other.dataset.color=custom.value
 const swatch=el('span');swatch.style.backgroundColor=custom.value;other.prepend(swatch)
 custom.oninput=()=>{swatch.style.backgroundColor=other.dataset.color=custom.value;choose(custom.value)}
 palette.append(other);choose(chosen);custom.className='pick'
 const snippet=el('p',note.text,'snippet')
 dialog({back:edit?()=>notebook():null},el('h2','Importancia de la cita'),snippet,palette,custom,action(edit?'Cambiar color':'Guardar cita',()=>{
  const before=active.notes
  active.notes=edit?before.map(n=>n===note?{...n,color:chosen}:n):[{...note,color:chosen},...before]
  if(!save(active)){active.notes=before;modal.close();return}
  getSelection().removeAllRanges();highlight();$('selectionTools').hidden=true
  if(edit)notebook()
  else{modal.close();toast('Cita guardada en tu cuaderno.')}
 },'primary'))
}
view.addEventListener('contextmenu',e=>{if(active&&!modal.open)e.preventDefault()})
$('lookup').onclick=()=>{
 if(!selection)return
 let word=selection.text.trim().replace(/\s+/g,' ')
 if(word.length>80)word=prompt('¿Qué querés consultar en la RAE?',word.slice(0,80))?.trim()
 if(!word||word.length>80)return toast('Elegí hasta 80 caracteres.')
  if(window.WitchDevice)WitchDevice.dictionary(word)
  else if(window.readerScanKey)fetch('/dictionary?q='+encodeURIComponent(word),{method:'POST',headers:{'X-Reader':window.readerScanKey}}).then(r=>{if(!r.ok)toast('No se pudo abrir el navegador.')})
  else window.open('https://dle.rae.es/'+encodeURIComponent(word),'_blank','noopener,noreferrer')
}
$('cite').onclick=()=>{
 if(!selection)return
 const prior=active.notes.find(n=>n.quote&&n.page===selection.page&&n.start===selection.start&&n.text===selection.text)
 colorDialog(prior||selection,!!prior)
}
function notebook(edit){
 const topic=el('input')
 topic.placeholder='Materia o capítulo (opcional)';topic.maxLength=90;topic.value=edit?.topic||''
 topic.style.cssText='width:100%;margin:10px 0'
 const area=el('textarea');area.maxLength=10000;area.placeholder='Escribí una nota…';area.value=edit?.text||''
 dialog({page:true,back:edit?()=>notebook():null},el('h2','Cuaderno'),el('small','Página '+(edit?.page||active.page)),area,topic,action('Guardar nota',()=>{
 const text=area.value.trim();if(!text){area.focus();return}
 const old=edit?.text,oldTopic=edit?.topic
 if(edit){edit.text=text;edit.topic=topic.value.trim()}else active.notes.unshift({page:active.page,offset:active.offset,text,topic:topic.value.trim()})
 if(save(active))notebook();else if(edit){edit.text=old;edit.topic=oldTopic}else active.notes.shift()
 },'primary'))
 if(edit){details.append(action('Cancelar',()=>notebook()));area.focus();return}
 const filter=el('input');filter.placeholder='Buscar en el cuaderno';filter.type='search'
 filter.oninput=()=>details.querySelectorAll('aside').forEach(item=>item.hidden=!norm(item.textContent).includes(norm(filter.value)))
 details.append(action('Repasar tarjetas',comfortUI.review),action('Exportar apuntes',comfortUI.exportsMenu))
 if(active.notes.length)details.append(filter)
 if(!active.notes.length)details.append(el('p','Para guardar una cita, seleccioná texto en el libro.'))
 for(const note of active.notes){
 const item=el('aside'),buttons=el('div')
 buttons.append(action('Ir a pág. '+note.page,()=>{modal.close();show(note.page,note.offset)}))
 if(note.quote){
  item.style.borderLeft='4px solid '+quoteColor(note);item.style.paddingLeft='12px'
  buttons.append(action('Color',()=>colorDialog(note,true)))
 }
 if(!note.mark&&!note.question)buttons.append(action('Tarjeta',()=>comfortUI.createCard(note)))
 if(!note.quote&&!note.mark)buttons.append(action('Editar',()=>notebook(note)))
 buttons.append(action('Borrar',()=>dialog({back:()=>notebook()},el('h2','¿Borrar anotación?'),el('p',note.text),action('Cancelar',()=>notebook()),action('Borrar',()=>{
 const old=active.notes;active.notes=old.filter(n=>n!==note);if(!save(active))active.notes=old;highlight();notebook()
 },'primary'))))
 if(note.topic)item.append(el('small',note.topic))
 item.append(el('label',note.question|| (note.quote?'CITA · '+(colors.find(c=>c[1]===quoteColor(note))?.[0]||'Personalizada'):note.mark?'MARCADOR':'NOTA')),el('p',note.text),buttons);details.append(item)
 }
}
$('notes').onclick=()=>notebook()
async function init(){
 available=await disk.init()!==false
 if(!available){dialog(el('h2','Almacenamiento local'),el('p','Para guardar tu biblioteca abrí WitchReader desde localhost en Chrome o usá la APK. Consultá el README.'));return}
 for(const k of Object.keys(localStorage).filter(k=>k.startsWith('witchreader:'))){
 try{
 const b=JSON.parse(localStorage.getItem(k))
 if(b.series==null)Object.assign(b,saga(b.title))
 if(b.finished==null)b.finished=!!b.started&&b.count>1&&b.page===b.count
 if(b.study==null)b.study=studyHint(b.title,b.extra)
 books.set(b.id,b)
 const jpg=await disk.read(b.id+'.jpg');covers.set(b.id,URL.createObjectURL(new Blob([jpg])))
 }catch{}
 }
 list()
}
init().then(device.ready)

function backup(){
 if(!books.size){modal.close();return toast('Todavía no hay libros.')}
 const json=JSON.stringify({days:log.days,witchreader:1,books:[...books.values()]})
 if(window.ReaderFiles){
  for(let i=0;i<json.length;i+=30000)ReaderFiles.backup(json.slice(i,i+30000),i===0,i+30000>=json.length)
 }else{
  const a=el('a');a.download='WitchReader.json';a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 modal.close()
}
$('restore').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return
 try{
  if(file.size>12000000)throw Error()
  const data=JSON.parse(await file.text())
  if(data.witchreader!==1||!Array.isArray(data.books))throw Error()
  const matches=data.books.filter(b=>books.has(b.id)&&Number.isInteger(b.page)&&Array.isArray(b.notes)&&b.notes.every(n=>typeof n.text==='string'&&Number.isInteger(n.page)&&Number.isFinite(n.offset)&&(!n.quote||Number.isInteger(n.start))))
  if(!matches.length){modal.close();return toast('Primero importá los mismos libros de la copia.')}
  dialog(el('h2','Restaurar copia'),el('p','Se reemplazarán notas, citas y progreso de '+matches.length+' libros de tu biblioteca. Los demás quedan igual.'),action('Cancelar',()=>modal.close()),action('Restaurar',()=>{
   for(const record of matches){
    const b=books.get(record.id),updated={...b,pending:record.pending??b.pending,...(record.edited&&typeof record.title==='string'&&typeof record.author==='string'?{edited:true,title:record.title.slice(0,250),author:record.author.slice(0,250),subject:String(record.subject||'').slice(0,250)}:{}),...(record.groups||record.favorite!=null||record.series!=null?grouping(record):{}),finished:record.finished??(record.started&&record.page===b.count&&b.count>1),manualType:record.manualType??b.manualType,study:record.study===true||record.study==null&&!!b.study,started:!!record.started,page:Math.min(b.count,Math.max(1,record.page)),offset:Number.isFinite(record.offset)?record.offset:0,notes:record.notes}
    if(!save(updated)){modal.close();list();return}
    books.set(b.id,updated)
   }
   log.merge(data.days);list();modal.close();toast('Copia restaurada.')
  },'primary'))
 }catch{modal.close();toast('No se pudo leer la copia.')}
}

// Preferences are shared by the library and the reading view of this profile.
const prefs={layout:'auto',mode:'night',font:'serif',leading:1.8,original:false,...JSON.parse(localStorage.getItem('wr-options')||'{}')}
const comfortUI=comfort({$,el,action,dialog,toast,read:()=>active,save,turn,notebook,books,view,modal,details,
 render:()=>{if(active){clearPages();show(active.page,active.offset)}},
 settings,scanPage:()=>paint(book.doc,active.page,1500,true),
 async openReference(b){
  const bytes=await disk.read(b.id)
  const src=b.type==='PDF'?await pdf(bytes):b.type==='EPUB'?epub(bytes):textBook(bytes,b.type)
  return {...src,paint:(page,width,urls)=>renderPage(src,page,1,width,urls)}
 }
})
function applyPrefs(){
 document.documentElement.dataset.mode=prefs.mode==='amoled'?'night':prefs.mode
 document.documentElement.toggleAttribute('data-amoled',prefs.mode==='amoled')
 $('stage').style.setProperty('--face',prefs.font==='serif'?'Lora,Georgia,serif':'system-ui,sans-serif')
 $('stage').style.setProperty('--leading',prefs.leading)
 $('reader').classList.toggle('original',prefs.original)
 comfortUI.apply(prefs)
}
applyPrefs()
function settings(){
 dialog({page:true},el('h2',active?'Ajustes de lectura':'Apariencia'))
 const group=(title)=>{const box=el('section','','settingsGroup');box.append(el('h3',title,'settingsHeading'));details.append(box);return box}
 if(!active){
  const account=group('Dispositivo')
  const link=action('Perfiles, copias y WitchLink',device.menu,'menuRoute')
  link.setAttribute('aria-label','Perfiles, copias y WitchLink');link.append(el('small','Perfil, privacidad, color de acento y transferencias'))
  account.append(link)
 }
 const visual=group('Aspecto y página')

 if(active){
  const scale=el('div','','choice'),value=el('b')
  const adjust=delta=>{
   if(!active||rendering&&delta)return
   active.zoom=Math.min(3,Math.max(.7,+(active.zoom+delta).toFixed(2)))
   value.textContent=Math.round(active.zoom*100)+'%'
   minus.disabled=active.zoom<=.7;plus.disabled=active.zoom>=3
   if(delta)show(active.page,active.offset)
  }
  const minus=action('−',()=>adjust(-.15)),plus=action('+',()=>adjust(.15))
  minus.id='minus';plus.id='plus';minus.setAttribute('aria-label','Reducir');plus.setAttribute('aria-label','Ampliar')
  scale.append(minus,value,plus);adjust(0)
  visual.append(el('h4',book.doc?'Zoom':'Tamaño de letra'),scale)
 }
 function choices(label,field,options,target=visual){
  const row=el('div','',field==='mode'?'choice themeChoices':'choice')
  row.setAttribute('role','group');row.setAttribute('aria-label',label)
  for(const [value,name] of options){
   const button=action(name,()=>{
    const position=active?.offset||0
    prefs[field]=value;applyPrefs()
    if(field==='layout'&&active){clearPages();show(active.page,position)}
    if(active)highlight()
    if(active)view.scrollTop=position*(view.scrollHeight-view.clientHeight)
    try{localStorage.setItem('wr-options',JSON.stringify(prefs))}catch{toast('No se pudo guardar el ajuste.')}
    row.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
   })
   button.setAttribute('aria-label',name);button.setAttribute('aria-pressed',String(prefs[field]===value));if(field==='mode')button.dataset.preview=value;row.append(button)
  }
  target.append(el('h4',label),row)
 }
 if(desktop)choices('Páginas en pantalla','layout',[['auto','Libro abierto'],['single','Una página']])
 choices('Tema','mode',[['day','Claro'],['warm','Sepia'],['night','Nocturno'],['amoled','AMOLED']])
 if(!active||book.doc)choices('Colores del PDF','original',[[false,'Según el tema'],[true,'Originales']])
 if(!active||!book.doc){
  const text=group('Tipografía y composición')
  choices('Tipografía del EPUB','font',[['serif','Lora'],['sans','Sistema'],['dys','OpenDyslexic']],text)
  choices('Márgenes','margin',[[3,'Estrechos'],[0,'Normales'],[11,'Amplios']],text)
  choices('Interlineado del EPUB','leading',[[1.45,'Compacto'],[1.8,'Normal'],[2.15,'Amplio']],text)
 }
 comfortUI.actions(!!book?.doc,group(active?'Herramientas de lectura':'Pantalla y accesibilidad'))
 details.append(action('Listo',()=>modal.close(),'primary menuDone'))
}
function updateBookmark(){
 const marked=active.notes.some(n=>n.mark&&n.page===active.page)
 $('bookmark').setAttribute('aria-pressed',String(marked))
 $('bookmark').title=marked?'Quitar marcador':'Marcar página';$('bookmark').setAttribute('aria-label',$('bookmark').title)
}
$('bookmark').onclick=()=>{
 if(rendering)return
 const b=active,old=b.notes
 const marked=old.some(n=>n.mark&&n.page===b.page)
 b.notes=marked?old.filter(n=>!n.mark||n.page!==b.page):[{mark:true,text:'Página '+b.page,page:b.page,offset:b.offset},...old]
 if(save(b))toast(marked?'Marcador quitado':'Página marcada en el cuaderno')
 else b.notes=old
 updateBookmark()
}
function toggleFocus(){
 const hide=$('reader').classList.toggle('focus')
 for(const bar of $('reader').querySelectorAll('header,nav'))bar.inert=hide
 view.focus({preventScroll:true})
}

function advance(){
 if(view.scrollHeight-view.clientHeight-view.scrollTop>3)view.scrollBy(0,view.clientHeight*.88)
 else turn(1)
}
let gesture,ignoreClick=0
function stopDrag(){
 if(gesture?.dir)motion.rollback()
 gesture=null
}
view.addEventListener('touchstart',e=>{
 stopDrag()
 ignoreClick=0
 const t=e.touches[0]
 if(comfortUI.drawing()||e.touches.length!==1||!getSelection().isCollapsed||modal.open||rendering||!active)return
 gesture={x:t.clientX,y:t.clientY,at:performance.now(),left:view.scrollLeft,max:view.scrollWidth-view.clientWidth,width:view.clientWidth}
},{passive:true})
view.addEventListener('touchcancel',stopDrag)
view.addEventListener('touchmove',e=>{
 const g=gesture
 if(!g)return
 if(e.touches.length!==1||!getSelection().isCollapsed||rendering||modal.open)return stopDrag()
 const t=e.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y
 if(!g.dir){
  if(Math.max(Math.abs(dx),Math.abs(dy))<9)return
  if(Math.abs(dx)<Math.abs(dy)*1.4||(dx<0?g.left<g.max-2:g.left>2))return stopDrag()
  const dir=dx<0?1:-1
  if(targetPage(dir)<1||targetPage(dir)>active.count)return stopDrag()
  g.dir=dir
  prepare(targetPage(dir)).then(content=>{
   if(gesture===g){g.content=content;motion.drag(dir,content,g.fraction)}
  }).catch(()=>{if(gesture===g)stopDrag()})
 }
 if(e.cancelable)e.preventDefault()
 g.fraction=Math.max(0,-dx*g.dir/g.width)
 if(g.content)motion.drag(g.dir,g.content,g.fraction)
},{passive:false})
view.addEventListener('touchend',e=>{
 const g=gesture
 if(!g||!getSelection().isCollapsed||e.touches.length||modal.open||rendering)return stopDrag()
 const t=e.changedTouches[0],dx=t.clientX-g.x,dy=t.clientY-g.y
 const dir=g.dir||(dx<0?1:-1),distance=-dx*dir
 if(!g.dir&&(Math.abs(dx)<Math.abs(dy)*1.5||(dir===1?g.left<g.max-2:g.left>2)))return stopDrag()
 if(!g.dir&&Math.abs(dx)<12)return stopDrag()
 if(e.cancelable)e.preventDefault()
 ignoreClick=performance.now()+350
 const speed=distance/Math.max(1,performance.now()-g.at)
 if(distance>=Math.min(94,g.width*.22)||(distance>32&&speed>.4)){
  gesture=null;turn(dir,speed)
 }else stopDrag()
},{passive:false})
view.addEventListener('click',e=>{
 if(comfortUI.drawing()||performance.now()<ignoreClick||!active||!getSelection().isCollapsed||e.target.closest('a')||!$('selectionTools').hidden)return
 toggleFocus()
})
const norm=text=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
function locate(query){
 const walker=document.createTreeWalker(view.querySelector('[data-page="'+active.page+'"]')||view,NodeFilter.SHOW_TEXT)
 let text='',nodes=[],node
 while(node=walker.nextNode()){nodes.push([node,text.length]);text+=node.data}
 const i=norm(text).indexOf(query)
 if(i<0)return
 const start=nodes.find(([n,k])=>k+n.length>i),end=nodes.find(([n,k])=>k+n.length>=i+query.length)
 if(!start||!end)return
 const range=new Range();range.setStart(start[0],i-start[1]);range.setEnd(end[0],i+query.length-end[1])
 if(CSS.highlights)CSS.highlights.set('found',new Highlight(range))
 const rect=range.getBoundingClientRect()
 view.scrollBy(rect.left-view.clientWidth/2,rect.top-view.getBoundingClientRect().top-view.clientHeight/3)
}
function findText(){
 const input=el('input'),status=el('small'),results=el('div')
 input.type='search';input.placeholder='Palabra o frase';input.maxLength=150
 const form=el('form'),submit=action('Buscar',null,'primary')
 form.append(input,submit)
 dialog({page:true},el('h2','Buscar en el libro'),form,status,results)
 input.focus()
 let run=0
 form.onsubmit=async event=>{
  event.preventDefault()
  const q=norm(input.value.trim()),token=++run
  results.replaceChildren();status.textContent=''
  if(!q)return
  let hits=0
  try{
   for(let p=1;p<=active.count;p++){
    if(token!==run||!input.isConnected||!modal.open)return
    if(p%12===1){status.textContent='Buscando · '+p+' de '+active.count;await new Promise(done=>setTimeout(done,1))}
    if(token!==run||!input.isConnected||!modal.open)return
    let text
    if(book.doc){
     const data=await (await book.doc.getPage(p)).getTextContent()
     text=data.items.map(i=>i.str).join(' ')
    }else text=book.pages[p-1].part.textContent
    const index=norm(text).indexOf(q)
    if(index<0)continue
    const result=action(text.slice(Math.max(0,index-42),index+q.length+75),async()=>{
     run++;modal.close();await show(p);if(active)locate(q)
    },'result')
    result.prepend(el('b','Página '+p));results.append(result)
    hits++
   }
   if(token===run)status.textContent=hits?hits+' pág. con coincidencias':'Sin resultados en el texto disponible'
  }catch{if(token===run)status.textContent='Búsqueda interrumpida.'}
 }
}
$('find').onclick=findText
for(const button of document.querySelectorAll('button[title]'))button.setAttribute('aria-label',button.title)
