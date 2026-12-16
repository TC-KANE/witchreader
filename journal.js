const day=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')
const duration=s=>s>=3600?Math.floor(s/3600)+' h '+Math.floor(s%3600/60)+' min':s>=60?Math.floor(s/60)+' min':s+' s'
const clean=s=>typeof s==='string'?s.trim().slice(0,90):''
export function saga(title){
 const m=title.match(/^(.+?)\s*(?:[-–—:·]\s*|\s+|\s*[\[(])(?:libro|book|vol(?:umen|ume)?\.?|tomo|parte|part|n[º°]|#)\s*#?(\d{1,3})\b/i)||title.match(/^(.+?)\s*(?:[-–—:·]\s*|[\[(])(\d{1,3})(?:[\])]|$|\s*[-–—:·])/)
 return m?{series:clean(m[1]),volume:+m[2]}:{}
}
export function grouping(b){
 return {favorite:b.favorite===true,groups:Array.isArray(b.groups)?[...new Set(b.groups.map(clean).filter(Boolean))].slice(0,50):[],series:clean(b.series),volume:Number.isFinite(b.volume)?b.volume:0}
}
export function journal({el,action,dialog,list,save,books,visible,reading,manga=false}){
 const key=manga?'wm-days':'wr-days'
 const days=JSON.parse(localStorage.getItem(key)||'{}')
 let last=Date.now(),touch=last,pending=0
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
 const choices=el('select'),bar=el('div','','shelfBar')
 choices.setAttribute('aria-label','Colecciones')
 choices.onchange=list
 bar.append(choices)
 document.getElementById('grid').before(bar)
 const all=()=>[...books.values()].filter(visible)
 const tags=items=>[...new Set(items.flatMap(b=>b.groups||[]))].sort((a,b)=>a.localeCompare(b,'es'))
 function sorted(){
  const selected=choices.value,source=all()
  choices.replaceChildren(new Option('Todas las colecciones',''))
  for(const tag of tags(source))choices.add(new Option(tag,'c'+tag))
  if(!manga){
   const series=new Map()
   for(const b of source)if(b.series)series.set(b.series.toLowerCase(),b.series)
   for(const [k,v] of [...series].sort())choices.add(new Option('Saga · '+v,'s'+k))
  }
  choices.value=selected
  if(choices.selectedIndex<0)choices.selectedIndex=0
  const filter=choices.value
  return source.filter(b=>!filter||(filter.startsWith('c')?b.groups?.includes(filter.slice(1)):b.series?.toLowerCase()===filter.slice(1)))
   .sort((a,b)=>filter.startsWith('s')?(a.volume??Infinity)-(b.volume??Infinity)||a.title.localeCompare(b.title,'es',{numeric:true}):b.time-a.time)
 }
 function organize(b){
  const favorite=action(b.favorite?'♥ Quitar de favoritos':'♡ Agregar a favoritos',()=>{
   const update={...b,favorite:!b.favorite}
   if(save(update)){Object.assign(b,update);list();favorite.textContent=b.favorite?'♥ Quitar de favoritos':'♡ Agregar a favoritos'}
  })
  const edit=action('Organizar colecciones',()=>{
   const groups=new Set(b.groups||[]),options=el('div','','taglist')
   const draw=()=>{
    options.replaceChildren()
    for(const name of new Set([...tags(all()),...groups])){
     const chip=action(name,()=>{if(groups.has(name))groups.delete(name);else groups.add(name);draw()})
     chip.setAttribute('aria-pressed',groups.has(name));options.append(chip)
    }
   }
   draw()
   const input=(label,value='')=>{
    const e=el('input');e.placeholder=label;e.setAttribute('aria-label',label);e.maxLength=90;e.value=value;return e
   }
   const name=input('Nueva colección'),series=input('Nombre de la saga',b.series),num=input('Orden',b.volume)
   num.type='number';num.min=0;num.step='any'
   const add=()=>{if(clean(name.value))groups.add(clean(name.value));name.value='';draw()}
   name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add()}}
   const fields=[el('h2','Colecciones'),el('p',b.title),options,name,action('Añadir colección',add)]
   if(!manga)fields.push(el('h3','Saga y orden de lectura'),series,num)
   dialog(...fields,action('Guardar cambios',()=>{
    add()
    const update={...b,groups:[...groups]}
    if(!manga)Object.assign(update,{series:clean(series.value),volume:Math.max(0,+num.value||0)})
    if(save(update)){Object.assign(b,update);list();name.closest('dialog').close()}
   },'primary'))
  })
  return [favorite,edit]
 }
 function stats(){
  const box=el('div','','journal'),today=new Date(),start=new Date(today)
  start.setDate(start.getDate()-(start.getDay()+6)%7)
  const sum=from=>Object.entries(days).reduce((n,[d,v])=>n+(d>=from&&d<=day(today)?v:0),0)
  const items=all(),metrics=el('div','','metrics')
  for(const [name,value] of [['Hoy',duration(days[day(today)]||0)],['Esta semana',duration(sum(day(start)))],['Este año',duration(sum(today.getFullYear()+'-01-01'))],manga?['Capítulos leídos',items.reduce((n,b)=>n+Object.values(b.history||{}).filter(h=>h.done).length,0)]:['Libros terminados',items.filter(b=>!b.study&&b.finished).length]]){
   const tile=el('div');tile.append(el('small',name),el('strong',String(value)));metrics.append(tile)
  }
  box.append(el('h2','Resumen de lectura'),metrics)
 const heading=el('div','','weekHeader'),end=new Date(start)
 end.setDate(start.getDate()+6)
 const short=d=>d.toLocaleDateString('es-AR',{day:'numeric',month:'short'})
 heading.append(el('h2','Esta semana'),el('small',short(start)+' – '+short(end)))
 box.append(heading)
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
  box.append(weekly,el('p','El tiempo se registra mientras leés. El contador se pausa después de 5 minutos sin actividad.'))
  return box
 }
 function merge(data){
  const next={...days}
  for(const [d,v] of Object.entries(data||{}))if(/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isInteger(v)&&v>=0&&v<=90000)next[d]=Math.max(next[d]||0,v)
  localStorage.setItem(key,JSON.stringify(next));Object.assign(days,next)
 }
 return {bar,sorted,stats,organize,days,merge,tick,begin:()=>{last=touch=Date.now()},reset:()=>{choices.value=''}}
}
