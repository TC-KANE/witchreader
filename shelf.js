import {localStorage} from './space'
import * as disk from './storage'
const collator=new Intl.Collator('es',{numeric:true,sensitivity:'base'})
const series=b=>b.series?.trim().normalize().toLowerCase()
const compare=(a,b)=>(a.volume??Infinity)-(b.volume??Infinity)||collator.compare(a.title,b.title)
export function shelfTools({$,el,dialog,action,books,save,covers,cover,preview,list,toast,openBook,info}){
 const key='wr-shelf'
 const prefs={sort:'recent',stack:false,layout:'grid'}
 try{Object.assign(prefs,JSON.parse(localStorage.getItem(key)))}catch{}
 let pending=false
 const reset=action('Pendientes ×',()=>{pending=false;list()},'pendingFilter')
 reset.setAttribute('aria-label','Quitar filtro de pendientes')
 $('grid').before(reset)
 $('organize').onclick=()=>{
  const sort=el('select')
  sort.setAttribute('aria-label','Ordenar por')
  for(const [id,title] of Object.entries({recent:'Actividad reciente',title:'Título',author:'Autor',added:'Fecha de incorporación',read:'Última lectura'}))sort.add(new Option(title,id))
  sort.value=prefs.sort
  const layout=el('div','','choice')
  let view=prefs.layout
  for(const [type,name] of [['grid','Cuadrícula'],['list','Lista']]){
   const btn=action(name,()=>{view=type;for(const item of layout.children)item.setAttribute('aria-pressed',item===btn)})
   btn.setAttribute('aria-pressed',type===view);layout.append(btn)
  }
  const toggle=(name,on)=>{
   const btn=action(name,()=>btn.setAttribute('aria-pressed',btn.getAttribute('aria-pressed')!=='true'))
   btn.setAttribute('aria-pressed',on)
   return btn
  }
  const pile=toggle('Agrupar sagas',prefs.stack),planned=toggle('Solo pendientes',pending)
  sort.className='shelfOrder'
  const section=(title,...items)=>{const block=el('section','','settingsGroup');block.append(el('h3',title,'settingsHeading'),...items);return block}
  pile.className=planned.className='menuToggle'
  dialog({page:true},el('h2','Organizar biblioteca'),section('Ordenar por',sort),section('Vista de la biblioteca',layout),section('Filtros',pile,planned),
   action('Aplicar',()=>{
    prefs.sort=sort.value;prefs.layout=view;prefs.stack=pile.getAttribute('aria-pressed')==='true'
    pending=planned.getAttribute('aria-pressed')==='true'
    try{localStorage.setItem(key,JSON.stringify(prefs))}catch{toast('No se pudo guardar la vista.')}
    $('modal').close();list()
   },'primary'))
 }
 function arrange(source,grid){
  const selected=$('filter').value.startsWith('s')
  grid.classList.toggle('rows',prefs.layout==='list')
  reset.hidden=!pending
  const sort={title:(a,b)=>collator.compare(a.title,b.title),author:(a,b)=>collator.compare(a.author,b.author)||collator.compare(a.title,b.title),
   added:(a,b)=>(b.added||b.time)-(a.added||a.time),read:(a,b)=>(b.started?b.lastRead||b.time:0)-(a.started?a.lastRead||a.time:0)}
  if(!selected&&sort[prefs.sort])source.sort(sort[prefs.sort])
  const groups=new Map(),result=[]
  for(const b of source){
   if(pending&&!b.pending)continue
   const key=series(b)
   if(!key||selected||!prefs.stack){result.push([b]);continue}
   if(!groups.has(key)){const group=[];groups.set(key,group);result.push(group)}
   groups.get(key).push(b)
  }
  return result.map(group=>group.length===1?group:group.sort(compare))
 }
 function stack(group){
  const b=group[0]
  const btn=action('',()=>{
   const choices=group.map(book=>action((book.volume!=null?book.volume+' · ':'')+book.title+(book.finished?' ✓':''),()=>openBook(book),'result'))
   dialog(el('h2',b.series),el('p','Elegí un tomo para leer o desplegá la saga en tu biblioteca.'),action('Desplegar saga',()=>{
    $('filter').value='s'+series(b);$('modal').close();list()
   },'primary'),...choices)
  },'card stack')
  btn.append(cover(b),el('b',b.series),el('em',group.length+' tomos'))
  return btn
 }
 function edit(b){
  const field=(name,value)=>{
   const i=el('input');i.placeholder=name;i.setAttribute('aria-label',name);i.value=value||'';i.maxLength=250;return i
  }
  const title=field('Título',b.title),author=field('Autor',b.author),subject=field('Género',b.subject)
  const original=cover(b),input=el('input'),choose=action('Cambiar portada',()=>input.click())
  input.type='file';input.accept='image/png,image/jpeg,image/webp';input.hidden=true
  let jpg
  input.onchange=async()=>{
   const file=input.files[0]
   if(!file)return
   apply.disabled=choose.disabled=true
   try{
    if(file.size>12*1024*1024||!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error()
    jpg=await preview({cover:new Uint8Array(await file.arrayBuffer())})
    const img=new Image(),url=URL.createObjectURL(new Blob([jpg]))
    img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;original.replaceChildren(img)
   }catch{choose.textContent='Elegí JPG, PNG o WebP de hasta 12 MB.'}
   finally{apply.disabled=choose.disabled=false}
  }
  const apply=action('Guardar ficha',async()=>{
   if(!title.value.trim()){title.focus();return}
   apply.disabled=true
   const updated={...b,title:title.value.trim(),author:author.value.trim()||'Autor desconocido',subject:subject.value.trim(),edited:true}
   try{
    if(jpg){
     await disk.write(b.id+'.jpg',jpg)
     URL.revokeObjectURL(covers.get(b.id));covers.set(b.id,URL.createObjectURL(new Blob([jpg])))
    }
    if(save(updated)){Object.assign(b,updated);$('modal').close();list()}
   }catch{apply.textContent='No se pudo guardar. Reintentar'}
   finally{apply.disabled=false}
  },'primary')
  dialog({page:true,back:()=>info(b)},el('h2','Editar ficha'),original,input,choose,title,author,subject,apply)
 }
 function actions(b){
  return [action(b.pending?'Quitar de pendientes':'Agregar a pendientes',()=>{
   const next={...b,pending:!b.pending}
   if(save(next)){Object.assign(b,next);$('modal').close();list()}
  }),action('Editar ficha',()=>edit(b))]
 }
 function suggest(b){
  if(!series(b)||!b.finished||b.volume==null)return
  const next=[...books.values()].filter(x=>series(x)===series(b)&&x.volume>b.volume&&!x.finished).sort(compare)[0]
  if(next)dialog(el('h2','Seguí con la saga'),el('p',next.title),cover(next),action('Abrir siguiente tomo',()=>openBook(next),'primary'),action('Más tarde',()=>$('modal').close()))
 }
 return {pending:()=>pending,arrange,actions,stack,suggest,clear(){pending=false}}
}
