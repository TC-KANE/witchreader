import {createIcons,Bookmark,Maximize,Minimize,Plus,Minus,ArrowLeft,SunMoon,ChevronRight,ChevronLeft,NotebookPen,X,ShieldCheck,Search,FolderOpen,CircleQuestionMark} from 'lucide'
import * as disk from './storage'
import {pdf,epub,paint} from './formats'
createIcons({icons:{Bookmark,Maximize,Minimize,Plus,Minus,ArrowLeft,SunMoon,ChevronRight,ChevronLeft,NotebookPen,X,ShieldCheck,Search,FolderOpen,CircleQuestionMark}})
const $=id=>document.getElementById(id),view=$('viewport'),modal=$('modal'),details=$('details')
function el(tag,text,cls){const e=document.createElement(tag);e.textContent=text||'';if(cls)e.className=cls;return e}
function action(label,fn,cls){const b=el('button',label,cls);b.onclick=fn;return b}
let timer
function toast(s){clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4400)}
function dialog(...children){details.replaceChildren(...children);if(!modal.open)modal.showModal();modal.scrollTop=0}
$('close').onclick=()=>modal.close()
$('help').onclick=()=>dialog(el('h2','Cómo leer'),action('Exportar anotaciones y progreso',backup),action('Restaurar copia',()=>document.getElementById('restore').click()),el('p','Elegí archivos PDF o EPUB sin protección. Tocá una portada para ver la ficha y leer. Usá las flechas o escribí el número de página.'),el('p','Seleccioná texto para guardar una cita. El cuaderno reúne tus citas y notas. En un PDF escaneado sin texto podés escribir notas.'),el('p','La lupa busca palabras en todo el libro. El marcador guarda la página en el cuaderno. En lectura sin distracciones tocá los bordes para cambiar de página o el centro para recuperar los controles.'),el('p','Cada perfil del dispositivo guarda su biblioteca. Borrar los datos de la aplicación o desinstalarla elimina las copias y anotaciones. Los originales quedan intactos.'))
const books=new Map(),covers=new Map()
let active,book,epoch=0,urls=[],busy=false,available=true
const key=b=>'witchreader:'+b.id
function save(b){try{localStorage.setItem(key(b),JSON.stringify(b));return true}catch{toast('No se pudo guardar. Revisá el espacio disponible.');return false}}
const pct=b=>b.started?Math.min(b.page===b.count?100:99,Math.round(b.page*100/b.count)):0
const progress=b=>b.started?'Pág. '+b.page+' de '+b.count+' · '+pct(b)+'%':'Sin empezar'
function cover(b){
 const wrap=el('div','','cover');wrap.append(el('span',b.title.slice(0,64)))
 if(covers.has(b.id)){const img=new Image();img.alt='Portada';img.src=covers.get(b.id);wrap.append(img)}
 return wrap
}
function list(){
 const n=books.size
 $('empty').hidden=!!n;$('shelf').hidden=$('more').hidden=!n
 const grid=$('grid');grid.replaceChildren()
 for(const b of [...books.values()].sort((a,b)=>b.time-a.time)){
  if($('filter').value&&$('filter').value!==b.type||!(b.title+' '+b.author).toLowerCase().includes($('query').value.toLowerCase()))continue
  const card=action('',()=>info(b),'card')
  card.append(cover(b),el('label',b.type),el('b',b.title),el('small',b.author),el('em',progress(b)))
  grid.append(card)
 }
 if(n&&!grid.children.length)grid.append(el('p','No hay coincidencias.'))
}
$('query').oninput=$('filter').onchange=list
function info(b){
 dialog(cover(b),el('h2',b.title),el('p',b.author),el('small',[b.type,b.count+(b.type==='PDF'?' páginas':' páginas de lectura'),b.size+' MB'].join(' · ')),el('div',b.extra),el('small',progress(b)+' · '+b.notes.length+' anotaciones'),action(b.started?'Continuar leyendo':'Leer ahora',()=>openBook(b),'primary'),action('Quitar de mi biblioteca',()=>dialog(el('h2','¿Quitar este libro?'),el('p','Se borrarán su copia local, progreso, notas y citas. Tu archivo original se conserva.'),action('Cancelar',()=>info(b)),action('Quitar libro y anotaciones',async()=>{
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
async function add(files){
 if(busy||active)return
 if(!available){toast('Abrí la versión web desde localhost para guardar archivos.');return}
 busy=true
 const errors=[]
 for(const file of files){
 let data
 try{
 toast('Abriendo '+file.name)
 if(file.size>128*1024*1024)throw Error('size')
 const bytes=new Uint8Array(await file.arrayBuffer())
 const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 if(books.has(id)){errors.push('Ya está en tu biblioteca.');continue}
 const type=strHeader(bytes).includes('%PDF-')?'PDF':'EPUB'
 data=type==='PDF'?await pdf(bytes.slice()):epub(bytes)
 const b={id,type,title:String(data.title||file.name.replace(/\.(pdf|epub)$/i,'')),author:String(data.author||'Autor desconocido'),extra:String(data.extra||'').slice(0,250),size:(file.size/1048576).toFixed(2),count:data.count,page:1,offset:0,zoom:1,time:Date.now(),notes:[]}
 const jpg=await preview(data).catch(()=>null)
 await disk.write(id,bytes)
 if(jpg){await disk.write(id+'.jpg',jpg);covers.set(id,URL.createObjectURL(new Blob([jpg])))}
 if(!save(b))throw Error('storage')
 books.set(id,b);$('filter').value=$('query').value='';list()
 }catch(e){console.warn(e);errors.push(e.message==='size'?'Libro demasiado grande.':e.message==='storage'||e.name==='QuotaExceededError'?'No se pudo guardar el libro.':'No pude abrir '+file.name+'. Verificá el formato y la protección.')}
 finally{data?.doc?.destroy()}
 }
 busy=false;$('toast').hidden=true;if(errors.length)toast(errors.join(' '))
}
function strHeader(bytes){return String.fromCharCode(...bytes.subarray(0,1024))}
document.querySelectorAll('.add').forEach(btn=>btn.onclick=()=>$('files').click())
$('files').onchange=e=>{add([...e.target.files]);e.target.value=''}
ondragover=e=>e.preventDefault();ondrop=e=>{e.preventDefault();add([...e.dataTransfer.files])}
async function openBook(b){
 if(busy)return
 busy=true;modal.close()
 try{
 const bytes=await disk.read(b.id)
 book=b.type==='PDF'?await pdf(bytes):epub(bytes)
 active=b;b.count=book.count;b.time=Date.now()
 $('home').hidden=true;$('reader').hidden=false;$('title').textContent=b.title
 await show(b.page,b.offset)
 }catch(e){console.warn(e);toast('No se pudo recuperar la copia local.')}
 finally{busy=false}
}
function clearUrls(){urls.forEach(u=>URL.revokeObjectURL(u));urls=[]}
let rendering=false
async function show(page,offset=0){
 const b=active;if(!b)return
 page=Math.max(1,Math.min(b.count,Math.round(page)||1))
 const token=++epoch
 rendering=true;$('cite').hidden=true
 try{
 let content
 if(book.doc)content=await paint(book.doc,page,Math.floor(Math.min(1050,view.clientWidth)*b.zoom))
 else{
 const {part}=book.pages[page-1];content=part.cloneNode(true);content.style.fontSize=20*b.zoom+'px'
 clearUrls()
 for(const img of content.querySelectorAll('img')){
  const bytes=book.files[img.dataset.path];if(!bytes)continue
  img.src=URL.createObjectURL(new Blob([bytes]));urls.push(img.src)
 }
 for(const a of content.querySelectorAll('a')){
  const target=book.pages.findIndex(p=>p.path===a.dataset.ref)
  if(target>=0)a.onclick=()=>show(target+1)
 }
 await Promise.all([...content.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})))
 }
 if(epoch!==token)return
 if(CSS.highlights)CSS.highlights.delete('found')
 view.replaceChildren(content);b.page=page;b.started=true;b.offset=offset
 view.scrollTo(0,offset*(view.scrollHeight-view.clientHeight));view.focus({preventScroll:true})
 $('unit').textContent='Pág.';$('pos').value=page;$('pos').max=b.count;$('total').textContent='de '+b.count
 $('pct').textContent=pct(b)+'%';$('progress').value=pct(b)
 $('prev').disabled=page===1;$('next').disabled=page===b.count
 save(b);highlight();updateBookmark()
 }catch(e){console.warn(e);toast('Error al mostrar la página.')}
 finally{if(epoch===token)rendering=false}
}
view.onscroll=()=>{if(active&&!rendering){active.offset=view.scrollTop/Math.max(1,view.scrollHeight-view.clientHeight);save(active)}}
$('prev').onclick=()=>show(active.page-1);$('next').onclick=()=>show(active.page+1)
$('pos').onchange=e=>show(+e.target.value)
$('pos').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
for(const id of ['plus','minus'])$(id).onclick=()=>{active.zoom=Math.min(3,Math.max(.7,+(active.zoom+(id==='plus'?.15:-.15)).toFixed(2)));show(active.page,active.offset)}
$('theme').onclick=$('appearance').onclick=settings
function back(){
 if(modal.open){modal.close();return true}
 if(!active)return false
 if($('reader').classList.contains('focus')){toggleFocus();return true}
 ++epoch;rendering=false;clearUrls();book?.doc?.destroy();active=book=null;view.replaceChildren()
 $('reader').hidden=$('cite').hidden=true;$('home').hidden=false;list();return true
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
onresize=()=>{clearTimeout(resize);resize=setTimeout(()=>{if(active&&book.doc&&!modal.open)show(active.page,active.offset)},220)}
let selection
document.addEventListener('selectionchange',()=>{
 const s=getSelection()
 if(!active||modal.open||!s.rangeCount||!s.toString().trim()||!view.contains(s.anchorNode)||!view.contains(s.focusNode)){$('cite').hidden=true;return}
 const r=s.getRangeAt(0),prefix=document.createRange()
 prefix.selectNodeContents(view);prefix.setEnd(r.startContainer,r.startOffset)
 selection={page:active.page,offset:active.offset,start:prefix.toString().length,text:r.toString(),quote:true}
 $('cite').hidden=false
})
function highlight(){
 if(!CSS.highlights)return
 const marks=new Highlight()
 const walker=document.createTreeWalker(view,NodeFilter.SHOW_TEXT),nodes=[]
 let n,i=0
 while(n=walker.nextNode()){nodes.push({n,i});i+=n.length}
 for(const note of active.notes.filter(n=>n.quote&&n.page===active.page)){
 const end=note.start+note.text.length
 const a=nodes.find(x=>x.i+x.n.length>note.start),b=nodes.find(x=>x.i+x.n.length>=end)
 if(!a||!b)continue
 const range=new Range();range.setStart(a.n,note.start-a.i);range.setEnd(b.n,end-b.i);marks.add(range)
 }
 CSS.highlights.set('citas',marks)
}
$('cite').onpointerdown=e=>e.preventDefault()
$('cite').onclick=()=>{
 if(!selection)return
 if(active.notes.some(n=>n.quote&&n.page===selection.page&&n.start===selection.start))return toast('Ya guardaste esta cita.')
 active.notes.unshift(selection)
 if(!save(active)){active.notes.shift();return}
 getSelection().removeAllRanges();highlight();toast('Cita guardada en tu cuaderno.')
}
function notebook(edit){
 const area=el('textarea');area.maxLength=10000;area.placeholder='Escribí una nota…';area.value=edit?.text||''
 dialog(el('h2','Cuaderno'),el('small','Página '+(edit?.page||active.page)),area,action('Guardar nota',()=>{
 const text=area.value.trim();if(!text){area.focus();return}
 const old=edit?.text
 if(edit)edit.text=text;else active.notes.unshift({page:active.page,offset:active.offset,text})
 if(save(active))notebook();else if(edit)edit.text=old;else active.notes.shift()
 },'primary'))
 if(edit){details.append(action('Cancelar',()=>notebook()));area.focus();return}
 const filter=el('input');filter.placeholder='Buscar en el cuaderno';filter.type='search'
 filter.oninput=()=>details.querySelectorAll('aside').forEach(item=>item.hidden=!norm(item.textContent).includes(norm(filter.value)))
 if(active.notes.length)details.append(filter)
 if(!active.notes.length)details.append(el('p','Para guardar una cita, seleccioná texto en el libro.'))
 for(const note of active.notes){
 const item=el('aside'),buttons=el('div')
 buttons.append(action('Ir a pág. '+note.page,()=>{modal.close();show(note.page,note.offset)}))
 if(!note.quote&&!note.mark)buttons.append(action('Editar',()=>notebook(note)))
 buttons.append(action('Borrar',()=>dialog(el('h2','¿Borrar anotación?'),el('p',note.text),action('Cancelar',()=>notebook()),action('Borrar',()=>{
 const old=active.notes;active.notes=old.filter(n=>n!==note);if(!save(active))active.notes=old;highlight();notebook()
 },'primary'))))
 item.append(el('label',note.quote?'CITA':note.mark?'MARCADOR':'NOTA'),el('p',note.text),buttons);details.append(item)
 }
}
$('notes').onclick=()=>notebook()
async function init(){
 available=await disk.init()!==false
 if(!available){dialog(el('h2','Almacenamiento local'),el('p','Para guardar tu biblioteca abrí WitchReader desde localhost en Chrome o usá la APK. Consultá el README.'));return}
 for(const k of Object.keys(localStorage).filter(k=>k.startsWith('witchreader:'))){
 try{
 const b=JSON.parse(localStorage.getItem(k));books.set(b.id,b)
 const jpg=await disk.read(b.id+'.jpg');covers.set(b.id,URL.createObjectURL(new Blob([jpg])))
 }catch{}
 }
 list()
}
init()

function backup(){
 if(!books.size){modal.close();return toast('Todavía no hay libros.')}
 const json=JSON.stringify({witchreader:1,books:[...books.values()]})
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
    const b=books.get(record.id),updated={...b,started:!!record.started,page:Math.min(b.count,Math.max(1,record.page)),offset:Number.isFinite(record.offset)?record.offset:0,notes:record.notes}
    if(!save(updated)){modal.close();list();return}
    books.set(b.id,updated)
   }
   list();modal.close();toast('Copia restaurada.')
  },'primary'))
 }catch{modal.close();toast('No se pudo leer la copia.')}
}

// Preferences are shared by the library and the reading view of this profile.
const prefs={mode:'night',font:'serif',leading:1.8,original:false,...JSON.parse(localStorage.getItem('wr-options')||'{}')}
function applyPrefs(){
 document.documentElement.dataset.mode=prefs.mode
 view.style.setProperty('--face',prefs.font==='serif'?'Lora,Georgia,serif':'system-ui,sans-serif')
 view.style.setProperty('--leading',prefs.leading)
 $('reader').classList.toggle('original',prefs.original)
}
applyPrefs()
function settings(){
 dialog(el('h2','Apariencia'))
 function choices(label,field,options){
  const row=el('div','','choice')
  for(const [value,name] of options){
   const button=action(name,()=>{
    const position=active?.offset||0
    prefs[field]=value;applyPrefs()
    if(active)view.scrollTop=position*(view.scrollHeight-view.clientHeight)
    try{localStorage.setItem('wr-options',JSON.stringify(prefs))}catch{toast('No se pudo guardar el ajuste.')}
    row.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
   })
   button.setAttribute('aria-pressed',String(prefs[field]===value));row.append(button)
  }
  details.append(el('h3',label),row)
 }
 choices('Tema','mode',[['day','Claro'],['warm','Sepia'],['night','Nocturno']])
 if(!active||book.doc)choices('Colores del PDF','original',[[false,'Según el tema'],[true,'Originales']])
 if(!active||!book.doc){
  choices('Tipografía del EPUB','font',[['serif','Lora'],['sans','Sistema']])
  choices('Interlineado del EPUB','leading',[[1.45,'Compacto'],[1.8,'Normal'],[2.15,'Amplio']])
 }
 details.append(action('Listo',()=>modal.close(),'primary'))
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
 const offset=active.offset
 $('reader').classList.toggle('focus')
 view.scrollTop=offset*(view.scrollHeight-view.clientHeight)
 view.focus({preventScroll:true})
}
$('focusMode').onclick=$('exitFocus').onclick=toggleFocus
function advance(){
 if(view.scrollHeight-view.clientHeight-view.scrollTop>3)view.scrollBy(0,view.clientHeight*.88)
 else if(active.page<active.count)show(active.page+1)
}
view.addEventListener('click',e=>{
 if(!$('reader').classList.contains('focus')||!getSelection().isCollapsed||e.target.closest('a'))return
 if(e.clientX>view.clientWidth*.72)advance()
 else if(e.clientX<view.clientWidth*.28){
  if(view.scrollTop>2)view.scrollBy(0,-view.clientHeight*.88)
  else if(active.page>1)show(active.page-1,1)
 }else toggleFocus()
})
const norm=text=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
function locate(query){
 const walker=document.createTreeWalker(view,NodeFilter.SHOW_TEXT)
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
 dialog(el('h2','Buscar en el libro'),form,status,results)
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
