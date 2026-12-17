const $=id=>document.getElementById(id)
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const android=window.DeviceBooks
async function call(action,id=0,index=0){
 if(android){
  if(action==='page')return JSON.parse(android.page(id,index))
  if(action==='start')return android.start()
  return android[action](id)
 }
 const response=await fetch('/scan/'+action+'?id='+id+'&index='+index,{
  method:'POST',headers:{'X-Reader':window.readerScanKey}
 })
 if(!response.ok)throw Error('scan')
 return action==='read'?response.arrayBuffer():response.json()
}

async function read(id,row){
 if(!android)return call('read',id,row.index)
 if(!android.open(id,row.index))throw Error('open')
 try{
  const bytes=new Uint8Array(row.size)
  for(let i=0,n=0;i<bytes.length;){
   const chunk=atob(android.read(id))
   if(!chunk.length||i+chunk.length>bytes.length)throw Error('read')
   for(let j=0;j<chunk.length;j++)bytes[i++]=chunk.charCodeAt(j)
   if(++n%6===0)await wait(0)
  }
  return bytes.buffer
 }finally{android.close(id)}
}

export function setupScanner(add){
 const dialog=$('scanner'),list=$('scanRows'),query=$('scanQuery'),format=$('scanType')
 const state=$('scanState'),all=$('scanAll'),confirm=$('scanImport'),stop=$('scanStop')
 const access=$('scanAccess'),help=$('scanHelp')
 const selected=new Set()
 let rows=[],visible=[],limit=100,current,importing=false
 function controls(){
  const choices=visible.filter(r=>!r.error)
  all.disabled=!choices.length
  all.textContent=choices.every(r=>selected.has(r))&&choices.length?'Desmarcar lista':'Marcar lista'
  confirm.textContent='Importar ('+selected.size+')'
  confirm.disabled=!selected.size
 }
 function render(incremental=false){
  const wasFull=visible.length>limit
  const term=normalize(query.value.trim())
  visible=rows.filter(r=>(!format.value||r.type===format.value)&&(!term||r.key.includes(term)))
  const s=current
  state.textContent=(s.running?'Buscando… · ':s.stopped?'Búsqueda detenida · ':'')+
   (rows.length?visible.length+' de '+rows.length+' archivos':s.running?'0 archivos':s.started?'Sin resultados':'Sin archivos seleccionados')+
   (s.skipped?' · Algunas carpetas sin acceso':'')
  stop.hidden=!s.running||s.stopped
  controls()
  if(incremental&&wasFull)return
  const fragment=document.createDocumentFragment()
  for(const row of visible.slice(0,limit)){
   const label=document.createElement('label'),box=document.createElement('input')
   const text=document.createElement('span'),meta=document.createElement('small')
   box.type='checkbox';box.disabled=!!row.error;box.checked=selected.has(row)
   box.onchange=()=>{if(box.checked)selected.add(row);else selected.delete(row);controls()}
   text.textContent=row.name
   meta.textContent=[row.type,row.error||(row.size<1048576?Math.ceil(row.size/1024)+' KB':(row.size/1048576).toFixed(1)+' MB'),row.folder].filter(Boolean).join(' · ')
   text.append(meta);label.append(box,text);fragment.append(label)
  }
  if(visible.length>limit){
   const more=document.createElement('button')
   more.textContent='Mostrar más';more.onclick=()=>{limit+=100;render()}
   fragment.append(more)
  }
  list.replaceChildren(fragment)
 }
 function append(file,folder,id){
  const {name,size}=file
  if(!/\.(epub|pdf|txt|fb2|mobi)$/i.test(name))return
  rows.push({name,size,folder,type:name.split('.').pop().toUpperCase(),key:normalize(name+' '+folder),
   error:!size?'Archivo vacío':/\.(txt|fb2)$/i.test(name)&&size>16*1024*1024?'Supera 16 MB':size>128*1024*1024?'Supera 128 MB':'',
   arrayBuffer:id?()=>read(id,file):()=>file.arrayBuffer()})
 }
 async function scan(){
  const s=current
  if(!s||s.started||importing)return
  s.started=s.running=true
  access.hidden=true
  help.textContent='Buscamos PDF, EPUB, TXT, FB2 y MOBI en las carpetas accesibles. Solo se copiarán los que marques. Máximo 128 MB por archivo. TXT y FB2 admiten 16 MB.'
  render()
  try{
   s.id=await call('start')
   if(!(s.id>0))throw Error('permission')
   if(s!==current){await call('clear',s.id);return}
   if(s.stopped)await call('stop',s.id)
   let offset=0
   while(s===current&&!importing){
    const page=await call('page',s.id,offset)
    if(s!==current||importing)return
    for(const file of page.items)append(file,file.folder,s.id)
    offset+=page.items.length
    s.running=!page.done;s.skipped=page.skipped
    if(page.items.length||page.done)render(true)
    if(page.done)return
    await wait(page.items.length===120?30:300)
   }
  }catch{
   if(s!==current||importing)return
   s.running=false;help.textContent='No se pudo completar la búsqueda. Podés elegir archivos manualmente.';render()
  }
 }
 stop.onclick=()=>{
  current.stopped=true;stop.hidden=true
  if(current.id)call('stop',current.id).catch(()=>{})
 }
 function close(){
  if(importing||!current)return
  if(current.id>0)call('clear',current.id).catch(()=>{})
  current=null;selected.clear();rows=[];visible=[];list.replaceChildren();dialog.close()
 }
 dialog.oncancel=e=>{e.preventDefault();close()}
 $('scanClose').onclick=close
 access.onclick=()=>android.request()
 window.scanPermissionResult=allowed=>{
  if(!current||importing)return
  if(allowed)scan()
  else help.textContent='Sin permiso de búsqueda. Podés elegir archivos manualmente o volver a permitir el acceso.'
 }
 $('scanPick').onclick=()=>$('files').click()
 $('scanFolder').onclick=()=>$('folderFiles').click()
 for(const input of [$('files'),$('folderFiles')])input.onchange=()=>{
  if(current&&!importing){
   const before=rows.length
   for(const f of input.files)append(f,f.webkitRelativePath?.slice(0,-f.name.length)||'')
   if(before===rows.length)help.textContent='No se encontraron archivos PDF, EPUB, TXT, FB2 o MOBI en tu selección.'
   else{
    const picked=rows.splice(before)
    rows=picked.concat(rows)
    query.value=format.value='';limit=100;render();list.scrollTop=0
   }
  }
  input.value=''
 }
 query.oninput=format.onchange=()=>{limit=100;list.scrollTop=0;render()}
 all.onclick=()=>{
  const choices=visible.filter(r=>!r.error)
  const remove=choices.every(r=>selected.has(r))
  for(const row of choices)if(remove)selected.delete(row);else selected.add(row)
  render()
 }
 confirm.onclick=async()=>{
  if(importing||!selected.size)return
  importing=true
  if(current.id)call('stop',current.id).catch(()=>{})
  dialog.setAttribute('aria-busy','true')
  const controls=dialog.querySelectorAll('button,input,select')
  controls.forEach(c=>c.disabled=true)
  let n=0
  try{await add([...selected],name=>state.textContent='Importando '+(++n)+' de '+selected.size+' · '+name)}
  finally{
   dialog.removeAttribute('aria-busy')
   controls.forEach(c=>c.disabled=false)
   importing=false;close()
  }
 }
 function open(){
  current={};limit=100;query.value=format.value=''
  const desktop=!!window.readerScanKey
  $('scanFolder').hidden=!!android||desktop
  access.hidden=!android||android.allowed()
  help.textContent=android?(android.broad()?
   'Para buscar en el almacenamiento compartido, Android pide acceso a todos los archivos, incluida la escritura. WitchReader no modifica los originales. También podés elegir archivos sin dar este permiso.':
   'Permití leer el almacenamiento compartido para buscar PDF, EPUB, TXT, FB2 y MOBI o elegí archivos manualmente.'):
   'Elegí una carpeta para buscar PDF, EPUB, TXT, FB2 y MOBI en ella y sus subcarpetas, o elegí archivos individuales.'
  render();dialog.showModal();list.scrollTop=0
  if(desktop||(android&&access.hidden))scan()
 }
 return {open,close}
}
