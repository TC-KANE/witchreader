import {codeImage,scanCode} from './qr'
import {localStorage} from './space'
const manga=false, app='WitchReader', days='wr-days'
const prefix=app.toLowerCase()+':',max=8_500_000
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true})
function assert(ok){if(!ok)throw Error('Los datos no son válidos para '+app+'.')}
function encode(bytes){
 let s=''
 for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768))
 return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
const bytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('')
const get=k=>JSON.parse(localStorage.getItem(k)||'{}')
const records=()=>new Map(Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>[k.slice(prefix.length),get(k)]))
const visible=b=>true
async function validateRecords(data,here){
 return data.books.filter(b=>here.has(b.id))
}
const noteKey=n=>JSON.stringify([n.chapter?.id,n.page,n.start,n.mark,n.quote,n.text])
const union=(a,b)=>[...new Set([...(a||[]),...(b||[])])]
function snapshot(){
 const books=[...records().values()].filter(visible).map(({offline,...b})=>b)
 if(!books.length)throw Error('Primero agregá una obra a tu biblioteca.')
 const data=enc.encode(JSON.stringify({app,version:1,days:get(days),books}))
 if(data.length>max)throw Error('El registro supera 8,5 MB. Exportá la copia habitual de la app.')
 return data
}
async function plan(data){
 assert(data.app===app&&data.version===1&&Array.isArray(data.books)&&data.books.length<=5000)
 const here=records(),changes=new Map(),stats=get(days)
 for(const b of await validateRecords(data,here)){
  assert(/^[a-f0-9]{64}$/.test(b.id)&&Array.isArray(b.notes)&&b.notes.every(n=>typeof n.text==='string'&&Number.isInteger(n.page)&&n.page>0&&(!n.quote||Number.isInteger(n.start))))
  const old=here.get(b.id)
  if(!visible(b)||old&&!visible(old))continue
  const newer=!old||b.started&&(!old.started||b.time>old.time)
  const merged={...(old||b)}
  if(newer){
   assert(Number.isFinite(b.time)&&Number.isInteger(b.page)&&b.page>0)
   if(manga)Object.assign(merged,{chapter:b.chapter,count:b.count})
   Object.assign(merged,{page:Math.min(b.page,merged.count),time:b.time,started:!!b.started,finished:!!b.finished,offset:Number.isFinite(b.offset)?b.offset:0})
  }
  merged.notes=[...new Map([...b.notes,...(old?.notes||[])].map(n=>[noteKey(n),n])).values()]
  merged.favorite=!!(old?.favorite||b.favorite)
  if(manga){
   merged.groups=union(old?.groups,b.groups).slice(0,50)
   merged.history={...old?.history}
   for(const [id,h] of Object.entries(b.history||{})){
    const prev=old?.history?.[id]
    merged.history[id]={...(prev?.time>=h.time?prev:h),done:!!(prev?.done||h.done)}
   }
   merged.positions=newer?{...old?.positions,...b.positions}:{...b.positions,...old?.positions}
   if(!old||b.time>old.time)merged.state=b.state
  }else if(!merged.series&&typeof b.series==='string'){
   merged.series=b.series.slice(0,90)
   merged.volume=Number.isFinite(b.volume)?b.volume:null
  }
  changes.set(prefix+b.id,JSON.stringify(merged))
 }
 if(!changes.size)throw Error(manga?'No hay series compatibles con los filtros de este perfil.':'Importá primero en este dispositivo los mismos archivos de los libros.')
 for(const [day,v] of Object.entries(data.days||{})){
  if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isInteger(v)&&v>=0&&v<=90000)stats[day]=Math.max(stats[day]||0,v)
 }
 const count=changes.size
 changes.set(days,JSON.stringify(stats))
 const before=new Map([...changes.keys()].map(k=>[k,localStorage.getItem(k)]))
 return {count,skipped:data.books.length-count,apply(){
  if([...before].some(([key,val])=>localStorage.getItem(key)!==val))throw Error('Tu biblioteca cambió. Volvé a recibir los datos.')
  const written=[]
  try{
   for(const [key,value] of changes){localStorage.setItem(key,value);written.push(key)}
  }catch{
   for(const k of written.reverse())before.get(k)==null?localStorage.removeItem(k):localStorage.setItem(k,before.get(k))
   throw Error('No hay suficiente espacio. No se aplicaron los cambios.')
  }
 }}
}

async function aes(raw,iv,payload,op){
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,[op])
 return new Uint8Array(await crypto.subtle[op]({name:'AES-GCM',iv,additionalData:enc.encode(app+'/1')},key,payload))
}
async function encrypted(){
 const key=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const body=await aes(key,iv,snapshot(),'encrypt')
 return {key:encode(key),file:JSON.stringify({witchlink:1,app,iv:encode(iv),body:encode(body)})}
}
async function decrypt(file,key){
 if(!file||file.size>12000000)throw Error('Elegí un archivo de WitchLink de hasta 12 MB.')
 try{
  const f=JSON.parse(await file.text())
  assert(f.witchlink===1&&f.app===app&&bytes(f.iv).length===12)
  return JSON.parse(dec.decode(await aes(bytes(key.trim()),bytes(f.iv),bytes(f.body),'decrypt')))
 }catch{throw Error('Revisá la clave y el archivo de WitchLink para '+app+'.')}
}
function download(file){
 if(window.ReaderFiles){
  for(let i=0;i<file.length;i+=30000)ReaderFiles.backup(file.slice(i,i+30000),!i,i+30000>=file.length)
 }else{
  const a=document.createElement('a')
  a.download=app+'-WitchLink.json'
  a.href=URL.createObjectURL(new Blob([file],{type:'application/json'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
}

// Both peers exchange a single data channel with host-only ICE candidates.
// No external signaling service, STUN or relay is configured.
function localCandidate(line){
 const [,component,protocol,,addr,port,typ,kind]=line.split(' ')
 if(component!=='1'||protocol!=='udp'||typ!=='typ'||kind!=='host'||!(+port>1023&&+port<65536))return false
 if(/^[a-f0-9-]{16,64}\.local$/i.test(addr))return true
 const octets=addr.split('.')
 if(octets.length!==4||!octets.every(n=>/^(0|[1-9]\d?\d?)$/.test(n)&&+n<=255))return false
 const [a,b]=octets.map(Number)
 return a===10||a===172&&b>=16&&b<32||a===192&&b===168
}
function description(sdp){
 const lines=sdp.split('\r\n')
 const candidates=lines.filter(l=>l.startsWith('a=candidate:')&&localCandidate(l))
 if(!candidates.length)throw Error('La red no ofrece un enlace local compatible. Usá el archivo cifrado.')
 const linesOut=lines.filter(l=>!l.startsWith('a=candidate:')||candidates.includes(l))
 return linesOut.join('\r\n')
}
async function localCode(pc,offer){
 const done=new Promise(resolve=>{
  const timer=setTimeout(resolve,4000)
  pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timer);resolve()}}
 })
 await pc.setLocalDescription(offer?await pc.createOffer():await pc.createAnswer())
 await done
 return app+'.'+encode(enc.encode(description(pc.localDescription.sdp)))
}
async function remoteCode(pc,code,type){
 assert(code.length<24000&&code.startsWith(app+'.'))
 const sdp=dec.decode(bytes(code.slice(app.length+1)))
 assert(/^v=0\r\n/.test(sdp)&&!/[\r](?!\n)|[^\r]\n/.test(sdp))
 const lines=sdp.split('\r\n')
 assert(lines.filter(l=>l.startsWith('m=')).length===1&&sdp.includes('\r\nm=application '))
 assert(lines.every(l=>!/^\s*a\s*:\s*(candidate|remote-candidates)/i.test(l)||localCandidate(l)))
 await pc.setRemoteDescription({type,sdp:description(sdp)})
}

export function witchLink(){
 let pc,expiry,epoch=0
 const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e}
 const dialog=el('dialog'),content=el('div'),status=el('p'),style=el('style')
 dialog.id='witchLink';dialog.setAttribute('aria-labelledby','linkTitle')
 const header=el('div');header.className='menuHeader'
 const heading=el('h2');heading.id='linkTitle';heading.tabIndex=-1
 const previous=el('button','←'),close=el('button','×')
 previous.className=close.className='menuIcon';previous.setAttribute('aria-label','Volver a WitchLink');close.setAttribute('aria-label','Cerrar WitchLink')
 previous.onclick=()=>{stop();home()};close.onclick=()=>dialog.close()
 header.append(previous,heading,close)
 const body=el('div');body.className='linkBody'

 status.setAttribute('role','status')
 style.textContent=`
 #witchLink{width:min(94vw,560px);max-height:90dvh;padding:0;overflow:hidden;text-align:left}
 #witchLink[open]{display:flex;flex-direction:column}
 #witchLink .linkBody{min-height:0;overflow:auto;padding:18px;overscroll-behavior:contain}
 #witchLink .linkBody div{display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}
 #witchLink .menuHeader{display:flex;flex:none}
 #witchLink .menuIcon{width:44px;height:44px;min-height:44px;flex:none;border:0;background:transparent;padding:0;font-size:23px;color:var(--ink)}
 @media(max-width:600px){#witchLink{width:100%;max-width:100%;height:100dvh;max-height:100dvh;margin:0;border:0;border-radius:0}}
 #witchLink h2,#witchLink p{margin:0}
 #witchLink h3{font-size:15px;margin:8px 0 0}
 #witchLink p{font-size:13px;line-height:1.55}
 #witchLink button,#witchLink input,#witchLink textarea{width:100%;min-width:0;margin:0}
 #witchLink textarea{padding:10px;min-height:60px;font:13px monospace;overflow-wrap:anywhere}
 #witchLink input[type=file]{padding:10px;font-size:12px}
 #witchLink [role=status]:not(:empty){color:var(--pink);padding-top:12px}
 #witchLink code{color:var(--pink);font-size:23px;letter-spacing:2px}
 #witchLink>button{margin-top:12px}
 `
 function stop(){
  clearTimeout(expiry);epoch++
  if(pc){pc.close();pc=null}
 }
 function button(text,fn,primary=false){
  const b=el('button',text)
  if(primary)b.className='primary'
  b.onclick=async()=>{
   if(b.disabled)return
   b.disabled=true
   const id=epoch
   try{await fn()}catch(e){if(id===epoch)status.textContent=e.message||'No se pudo completar la operación.'}
   finally{b.disabled=false}
  }
  return b
 }
 const back=button('Volver',()=>{stop();home()})
 const intro=(title,...items)=>{
  status.textContent=''
  heading.textContent=title;previous.hidden=title==='WitchLink'
  content.replaceChildren(...items)
  body.scrollTop=0
  if(dialog.open)heading.focus({preventScroll:true})
 }
 function field(label,code){
  const e=el('textarea')
  e.setAttribute('aria-label',label);e.placeholder=label;e.spellcheck=false;e.autocapitalize='off';e.autocomplete='off'
  if(code){e.readOnly=true;e.value=code}
  return e
 }
 const copy=e=>button('Copiar '+(e.value.length>40?'código':'clave'),async()=>{
  e.focus();e.select()
  try{await navigator.clipboard.writeText(e.value);status.textContent='Copiado.'}
  catch{status.textContent=document.execCommand('copy')?'Copiado.':'Mantené presionado para copiar.'}
 })
 async function preview(data){
  const id=epoch
  const {count,skipped,apply}=await plan(data)
  if(id!==epoch)return
  intro('Combinar lecturas',el('p',count+(count===1?' obra compatible':' obras compatibles')+(skipped?' · Omitidas '+skipped:'')),
   el('p','Se unirán notas y favoritos. Se conserva la lectura iniciada más recientemente y el mayor tiempo de cada día. Los archivos del dispositivo se mantienen.'),
   button('Combinar y reiniciar',()=>{apply();stop();location.reload()},true),back)
 }
 async function makeFile(){
  const id=epoch,{file,key}=await encrypted()
  if(id!==epoch)return
  const text=field('Clave de acceso',key)
  intro('Archivo cifrado',el('p','Guardá el JSON y llevá el archivo al otro dispositivo. Conservá la clave por separado. Al cerrar esta pantalla se perderá la clave.'),text,copy(text),codeImage(key),button('Guardar archivo',()=>download(file),true),back)
 }
 function openFile(){
  const picker=el('input')
  picker.type='file';picker.accept='application/json,.json';picker.setAttribute('aria-label','Archivo cifrado')
  const key=el('input')
  key.type='password';key.autocomplete='off';key.placeholder='Clave del archivo';key.setAttribute('aria-label',key.placeholder)
  intro('Recibir archivo',el('p','Elegí el JSON creado con WitchLink e ingresá su clave.'),picker,key,scanCode(key,status),button('Revisar datos',async()=>{
   const id=epoch,data=await decrypt(picker.files[0],key.value)
   if(id===epoch)await preview(data)
  },true),back)
 }
 async function pair(sender){
  const id=epoch
  const data=sender?snapshot():null
  intro('Red local',el('p','Preparando la conexión…'),back)
  const peer=pc=new RTCPeerConnection({iceServers:[]})
  function fail(msg='No se pudo conectar. Verificá los códigos o probá con un archivo cifrado.'){
   if(id!==epoch)return
   stop();intro('Enlace finalizado',el('p',msg),back)
  }
  expiry=setTimeout(()=>fail('Los códigos vencieron. Iniciá otra conexión.'),300000)
  peer.onconnectionstatechange=()=>{if(peer.connectionState==='failed')fail()}
  const channel=peer.createDataChannel('WitchLink',{negotiated:true,id:0,ordered:true})
  channel.binaryType='arraybuffer'
  channel.onerror=()=>fail()
  let offer,answer
  const input=field(sender?'Código de respuesta':'Código de origen')
  async function exchange(){
   try{
    if(sender){
     answer=input.value.trim()
     await remoteCode(peer,answer,'answer')
     if(id===epoch)intro('Conectando…',el('p','Compará el número de verificación cuando aparezca en ambos equipos.'),back)
    }else{
     offer=input.value.trim()
     await remoteCode(peer,offer,'offer')
     answer=await localCode(peer,false)
     if(id!==epoch)return
     const response=field('Código de respuesta',answer)
     intro('Código de respuesta',el('p','Pasá este segundo código al equipo de origen. Dejá esta pantalla abierta.'),response,copy(response),codeImage(answer),back)
    }
   }catch{fail()}
  }
  const verify=async()=>{
   const fingerprint=await hash(offer+'|'+answer)
   if(id!==epoch)return
   const check=el('code',fingerprint.slice(0,4)+' '+fingerprint.slice(4,8))
   const confirm=button('Coincide · Enviar datos',async()=>{
    try{
     if(channel.readyState!=='open')return fail()
     intro('Enviando…',el('p','Dejá esta pantalla abierta.'),back)
     channel.bufferedAmountLowThreshold=65536
     for(let i=0;i<data.length;i+=16384){
      if(channel.bufferedAmount>262144)await new Promise((resolve,reject)=>{
       const clear=()=>{channel.removeEventListener('bufferedamountlow',next);channel.removeEventListener('close',cancel)}
       function next(){clear();resolve()}
       function cancel(){clear();reject()}
       channel.addEventListener('bufferedamountlow',next);channel.addEventListener('close',cancel)
      })
      channel.send(data.slice(i,i+16384))
     }
     channel.send('end')
    }catch{fail()}
   },true)
   intro('Verificar conexión',check,el('p','Compará estos caracteres en los dos dispositivos. Si difieren, cerrá esta pantalla.'),sender?confirm:el('p','Esperando el envío desde el otro dispositivo.'),back)
  }
  let received=0,done=false
  const chunks=[]
  channel.onopen=()=>verify().catch(()=>fail())
  channel.onmessage=async({data:part})=>{
   if(id!==epoch||done)return
   try{
    if(sender){
     if(part!=='ok')return fail()
     stop();intro('Datos recibidos',el('p','Confirmá la combinación en el otro dispositivo.'),back)
    }else if(part==='end'){
     done=true
     const source=JSON.parse(dec.decode(await new Blob(chunks).arrayBuffer()))
     if(id!==epoch)return
     await preview(source)
     if(id===epoch){channel.send('ok');clearTimeout(expiry)}
    }else{
     assert(part instanceof ArrayBuffer&&part.byteLength>0&&chunks.length<600)
     received+=part.byteLength;assert(received<=max);chunks.push(part)
     status.textContent='Recibiendo · '+Math.ceil(received/1024)+' KB'
    }
   }catch(e){fail(e.message)}
  }
  if(sender){
   try{offer=await localCode(peer,true)}catch(e){return fail(e.message)}
   if(id!==epoch)return
   const code=field('Código de origen',offer)
   intro('Enviar por red local',el('p','En el otro dispositivo elegí Recibir por red local. Copiá el código de origen y pegá la respuesta aquí.'),code,copy(code),codeImage(offer),input,scanCode(input,status),button('Conectar',exchange,true),back)
  }else intro('Recibir por red local',el('p','Pegá el código de origen que generaste en el otro dispositivo.'),input,scanCode(input,status),button('Crear respuesta',exchange,true),back)
 }
 async function folder(){
  const dir=await window.showDirectoryPicker({mode:'readwrite'})
  const files=[]
  for await(const entry of dir.values()){
   if(entry.kind==='file'&&entry.name.startsWith(app+'-Link-')&&entry.name.endsWith('.json'))files.push(entry)
   if(files.length>=60)break
  }
  const publish=button('Compartir mi progreso',async()=>{
   const {file,key}=await encrypted()
   const name=app+'-Link-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
   const target=await dir.getFileHandle(name,{create:true})
   const out=await target.createWritable()
   await out.write(file);await out.close()
   const text=field('Clave de acceso',key)
   intro('Progreso compartido',el('p',name+' · Guardá la clave por separado antes de salir.'),text,copy(text),codeImage(key),back)
  })
  const importButtons=files.sort((a,b)=>b.name.localeCompare(a.name)).map(handle=>button(handle.name,()=>{
   const key=el('input');key.type='password';key.placeholder='Clave del archivo'
   intro('Combinar desde carpeta',el('p',handle.name),key,scanCode(key,status),button('Revisar datos',async()=>preview(await decrypt(await handle.getFile(),key.value))),back)
  }))
  intro('Carpeta compartida',el('p','Cada envío crea una copia cifrada. En el otro equipo elegí el archivo y combiná los avances.'),publish,...importButtons,back)
 }
 function home(){
  intro('WitchLink',el('p','Transferí progreso, notas, favoritos y tiempo de lectura entre dos perfiles de '+app+'. '+(manga?'Se incluyen las fichas, sin imágenes descargadas.':'Primero importá los mismos libros en ambos equipos.')),
   ...(window.RTCPeerConnection?[el('h3','En la misma red Wi-Fi'),el('p','Intercambiá dos códigos por un medio privado. Vencen a los 5 minutos.'),button('Enviar por red local',()=>pair(true),true),button('Recibir por red local',()=>pair(false))]:[]),
   el('h3','Sin conexión'),button('Crear archivo cifrado',makeFile),button('Recibir archivo',openFile),...(window.showDirectoryPicker?[button('Carpeta compartida',folder)]:[]))
 }
 body.append(content,status);dialog.append(style,header,body)
 dialog.oncancel=event=>{if(!previous.hidden){event.preventDefault();stop();home()}}
 dialog.onclose=()=>{stop();dialog.remove()}
 document.body.append(dialog)
 home();dialog.showModal()
}
