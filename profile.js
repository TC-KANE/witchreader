import {poster,share} from './year'
import {profiles,profile as localId} from './space'
// Reading time is kept in the original journal. Additional counters are local,
// keyed by date and opaque book id, so deleting a book also hides its metadata.
const daysLabel=n=>n===1?'1 día':n+' días'
const dateLabel=d=>d.toLocaleDateString('es-AR',{day:'numeric',month:'short'})
const shift=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12)
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}}
const sum=values=>values.reduce((total,n)=>total+n,0)
function style(){
 const sheet=document.createElement('style')
 sheet.textContent=`
.journal .insights{font-size:13px;line-height:1.5;overflow-wrap:anywhere;text-align:left;color:var(--ink);margin:16px 0}
.insights details{border:1px solid var(--border);border-radius:14px;background:var(--panel);margin-top:10px;padding:0 14px}
.insights details[open]{padding-bottom:14px}
.insights summary{cursor:pointer;font-weight:700;padding:14px 0}
.insights summary::marker{color:var(--pink)}
.insights small{color:var(--muted);font-size:11px;letter-spacing:normal;font-weight:500}
.insights .idRow{display:flex;align-items:center;gap:12px}
.insights .idRow>div{min-width:0;flex:1}
.insights .idRow b{display:block;font-size:17px}
.insights .portrait{display:grid;place-items:center;width:52px;height:52px;background:var(--surface);color:var(--pink);border:1px solid var(--border);border-radius:50%;font-size:22px;font-weight:700;flex:none;object-fit:cover}
.insights .miniRow{display:flex;gap:8px;align-items:center;justify-content:space-between;margin:9px 0}
.insights .miniRow b{text-align:right;min-width:0}
.insights .miniRow span{min-width:0}
.insights .miniRow button{flex:1;min-width:0}
.journal .insights input,.journal .insights textarea{display:block;min-width:0;width:100%;margin-top:4px;font-size:14px;letter-spacing:0}
.journal .insights label{display:block;font-size:12px;letter-spacing:0;color:var(--muted);margin:10px 0}
.journal .insights button,:is(#details,#profile) .journal .insights button{margin:0;min-height:42px;padding:6px 9px;font-size:12px;line-height:1.4;white-space:normal}
.insights .balance{display:grid;gap:12px;grid-template-columns:repeat(3,minmax(0,1fr));margin:16px 0 8px}
.insights .balance .miniRow{margin:0 0 7px;font-size:12px;gap:2px;flex-wrap:wrap}
.insights .balance .miniRow b{font-size:13px}
:is(#details,#profile) .journal .insights small,.journal .insights .balance small{margin:5px 0 0;display:block;color:var(--muted);font-size:11px}
.insights .balance>div{min-width:0}
@media(max-width:480px){.insights .balance .miniRow{display:grid}.insights .balance .miniRow b{text-align:left;font-size:18px}}
#details .insights .balance .miniRow{display:grid}
#details .insights .balance .miniRow b{text-align:left;font-size:18px}
.insights .balance b{color:var(--pink)}
.insights .balance progress{position:static;display:block;appearance:none;accent-color:var(--accent);height:5px;width:100%;overflow:hidden;border-radius:6px}
.insights .balance progress::-webkit-progress-bar{background:var(--border)}
.insights .month{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center;gap:4px;margin:12px 0}
.insights .month span{border-radius:6px;padding:7px 0;font-size:11px;background:var(--surface);cursor:pointer}
.insights .month .readDay{background:#571f31;color:white}
.insights .month .metDay{background:var(--accent);color:white;font-weight:700}
.insights .month [aria-current]{outline:1px solid var(--pink)}
.insights .monthHeader{display:grid;grid-template-columns:42px 1fr 42px;gap:5px;text-align:center;align-items:center}
.insights .monthHeader b{text-transform:capitalize}
.insights .yearCard{display:block;width:min(100%,340px);height:auto;margin:14px auto;border-radius:15px}
.insights img.portrait{object-fit:cover}
.insights textarea{height:150px;padding:10px;color:inherit;background:var(--surface);border:1px solid var(--border);border-radius:10px}
:is(#details,#profile) .journal .metrics{grid-template-columns:repeat(2,minmax(0,1fr));margin:12px 0}
:is(#details,#profile) .journal .metrics>div{padding:12px}
:is(#details,#profile) .journal .metrics strong{display:block;letter-spacing:normal;font-size:16px}
:is(#details,#profile) .journal .weekly{grid-template-columns:repeat(7,minmax(0,1fr));padding:10px 4px}
:is(#details,#profile) .journal .weekly small{font-size:10px}
`
 document.head.append(sheet)
}

export function profile({el,action,dialog,active,reading,manga,day,duration,days,isIdle}){
 style()
 const prefix=manga?'wm':'wr'
 const personKey=prefix+'-person',dataKey=prefix+'-insights'
 const history=read(dataKey,{})
 let person=read(personKey,{}),position='',arrival=0,counted=false
 // Sample only a stable page, excluding rapid thumb scrubbing and hidden tabs.
 setInterval(()=>{
  const book=active()
  if(!book||!reading()||document.hidden||isIdle()){position='';return}
  const id=day(new Date())
  const pair=!manga&&document.querySelectorAll('#viewport .spread>[data-page]')
  const sides=pair?.length===2?[...pair].map(el=>el.dataset.page):[book.page]
  const current=JSON.stringify([id,book.id,book.chapter?.id,sides])
  const now=performance.now()
  if(current!==position){
   position=current;arrival=now;counted=false
   return
  }
  if(counted||now-arrival<1900)return
  counted=true
  const record=history[id]??={}
  record[book.id]=(record[book.id]||0)+sides.length
  try{localStorage.setItem(dataKey,JSON.stringify(history))}catch{}
 },1000)
 function render(journal,items){
  const today=new Date(),now=day(today),year=now.slice(0,4)
  const total=k=>Number(days[k])||0
  const dates=Object.keys(days).filter(k=>k<=now&&total(k)>0).sort()
  const seconds=prefix=>sum(dates.filter(k=>k.startsWith(prefix)).map(total))
  const views=prefix=>sum(Object.entries(history).filter(([k])=>k.startsWith(prefix)).map(([,v])=>sum(Object.values(v))))
  const streakAt=(list)=>{
   let prev='',run=0,best=0
   for(const k of list){
    run=prev===k?run+1:1
    prev=day(shift(new Date(k+'T12:00:00'),1))
    best=Math.max(best,run)
   }
   return {best,current:prev===now||prev===day(shift(today,1))?run:0}
  }
  const streak=streakAt(dates)
  const weights=new Map()
  for(const day of Object.values(history)){
   for(const [id,count] of Object.entries(day))weights.set(id,(weights.get(id)||0)+count)
  }
  const top=key=>{
   const hits=new Map()
   for(const b of items){
    const meta=key==='author'?b.author:b.genres||b.subject
    const names=Array.isArray(meta)?meta:String(meta||'').split(/[;,]/)
    const score=weights.get(b.id)
    if(!score)continue
    for(const raw of names){
     const name=String(raw).trim()
     if(!name||/^(autor desconocido|https?:|[\w.-]+\.[a-z]{2,}|olympus scanlation$)/i.test(name))continue
     hits.set(name,score+(hits.get(name)||0))
    }
   }
   return [...hits.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([name])=>name).join(' · ')
  }
  const row=(left,right)=>{
   const group=el('div','','miniRow')
   group.append(el('span',left),el('b',String(right)))
   return group
  }
  const section=(parent,name)=>{
   const block=el('details','','profilePanel')
   block.append(el('summary',name));parent.append(block);return block
  }
  const intro=el('section','','insights profileIntro'),more=el('section','','insights profileMore')
  journal.prepend(intro);journal.append(more)
  const hero=el('div','','profileHero'),identity=el('div','','idRow'),bio=el('div','','profileIdentity')
  const name=person.name||profiles()[localId]||'Mi lectura',avatar=el(person.photo?'img':'span',person.photo?'':(Array.from(name)[0]||'P').toUpperCase(),'portrait')
  if(person.photo){avatar.src=person.photo;avatar.alt=''}
  const accountStatus=el('small','Perfil local · Actividad privada','profileStatus')
  bio.append(el('b',name,'profileName'),accountStatus,el('small',streak.current?'Racha actual · '+daysLabel(streak.current):'Sin racha activa','profileStreak'))
  identity.append(avatar,bio);hero.append(identity,action('Editar perfil',()=>openEdit(),'profileEditButton'));intro.append(hero)
  const targets=[['Diaria','min',60,now,20],['Mensual','h',3600,now.slice(0,7),10],['Anual','h',3600,year,120]]
  const goals=el('div','','balance')
  const goalsBlock=el('section','','profileGoals profileSurface');goalsBlock.append(el('h2','Mis metas'),goals);more.append(goalsBlock)
  const fields=[]
  for(const [label,unit,factor,key,initial] of targets){
   const panel=el('div'),bar=el('progress'),value=person[label]??initial
   const elapsed=seconds(key),goal=value*factor
   bar.max=goal;bar.value=Math.min(goal,elapsed)
   bar.setAttribute('aria-label','Meta '+label.toLowerCase())
   panel.append(row(label,Math.min(100,Math.floor(elapsed*100/goal))+' %'),bar,el('small',duration(elapsed)+' de '+value+' '+unit))
   goals.append(panel)
   const field=el('label','Meta '+label.toLowerCase()+' ('+unit+')'),input=el('input')
   input.type='number';input.min='1';input.max=String({Diaria:1440,Mensual:744,Anual:8784}[label])
   input.required=true;input.value=value;field.append(input);fields.push([field,input,label])
  }
  function openEdit(){
  let photo=person.photo
  const edit=el('div','','insights profileEdit')
  for(const [,input,label] of fields)input.value=person[label]??targets.find(t=>t[0]===label)[4]
  const user=el('input'),nameLabel=el('label','Nombre visible'),notice=el('div'),controls=el('div','','miniRow')
  notice.setAttribute('role','status')
  user.value=person.name||'';user.maxLength=40;user.placeholder=profiles()[localId]||'Tu nombre';nameLabel.append(user)
  const save=action('Guardar perfil',()=>{
   const next={photo,name:user.value.trim()}
   for(const [,input,label] of fields){if(!input.reportValidity())return;next[label]=input.valueAsNumber}
   try{localStorage.setItem(personKey,JSON.stringify(next))}catch{notice.textContent='No queda espacio para guardar el perfil.';return}
   person=next;edit.closest('dialog')?.close();intro.remove();more.remove();render(journal,items);journal.querySelector('.profileEditButton')?.focus({preventScroll:true})
  },'primary')
  const preview=el('img','','portrait')
  preview.alt='Vista previa de tu foto';preview.hidden=!photo;if(photo)preview.src=photo
  async function resize(url){
   save.disabled=picker.disabled=remove.disabled=true
   try{
    const image=new Image();image.src=url;await image.decode()
    const canvas=el('canvas');canvas.width=canvas.height=320
    const w=image.naturalWidth,h=image.naturalHeight,size=Math.min(w,h)
    if(!size)throw Error()
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#261820';ctx.fillRect(0,0,320,320)
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(image,(w-size)/2,(h-size)/2,size,size,0,0,320,320)
    photo=canvas.toDataURL('image/jpeg',.89)
    preview.src=photo;preview.hidden=false
    notice.textContent='Foto ajustada. Tocá Guardar perfil para confirmarla.'
   }catch{notice.textContent='No se pudo leer esta foto. Probá con otra imagen.'}
   finally{if(url.startsWith('blob:'))URL.revokeObjectURL(url);save.disabled=picker.disabled=remove.disabled=false}
  }
  const picker=action('Elegir foto',()=>{
   const input=el('input');input.type='file';input.accept='image/*'
   input.onchange=()=>{if(input.files[0])resize(URL.createObjectURL(input.files[0]))}
   window.avatarReady=data=>{
    delete window.avatarReady
    save.disabled=picker.disabled=remove.disabled=false
    if(data)resize(data)
    else if(data===false){notice.textContent='Probá abrir la foto con el selector de archivos.';input.click()}
   }
   if(window.WitchDevice?.pickAvatar?.())save.disabled=picker.disabled=remove.disabled=true
   else{delete window.avatarReady;input.click()}
  })
  const remove=action('Quitar foto',()=>{photo='';preview.hidden=true;notice.textContent='Guardá para quitar la foto.'})
  controls.append(picker,remove)
  const photoBox=el('div','','profilePhotoEdit');photoBox.append(preview,controls)
  const fieldsBox=el('div','','profileGoalFields');fieldsBox.append(...fields.map(([field])=>field))
  edit.append(nameLabel,photoBox,el('h3','Metas de lectura'),fieldsBox,notice,save)
  dialog({page:true},el('h2','Editar perfil'),edit)
  }
  const calendar=section(more,'Calendario de lectura')
  let month=new Date(today.getFullYear(),today.getMonth(),1)
  const daysGrid=el('div','','month'),monthName=el('b'),monthBar=el('div','','monthHeader')
  function change(delta){
   month.setMonth(month.getMonth()+delta)
   next.disabled=month>=new Date(today.getFullYear(),today.getMonth(),1)
   monthName.textContent=month.toLocaleDateString('es-AR',{month:'long',year:'numeric'})
   daysGrid.replaceChildren(...['Lu','Ma','Mi','Ju','Vi','Sá','Do'].map(d=>el('small',d)))
   for(let i=1;i<=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();i++){
    const current=shift(month,i-1),key=day(current),s=total(key),cell=el('button',i,s>=(person.Diaria||20)*60?'metDay':s?'readDay':'')
    if(i===1)cell.style.gridColumnStart=String((month.getDay()+6)%7+1)
    if(key===now)cell.setAttribute('aria-current','date')
    cell.type='button';cell.title=dateLabel(current)+' · '+duration(s)
    cell.setAttribute('aria-label',cell.title)
    cell.onclick=()=>{monthSum.textContent=cell.title+' de lectura'}
    daysGrid.append(cell)
   }
   monthSum.textContent=duration(seconds(day(month).slice(0,7)))+' en el mes · Los días resaltados indican que alcanzaste tu meta diaria actual.'
  }
  const prev=action('‹',()=>change(-1)),next=action('›',()=>change(1)),monthSum=el('small')
  prev.setAttribute('aria-label','Mes anterior');next.setAttribute('aria-label','Mes siguiente')
  monthBar.append(prev,monthName,next);calendar.append(monthBar,daysGrid,monthSum);monthSum.setAttribute('role','status');change(0)
  const counts=section(more,'Ritmo, récords y logros')
  const pages=views(''),measured=sum(Object.keys(history).map(total))
  const bestDay=dates.reduce((best,k)=>total(k)>total(best)?k:best,'')
  const unit=manga?'Imágenes':'Páginas'
  counts.append(row(unit+' vistas',pages),row('Ritmo estimado',measured>=60?(3600*pages/measured).toLocaleString('es-AR',{maximumFractionDigits:1})+' por hora':'Desde el primer minuto'),
    row('Mejor racha',daysLabel(streak.best)),row('Día más activo',bestDay?dateLabel(new Date(bestDay+'T12:00:00'))+' · '+duration(total(bestDay)):'—'))
  for(const [title,value] of [['Autores más leídos',top('author')],['Géneros más leídos',top('genres')]])if(value)counts.append(row(title,value))
  counts.append(el('small','Se cuentan las vistas de al menos dos segundos desde esta actualización, incluidas las relecturas. El ritmo usa el tiempo de los días con vistas. Autores y géneros dependen de los datos de cada obra.'))
  for(const [label,earned] of [['Primer día de lectura',dates.length>0],['Una semana seguida',streak.best>=7],[unit+' vistas · 100',pages>=100],['Diez horas de lectura',seconds('')>=36000]])counts.append(row(label,earned?'✓ Logrado':'En curso'))
  const annual=section(more,'Mi año de lectura');annual.classList.add('profileAnnual');const annualHeader=annual.querySelector('summary');annualHeader.replaceChildren(el('span','Mi año de lectura'),el('b',year,'profileYear'),el('small',duration(seconds(year))+' de lectura · '+daysLabel(dates.filter(k=>k.startsWith(year)).length),'profileYearSummary'));more.prepend(annual)
  const years=el('select'),card=el('canvas','','yearCard'),fallback=el('textarea'),status=el('small')
  years.setAttribute('aria-label','Año del resumen')
  for(const y of new Set([year,...dates.map(k=>k.slice(0,4)).reverse()]))years.add(new Option(y,y))
  let summary=''
  fallback.readOnly=true;fallback.hidden=true
  function refresh(){
   const y=years.value,readDays=dates.filter(k=>k.startsWith(y)),brand=manga?'WitchManga':'WitchReader'
   const lines=[daysLabel(readDays.length)+' con lectura','Mejor racha de '+daysLabel(streakAt(readDays).best)]
   if(views(y))lines.push(views(y)+' '+unit.toLowerCase()+' vistas')
   const title=brand+' · '+y,headline=duration(seconds(y))+' de lectura'
   const url='https://github.com/TC-KANE/'+(manga?'WitchManga':'witchreader')+'/releases/latest/download/'+brand+'.apk'
   summary=[title,headline,...lines,'Descargá '+brand+' para Android · '+url].join('\n')
   card.setAttribute('role','img');card.setAttribute('aria-label',summary)
   poster(card,{year:y,brand,headline:duration(seconds(y)),days:readDays.length,streak:streakAt(readDays).best,views:views(y),unit,url,
    months:Array.from({length:12},(_,i)=>seconds(y+'-'+String(i+1).padStart(2,'0')))})
   fallback.hidden=true;status.textContent=''
  }
  years.onchange=refresh
  annual.ontoggle=()=>{if(annual.open)refresh()}
  annual.append(years,card,action('Compartir resumen',async()=>{
   try{
    status.textContent=await share(card,summary,(manga?'WitchManga':'WitchReader')+'-'+years.value+'.png')
   }catch(e){
    if(e.name==='AbortError')return
    fallback.value=summary;fallback.hidden=false;fallback.select();status.textContent='Copiá el texto para compartirlo.'
   }
  }),fallback,status)
 }
 return render
}
