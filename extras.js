import {localStorage as db,profile,profiles,switchTo,derive} from './space'
import {witchLink} from './witchlink'
import pkg from './package.json'
const manga=pkg.name.includes('manga'),base=manga?'witchmanga:':'witchreader:'
const colors={Carmesí:'',Amatista:'#7546b1',Bosque:'#146b58',Océano:'#205ea2',Ámbar:'#99511e'}
function accent(name){
 const style=document.documentElement.style
 if(colors[name])style.setProperty('--accent',colors[name])
 else style.removeProperty('--accent')
 document.documentElement.dataset.accent=colors[name]?name:'Carmesí'
}
accent(db.ink)
function vault(){
 return new Promise((ok,fail)=>{
  const r=indexedDB.open('witch-backup-'+profile,1)
  r.onupgradeneeded=()=>r.result.createObjectStore('snapshots')
  r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)
 })
}
async function store(key,value){
 const v=await vault()
 try{return await new Promise((ok,fail)=>{
  const t=v.transaction('snapshots',value?'readwrite':'readonly'),s=t.objectStore('snapshots')
  const req=value?s.put(value,key):s.get(key)
  t.oncomplete=()=>ok(req.result);t.onabort=()=>fail(t.error)
 })}finally{v.close()}
}
async function snapshot(force=false){
 const day=Math.floor(Date.now()/86400000)
 if(!force&&(db.autoCopy==='off'||+db.lastCopy===day))return
 const entries=Object.keys(db).filter(k=>k.startsWith(base))
 if(!entries.length)throw Error('Tu biblioteca está vacía.')
 const records=Object.fromEntries(entries.map(k=>[k,db.getItem(k)]))
 for(const k of Object.keys(db))if(/^(wr|wm)-(days|insights|person)$/.test(k))records[k]=db.getItem(k)
 await store(day%7,{at:Date.now(),records});db.lastCopy=day
}
export function extras({el,dialog,action,toast,backup,books,covers,active,openBook,settings}){
 const input=(label,type='text')=>{const e=el('input');e.placeholder=label;e.type=type;e.setAttribute('aria-label',label);e.style.cssText='width:100%;margin:6px 0';return e}
 const back=()=>action('Volver',menu)
 function people(){
  const name=input('Nombre del perfil');name.maxLength=32
  const options=Object.entries(profiles()).map(([id,text])=>{
   const b=action(text+(id===profile?' · Actual':''),()=>switchTo(id));b.disabled=id===profile;return b
  })
  dialog({page:true,back:menu},el('h2','Perfiles locales'),el('p','Cada perfil tiene su biblioteca y sus preferencias en este dispositivo.'),...options,name,action('Crear y cambiar',()=>{
   const text=name.value.trim()
   if(!text||Object.values(profiles()).some(v=>v.toLowerCase()===text.toLowerCase()))return toast('Elegí otro nombre.')
   switchTo(crypto.randomUUID(),text)
  },'primary'),back())
 }
 function lock(){
  const old=input('PIN actual','password'),pin=input('Nuevo PIN de 4 a 12 números','password'),again=input('Repetí el PIN','password')
  for(const i of [old,pin,again]){i.inputMode='numeric';i.maxLength=12}
  const valid=async()=>{
   if(!db.lockPIN)return true
   const {salt,hash}=JSON.parse(db.lockPIN)
   if(await derive(old.value,salt)===hash)return true
   toast('Revisá tu PIN actual.');return false
  }
  const actions=[action('Guardar PIN',async()=>{
   if(!await valid())return
   if(!/^\d{4,12}$/.test(pin.value)||pin.value!==again.value)return toast('Revisá que los dos PIN coincidan y tengan entre 4 y 12 números.')
   const salt=crypto.randomUUID()
   db.lockPIN=JSON.stringify({salt,hash:await derive(pin.value,salt)})
   window.refreshReading?.();lock();toast('PIN guardado.')
  },'primary')]
  if(db.lockPIN){
   if(window.WitchDevice?.canVerify())actions.push(action((db.deviceLock==='1'?'Desactivar':'Permitir')+' desbloqueo del dispositivo',async()=>{
    if(await valid()){db.deviceLock=db.deviceLock==='1'?'0':'1';lock()}
   }))
   actions.push(action('Quitar bloqueo',async()=>{if(await valid()){delete db.lockPIN;delete db.deviceLock;window.refreshReading?.();menu()}}))
  }
  dialog({page:true,back:menu},el('h2','Bloqueo del perfil'),el('p','Se pide al abrir o salir de la app. Protege el acceso en pantalla. Los archivos locales siguen sin cifrar. Guardá el PIN, no hay recuperación por correo.'),...(db.lockPIN?[old]:[]),pin,again,...actions,back())
 }
 async function copies(){
  const origin=document.getElementById('modalTitle').textContent
  try{
   const rows=(await Promise.all(Array.from({length:7},(_,i)=>store(i)))).filter(Boolean).sort((a,b)=>b.at-a.at)
   if(!document.getElementById('modal').open||document.getElementById('modalTitle').textContent!==origin)return
   dialog({page:true,back:menu},el('h2','Copias locales'),el('p','Se guarda una copia al día durante una semana mientras usás la app. Incluye progreso, notas y estadísticas. Los archivos se conservan por separado. Si desinstalás, se pierden las copias internas.'),
    action('Automáticas · '+(db.autoCopy==='off'?'No':'Sí'),()=>{db.autoCopy=db.autoCopy==='off'?'on':'off';copies()}),
    action('Guardar ahora',async()=>{try{await snapshot(true);copies()}catch(e){toast(e.message)}}),action('Exportar JSON',backup),
    ...rows.map(r=>action(new Date(r.at).toLocaleString('es-AR'),()=>dialog({back:copies},el('h2','¿Recuperar esta copia?'),el('p','Reemplazará las notas, el progreso y las estadísticas actuales. Solo afecta a obras que siguen en tu biblioteca.'),action('Cancelar',copies),action('Recuperar',async()=>{
     const previous={}
     try{
      for(const [k,value] of Object.entries(r.records)){
       let next=value
       if(k.startsWith(base)){
        const b=books.get(k.slice(base.length));if(!b)continue
        const item=JSON.parse(value)
        if(manga){item.offline=b.offline;item.adult=b.adult||item.adult}
        next=JSON.stringify(item)
       }
       previous[k]=db.getItem(k);db.setItem(k,next)
      }
      location.reload()
     }catch{for(const [k,v] of Object.entries(previous))v==null?db.removeItem(k):db.setItem(k,v);toast('No se pudo restaurar la copia.')}
    },'primary')))),back())
  }catch{toast('No hay almacenamiento disponible para las copias.')}
 }
 function update(){
  const url='https://github.com/TC-KANE/'+(manga?'WitchManga':'witchreader')+'/releases/latest'
  if(window.WitchDevice)WitchDevice.updates()
  else if(window.readerScanKey)fetch('/updates',{method:'POST',headers:{'X-Reader':window.readerScanKey}}).then(r=>{if(!r.ok)toast('No se pudo abrir GitHub.')})
  else window.open(url,'_blank','noopener,noreferrer')
 }
 function menu(){
  const row=el('div')
  row.className='accentChoices'
  for(const [name,color] of Object.entries(colors)){
   const swatch=action('',()=>{db.ink=name;accent(name);menu()})
   swatch.title=name;swatch.setAttribute('aria-label',name);swatch.setAttribute('aria-pressed',String(name===(db.ink||'Carmesí')))
   swatch.style.setProperty('--swatch',color||'#ac2346');swatch.className='accentChoice'
   if(name===(db.ink||'Carmesí'))swatch.textContent='✓'
   row.append(swatch)
  }
  const group=(title,...items)=>{const section=el('section','','settingsGroup');section.append(el('h3',title,'settingsHeading'),...items);return section}
  const route=(title,fn,hint)=>{const b=action(title,fn,'menuRoute');b.setAttribute('aria-label',title);b.append(el('small',hint));return b}
  const identity=el('div','','deviceIdentity')
  const avatar=el('div',(profiles()[profile]||'Perfil').trim().charAt(0).toUpperCase()||'P','deviceAvatar');avatar.setAttribute('aria-hidden','true')
  const data=el('div');data.append(el('b',profiles()[profile]||'Perfil'),el('small','Perfil local · Actividad privada'));identity.append(avatar,data)
  dialog({page:true,back:settings},el('h2','Mi dispositivo'),identity,
   group('Personalización',el('h4','Color de acento'),row),
   group('Cuenta y privacidad',route('Perfil · '+profiles()[profile],people,'Cambiar o crear un perfil'),route('Bloqueo del perfil',lock,'PIN y acceso al dispositivo')),
   group('Biblioteca y transferencia',route('Copias automáticas',copies,'Respaldo de tus notas y avances'),route('WitchLink · Transferir',witchLink,'Combinar bibliotecas locales')),
   group('Información',route('Última versión en GitHub ↗',update,'Comprobar actualizaciones'),el('small','Versión instalada · '+pkg.version),el('small','Powered By The Covenant · WitchUI 4')),
   action('Volver a ajustes',settings,'menuDone'))
 }
 document.addEventListener('keydown',e=>{
  if(!e.ctrlKey||document.querySelector('dialog[open]'))return
  if(e.key===','){e.preventDefault();settings()}
  if(e.key.toLowerCase()==='k'&&!active()){e.preventDefault();document.getElementById('query').focus()}
 })
 return {menu,ready:()=>{
  const snap=()=>snapshot().catch(()=>{})
  setTimeout(snap,3000);setInterval(snap,600000)
  const latest=()=>[...books.values()].filter(b=>b.started&&!b.finished&&!b.adult&&b.state!=='drop').sort((a,b)=>b.time-a.time)[0]
  let previous='',artSource='',artData='',pendingArt=''
  window.refreshReading=()=>{
   if(!window.WitchDevice?.readingWidget)return
   const b=db.lockPIN?null:latest()
   const data=b?[String(b.title||'Seguir leyendo').slice(0,160),String(b.chapter?.label||('Página '+b.page+' de '+b.count)).slice(0,90),b.chapter&&b.history?.[b.chapter.id]?.done?100:Math.max(1,Math.min(99,Math.round(100*b.page/b.count)||1))]:['','',0]
   const source=b?covers?.get(b.id)||'':''
   if(source!==artSource){artSource=source;artData=''}
   const signature=JSON.stringify([data,source,artData])
   if(signature!==previous){
    if(window.WitchDevice.readingWidgetArtwork)window.WitchDevice.readingWidgetArtwork(...data,artData)
    else window.WitchDevice.readingWidget(...data)
    previous=signature
   }
   // Only cached local artwork; never fetch a cover for the home screen or disclose a locked title.
   if(source&&!artData&&pendingArt!==source&&window.WitchDevice.readingWidgetArtwork){
    pendingArt=source
    const image=new Image()
    image.onload=()=>{
     if(pendingArt===source)pendingArt=''
     if(db.lockPIN||artSource!==source||covers?.get(latest()?.id)!==source)return
     try{
      const canvas=document.createElement('canvas')
      const scale=Math.min(1,192/Math.max(image.naturalWidth,image.naturalHeight))
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale))
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale))
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
      artData=canvas.toDataURL('image/jpeg',0.80).split(',')[1]||''
      if(artData)window.refreshReading()
     }catch{}
    }
    image.onerror=()=>{if(pendingArt===source)pendingArt=''}
    image.src=source
   }
  }
  window.refreshReading()
  const resume=()=>{
   const b=latest()
   if(b&&!active()&&!document.querySelector('dialog[open]'))openBook(b)
  }
  window.resumeWitch=resume
  if(window.WitchDevice?.resumeRequested())setTimeout(resume,0)
 }}
}
