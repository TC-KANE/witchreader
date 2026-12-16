import 'pdfjs-dist/legacy/build/pdf.worker.mjs'
import {getDocument,TextLayer} from 'pdfjs-dist/legacy/build/pdf.mjs'
import {unzipSync,strFromU8} from 'fflate'
import purify from 'dompurify'

export async function pdf(bytes){
 const doc=await getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true,useWasm:false}).promise
 const {info,metadata}=await doc.getMetadata()
 return {doc,count:doc.numPages,title:info.Title||metadata?.get('dc:title'),author:info.Author,subject:info.Keywords,extra:info.Subject}
}
export async function paint(doc,num,width,preview=false){
 const page=await doc.getPage(num),base=page.getViewport({scale:1})
 const scale=width/base.width,view=page.getViewport({scale})
 const ratio=Math.min(preview?1:Math.max(1,devicePixelRatio),2,Math.sqrt(9000000/(width*view.height)))
 const paper=document.createElement('div'),canvas=document.createElement('canvas')
 paper.className='paper';paper.style.width=width+'px';paper.style.height=view.height+'px'
 canvas.width=Math.ceil(width*ratio);canvas.height=Math.ceil(view.height*ratio)
 canvas.style.width='100%';canvas.style.height='100%';paper.append(canvas)
 await page.render({canvasContext:canvas.getContext('2d'),viewport:view,transform:[ratio,0,0,ratio,0,0]}).promise
 if(preview)return canvas
 const layer=document.createElement('div')
 layer.className='textLayer';paper.style.setProperty('--total-scale-factor',scale);paper.append(layer)
 await new TextLayer({container:layer,viewport:view,textContentSource:page.streamTextContent()}).render().catch(()=>{})
 return paper
}
const resolve=(base,ref)=>decodeURIComponent(new URL(ref,new URL(base,'https://book.invalid/')).pathname.slice(1))
const parser=new DOMParser()
export function epub(bytes){
 let size=0
 const files=unzipSync(bytes,{filter:f=>{
  if((size+=f.originalSize)>256*1024*1024||f.originalSize>48*1024*1024)throw Error('size')
  return true
 }})
 const xml=path=>parser.parseFromString(strFromU8(files[path]),'application/xml')
 const opf=xml('META-INF/container.xml').querySelector('rootfile').getAttribute('full-path'),meta=xml(opf)
 const val=name=>meta.getElementsByTagNameNS('*',name)[0]?.textContent.trim()
 const items=new Map(),paths=[],pages=[]
 let cover,coverId=meta.querySelector('meta[name="cover"]')?.getAttribute('content')
 for(const item of meta.querySelectorAll('manifest item')){
  const path=resolve(opf,item.getAttribute('href'));items.set(item.id,path)
  if(item.id===coverId||item.getAttribute('properties')?.includes('cover-image'))cover=path
 }
 // Stable virtual pages preserve each paragraph and its location across font changes.
 for(const ref of meta.querySelectorAll('spine itemref')){
  const path=items.get(ref.getAttribute('idref'))
  if(!files[path])continue
  paths.push(path)
  const raw=strFromU8(files[path])
  const clean=purify.sanitize(raw,{RETURN_DOM_FRAGMENT:true,ALLOWED_TAGS:['section','div','p','b','strong','i','em','u','s','blockquote','sup','sub','h1','h2','h3','h4','h5','h6','ul','ol','li','br','img','span','a','pre','code','table','tbody','tr','td','th','hr','figure','figcaption'],ALLOWED_ATTR:['src','alt','href'],ALLOW_DATA_ATTR:false})
  for(const image of clean.querySelectorAll('img')){
   const src=resolve(path,image.getAttribute('src')||'')
   image.removeAttribute('src');image.dataset.path=src
   if(!cover&&paths.length===1)cover=src
  }
  for(const link of clean.querySelectorAll('a')){
   const href=link.getAttribute('href');link.removeAttribute('href')
   if(href&&!/^[a-z]+:/i.test(href))link.dataset.ref=resolve(path,href)
  }
  let part=null,used=0
  function split(node){
   const length=node.textContent.length
   if(node.nodeType===1&&/^(SECTION|DIV)$/.test(node.tagName)&&length>1700){
    for(const child of [...node.childNodes])split(child)
    return
   }
   if(!node.textContent.trim()&&!node.querySelector?.('img,hr')&&node.tagName!=='IMG')return
   if(!part||used+length>1700){part=document.createElement('article');pages.push({path,part});used=0}
   part.append(node);used+=length||500
  }
  for(const node of [...clean.childNodes])split(node)
  if(!part){
   const svgImage=xml(path).querySelector('image')
   const href=svgImage?.getAttribute('xlink:href')||svgImage?.getAttribute('href')
   if(href){const img=new Image();img.dataset.path=resolve(path,href);cover ||= img.dataset.path;split(img)}
  }
 }
 if(!pages.length)throw Error('empty')
 const metadata=[...meta.querySelectorAll('metadata meta')]
 const legacy=key=>metadata.find(x=>x.getAttribute('name')==='calibre:'+key)?.getAttribute('content')
 const collection=metadata.find(x=>x.getAttribute('property')==='belongs-to-collection'&&!metadata.some(t=>t.getAttribute('refines')==='#'+x.id&&t.getAttribute('property')==='collection-type'&&t.textContent.trim()!=='series'))
 const series=(legacy('series')||collection?.textContent||'').trim().slice(0,90)
 const volume=Number(legacy('series_index')||metadata.find(x=>collection&&x.getAttribute('refines')==='#'+collection.id&&x.getAttribute('property')==='group-position')?.textContent)||0
 return {files,pages,series,volume,count:pages.length,title:val('title'),author:val('creator'),subject:val('subject'),extra:[val('publisher'),val('language'),val('date')?.slice(0,4)].filter(Boolean).join(' · '),cover:files[cover]}
}
