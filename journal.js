import {profile} from './profile'
const day=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')
const duration=s=>s>=3600?Math.floor(s/3600)+' h '+Math.floor(s%3600/60)+' min':s>=60?Math.floor(s/60)+' min':s+' s'
const clean=s=>typeof s==='string'?s.trim().slice(0,90):''
export function saga(title){
 const m=title.match(/^(.+?)\s*(?:[-–—:·]\s*|\s+|\s*[\[(])(?:libro|book|vol(?:umen|ume)?\.?|tomo|parte|part|n[º°]|#)\s*#?(\d{1,3})\b/i)||title.match(/^(.+?)\s*(?:[-–—:·]\s*|[\[(])(\d{1,3})(?:[\])]|$|\s*[-–—:·])/)
 return m?{series:clean(m[1]),volume:+m[2]}:{}
}
export function grouping(b){
 return {favorite:b.favorite===true,groups:Array.isArray(b.groups)?[...new Set(b.groups.map(clean).filter(Boolean))].slice(0,50):[],series:clean(b.series),volume:Number.isFinite(b.volume)?b.volume:null}
}
export function journal({el,action,dialog,list,save,books,visible,reading,active=()=>null,manga=false,info}){
 const key=manga?'wm-days':'wr-days'
 const days=JSON.parse(localStorage.getItem(key)||'{}')
 let last=Date.now(),touch=last,pending=0
 const insights=profile({el,action,dialog,active,reading,manga,day,duration,days,isIdle:()=>Date.now()-touch>300000})
 function tick(){
  const now=Date.now(),delta=now-last;last=now
  if(!reading()||document.hidden||now-touch>300000||delta<=0||delta>15000)return
  pending+=delta
  const seconds=Math.floor(pending/1000)
  if(seconds){
   pending%=1000
   const id=day(new Date())
   days[id]=(days[id]||0)+seconds
   try{localStorage.setItem(key,JSON.stringify(days))}catch{}
  }
 }
 for(const event of ['pointerdown','keydown','wheel','touchmove','visibilitychange'])document.addEventListener(event,()=>{if(Date.now()-touch>300000||event==='visibilitychange')last=Date.now();touch=Date.now()},{passive:true})
 setInterval(tick,5000)
 const all=()=>[...books.values()].filter(visible)
 const filter=document.getElementById('filter'),menu=document.getElementById('formats'),heading=document.getElementById('seriesTitle')
 const seriesKey=b=>b.series?.trim().normalize().toLowerCase()
 function closeMenu(){
  menu.hidden=true
  filter.setAttribute('aria-expanded','false')
 }
 filter.onclick=()=>{
  if(!menu.hidden)return closeMenu()
  menu.replaceChildren()
  function choice(label,value){
   const button=action(label,()=>{
    filter.value=value
    closeMenu()
    list()
    filter.focus({preventScroll:true})
   })
   button.setAttribute('aria-pressed',String(filter.value===value))
   menu.append(button)
  }
  choice('Todos','')
  choice('EPUB','EPUB')
  choice('PDF','PDF')
  for(const type of ['TXT','FB2','MOBI'])if(all().some(b=>b.type===type))choice(type,type)
  const series=new Map()
  for(const b of all())if(seriesKey(b))series.set(seriesKey(b),b.series.trim())
  if(series.size){
   menu.append(el('small','Sagas'))
   for(const [key,name] of [...series].sort(([a],[b])=>a.localeCompare(b,'es',{numeric:true})))choice(name,'s'+key)
  }
  filter.setAttribute('aria-expanded','true')
  menu.hidden=false
  menu.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
 }
 document.addEventListener('pointerdown',event=>{if(!filter.contains(event.target)&&!menu.contains(event.target))closeMenu()})
 document.addEventListener('focusin',event=>{if(!filter.contains(event.target)&&!menu.contains(event.target))closeMenu()})
 menu.onkeydown=e=>{
  if(e.key==='Escape'){closeMenu();filter.focus()}
  if(['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault()
   const buttons=[...menu.querySelectorAll('button')]
   buttons[(buttons.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus()
  }
 }
 function sorted(){
  const source=all()
  const series=filter.value.startsWith('s')&&source.find(b=>seriesKey(b)===filter.value.slice(1))
  if(!series&&filter.value.startsWith('s'))filter.value=''
  heading.hidden=!series
  heading.textContent=series?series.series:''
  const label=series?'Saga':filter.value||'Todos'
  filter.querySelector('span').textContent=label
  filter.setAttribute('aria-label','Formatos y sagas · '+(series?series.series:label))
  return source.filter(b=>series?seriesKey(b)===seriesKey(series):!filter.value||b.type===filter.value)
   .sort((a,b)=>series?(a.volume??Infinity)-(b.volume??Infinity)||a.title.localeCompare(b.title,'es',{numeric:true}):b.time-a.time)
 }
 function organize(b){
  const favorite=action(b.favorite?'♥ Quitar de favoritos':'♡ Agregar a favoritos',()=>{
   const update={...b,favorite:!b.favorite}
   if(save(update)){Object.assign(b,update);list();favorite.textContent=b.favorite?'♥ Quitar de favoritos':'♡ Agregar a favoritos'}
  })
  const edit=action('Editar saga',()=>{
   const series=el('input'),num=el('input')
   series.placeholder='Nombre de la saga';series.maxLength=90;series.value=b.series||''
   num.placeholder='Orden';num.type='number';num.min=0;num.step='any';num.value=b.volume??''
   series.setAttribute('aria-label',series.placeholder)
   num.setAttribute('aria-label',num.placeholder)
   dialog({back:info?()=>info(b):null},el('h2','Saga y orden de lectura'),el('p',b.title),series,num,action('Guardar cambios',()=>{
    if(!num.reportValidity())return
    const update={...b,series:clean(series.value),volume:num.value===''?null:num.valueAsNumber}
    if(save(update)){Object.assign(b,update);list();series.closest('dialog').close()}
   },'primary'))
  })
  return [favorite,edit]
 }
 function stats(){
  const box=el('div','','journal profileDashboard'),overview=el('section','','profileOverview'),today=new Date(),start=new Date(today)
  start.setDate(start.getDate()-(start.getDay()+6)%7)
  const sum=from=>Object.entries(days).reduce((n,[d,v])=>n+(d>=from&&d<=day(today)?v:0),0)
  const items=all(),metrics=el('div','','metrics')
  for(const [name,value] of [['Hoy',duration(days[day(today)]||0)],['Esta semana',duration(sum(day(start)))],['Este año',duration(sum(today.getFullYear()+'-01-01'))],manga?['Capítulos leídos',items.reduce((n,b)=>n+Object.values(b.history||{}).filter(h=>h.done).length,0)]:['Libros terminados',items.filter(b=>!b.study&&b.finished).length]]){
   const tile=el('div');tile.append(el('small',name),el('strong',String(value)));metrics.append(tile)
  }
  overview.append(el('h2','Resumen de lectura'),metrics)
 const heading=el('div','','weekHeader'),end=new Date(start)
 end.setDate(start.getDate()+6)
 const short=d=>d.toLocaleDateString('es-AR',{day:'numeric',month:'short'})
 heading.append(el('h2','Esta semana'),el('small',short(start)+' – '+short(end)))
 overview.append(heading)
  const weekly=el('div','','weekly'),values=[]
  for(let i=0;i<7;i++){
   const d=new Date(start);d.setDate(start.getDate()+i);values.push(days[day(d)]||0)
  }
  values.forEach((v,i)=>{
   const cell=el('div'),col=el('i')
   col.style.height=3+64*v/Math.max(1,...values)+'px'
   if(i===(today.getDay()+6)%7)cell.className='today'
   if(!v)col.className='zero'
   cell.append(el('span',v?(v>=3600?(v/3600).toFixed(1)+' h':duration(v)):'–'),col,el('small',['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'][i]))
   cell.title=duration(v);cell.setAttribute('aria-label',cell.textContent+' '+cell.title);weekly.append(cell)
  })
  overview.append(weekly,el('p','El tiempo se registra mientras leés. El contador se pausa después de 5 minutos sin actividad.','profileNote'));box.append(overview)
  insights(box,items)
  return box
 }
 function merge(data){
  const next={...days}
  for(const [d,v] of Object.entries(data||{}))if(/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isInteger(v)&&v>=0&&v<=90000)next[d]=Math.max(next[d]||0,v)
  localStorage.setItem(key,JSON.stringify(next));Object.assign(days,next)
 }
 return {sorted,stats,organize,days,merge,tick,begin:()=>{last=touch=Date.now()},reset:()=>{closeMenu();filter.value=''}}
}
