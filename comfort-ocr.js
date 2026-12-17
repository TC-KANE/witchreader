import {gunzipSync} from 'fflate'
export function ocr(canvas){
 const asset=id=>gunzipSync(Uint8Array.from(atob(document.getElementById(id).textContent),x=>x.charCodeAt(0)))
 const url=URL.createObjectURL(new Blob([asset('ocr-core'),`
 onmessage=async({data})=>{
  try{
   const t=await TesseractCore()
   t.FS.writeFile('/spa.traineddata',data.lang)
   const api=new t.TessBaseAPI()
   if(api.Init('/','spa',1)!==0)throw Error()
   const p=t._malloc(data.pix.length)
   t.HEAPU8.set(data.pix,p)
   api.SetImage(p,data.width,data.height,1,data.width)
   api.SetPageSegMode(6)
   api.SetSourceResolution(150)
   postMessage(api.GetUTF8Text())
  }catch(e){console.warn(e.message);postMessage('')}
 }`],{type:'text/javascript'}))
 let worker
 return new Promise((resolve,reject)=>{
  worker=new Worker(url)
  const {width,height}=canvas
  const buf=canvas.getContext('2d').getImageData(0,0,width,height).data
  const pix=new Uint8Array(width*height),lang=asset('ocr-lang')
  for(let i=0;i<pix.length;i++)pix[i]=(buf[4*i]+2*buf[4*i+1]+buf[4*i+2])>>2
  const timer=setTimeout(()=>reject(Error()),60000)
  worker.onmessage=e=>{clearTimeout(timer);resolve(e.data?.trim())}
  worker.onerror=()=>{clearTimeout(timer);reject(Error())}
  worker.postMessage({pix,width,height,lang},[pix.buffer,lang.buffer])
 }).finally(()=>{worker?.terminate();URL.revokeObjectURL(url)})
}
