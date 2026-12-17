// Text formats share the reader's virtual pages. Never insert source markup.
const limit=16*1024*1024
function decode(bytes,encoding){
 if(encoding)return new TextDecoder(encoding).decode(bytes)
 if(bytes[0]===255&&bytes[1]===254)return new TextDecoder('utf-16le').decode(bytes)
 if(bytes[0]===254&&bytes[1]===255)return new TextDecoder('utf-16be').decode(bytes)
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
 catch{return new TextDecoder('windows-1252').decode(bytes)}
}
function fiction(bytes){
 const encoding=decode(bytes.subarray(0,150)).match(/^<\?xml[^>]*encoding=["'](windows-125[12]|iso-8859-1)["']/i)?.[1]
 const text=decode(bytes,encoding)
 if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('xml')
 const doc=new DOMParser().parseFromString(text,'application/xml')
 if(doc.documentElement.localName!=='FictionBook'||doc.querySelector('parsererror'))throw Error('fb2')
 const info=doc.querySelector('description > title-info'),author=info?.querySelector('author')
 const names=['first-name','middle-name','last-name','nickname'].map(key=>author?.querySelector(key)?.textContent.trim())
 const seq=info?.querySelector('sequence')
 const image=info?.querySelector('coverpage image')
 const href=image?.getAttributeNS('http://www.w3.org/1999/xlink','href')||image?.getAttribute('href')
 const binary=href?.startsWith('#')&&[...doc.querySelectorAll('binary')].find(e=>e.id===href.slice(1))
 let cover
 if(binary&&binary.textContent.length<6*1024*1024){
  try{cover=Uint8Array.from(atob(binary.textContent),c=>c.charCodeAt(0))}catch{}
 }
 return {title:info?.querySelector('book-title')?.textContent.trim(),author:names.filter(Boolean).join(' '),
  subject:info?.querySelector('genre')?.textContent,cover,series:seq?.getAttribute('name')?.slice(0,90),
  volume:Number(seq?.getAttribute('number'))||0,
  text:[...doc.querySelectorAll('body p,body subtitle,body v,body text-author')].map(e=>e.textContent.trim()).join('\n')}
}
function palm(bytes){
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const u16=x=>data.getUint16(x),u32=x=>data.getUint32(x),offset=n=>u32(78+n*8)
 const base=offset(0),compression=u16(base),size=u32(base+4),count=u16(base+8)
 if(decode(bytes.subarray(60,68))!=='BOOKMOBI'||u32(base+16)!==0x4d4f4249||
  u16(base+12)||![1,2].includes(compression)||u32(base+36)>=8||!size||size>limit||!count||count>=u16(76)||base<78+u16(76)*8)throw Error('mobi')
 const charset=u32(base+28)===65001?'utf-8':'windows-1252'
 const name=base+u32(base+84),end=name+u32(base+88)
 const title=end<=offset(1)&&end-name<=1024?decode(bytes.subarray(name,end),charset):''
 const extra=u32(base+20)>=228?u16(base+242):0
 const out=new Uint8Array(size)
 let p=0
 for(let n=1;n<=count&&p<size;n++){
  let i=offset(n),stop=n+1===u16(76)?bytes.length:offset(n+1)
  if(i<=base||i>=stop||stop>bytes.length)throw Error('record')
  for(let mask=extra>>1;mask;mask>>=1)if(mask&1){
   let len=0
   for(let j=0;j<4&&stop-j>i;j++){
    const b=bytes[stop-1-j];len|=(b&127)<<(7*j)
    if(b&128)break
   }
   stop-=len
  }
  if(extra&1)stop-=(bytes[stop-1]&3)+1
  if(stop<=i)throw Error('trailer')
  const start=p
  while(i<stop&&p<size){
   const b=bytes[i++]
   if(compression===1||!b||b>=9&&b<=127)out[p++]=b
   else if(b<=8){
    if(i+b>stop)throw Error('literal')
    for(let k=0;k<b&&p<size;k++)out[p++]=bytes[i++]
   }else if(b>=192){out[p++]=32;if(p<size)out[p++]=b^128}
   else{
    if(i===stop)throw Error('pair')
    const pair=(b&63)*256+bytes[i++],distance=pair>>3
    if(!distance||distance>p-start)throw Error('distance')
    for(let k=0;k<(pair&7)+3&&p<size;k++){out[p]=out[p-distance];p++}
   }
  }
 }
 if(p!==size)throw Error('truncated')
 const root=document.createElement('template')
 root.innerHTML=decode(out,charset).replace(/<(?:br\b|\/(?:p|div|h[1-6])\b|mbp:pagebreak\b)[^>]*>/gi,'\n')
 root.content.querySelectorAll('script,style,head,title').forEach(e=>e.remove())
 return {title,text:root.content.textContent}
}
export function textBook(bytes,type){
 if(type!=='MOBI'&&bytes.length>limit)throw Error('size')
 const {text,...meta}=type==='FB2'?fiction(bytes):type==='MOBI'?palm(bytes):{text:decode(bytes)}
 if(!text.trim()||text.includes('\0'))throw Error('text')
 const pages=[]
 let part,used=0
 for(const line of text.split(/\r\n?|\n/)){
  let rest=line.trim()
  while(rest){
   if(!part||used+rest.length>1700&&(used>1100||rest.length<=1700)){
    if(pages.length>=12000)throw Error('size')
    part=document.createElement('article');used=0;pages.push({part,path:String(pages.length)})
   }
   let cut=Math.min(1700-used,rest.length)
   if(cut<rest.length){
    const space=rest.lastIndexOf(' ',cut)
    if(space>cut*0.75)cut=space
    else if(/[\uD800-\uDBFF]/.test(rest[cut-1]))cut--
   }
   const node=document.createElement('p')
   node.textContent=rest.slice(0,cut);part.append(node);used+=cut+1
   rest=rest.slice(cut).trimStart()
  }
 }
 return {...meta,pages,files:{},count:pages.length}
}
