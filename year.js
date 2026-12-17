import qr from 'qrcode-generator'

export function poster(canvas,{year,brand,headline,days,streak,views,unit,months,url}){
 canvas.width=1080;canvas.height=1920
 const ctx=canvas.getContext('2d'),ivory='#fff4e6',rose='#ff98ac',ink='#170d17'
 function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 function text(value,x,y,size,color=ivory,width=930,font='700 '+size+'px Montserrat, sans-serif'){
  ctx.font=font;ctx.fillStyle=color;ctx.fillText(value,x,y,width)
 }
 const night=ctx.createRadialGradient(830,280,60,790,390,950)
 night.addColorStop(0,'#f03460');night.addColorStop(.48,'#921637');night.addColorStop(1,ink)
 rect(0,0,1080,1920,night)
 ctx.save();ctx.translate(832,357);ctx.rotate(-.29)
 for(let i=0;i<16;i++){
  ctx.beginPath();ctx.ellipse(0,0,200+i*26,176+i*10,0,0,2*Math.PI)
  ctx.strokeStyle='#ffadbb88';ctx.lineWidth=2;ctx.stroke()
 }
 ctx.restore()
 for(const [x,y,r] of [[810,328,112],[949,186,32],[687,470,26],[526,604,20]]){
  ctx.fillStyle=ivory;ctx.beginPath();ctx.moveTo(x,y-r)
  for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]])ctx.quadraticCurveTo(x,y,x+a*r*.79,y+b*r)
  ctx.fill()
 }
 text(brand,76,115,52)
 text('Mi año',70,347,150,ivory,580,'400 150px Lora, serif')
 text('de lectura',70,510,150,ivory,598,'400 150px Lora, serif')
 text(year,69,684,165,rose)
 rect(76,764,928,2,'#ffced680')
 text('TIEMPO DE LECTURA',76,851,36,rose)
 text(headline,66,1018,152)
 for(const [x,n,label] of [[76,days,'Días leídos'],[395,views,unit],[740,streak,'Racha en días']]){
  text(n.toLocaleString('es-AR'),x,1180,85,ivory,275);text(label,x,1240,35,rose,270)
 }
 const peak=Math.max(1,...months)
 months.forEach((n,i)=>{
  const x=77+79*i,h=Math.max(5,209*n/peak)
  rect(x,1500-h,58,h,n===peak?ivory:n?'#ef4266':'#814656')
  text('EFMAMJJASOND'[i],x+12,1555,34,rose)
 })
 rect(0,1615,1080,305,ivory)
 text('Leé conmigo',75,1744,76,ink,640,'400 76px Lora, serif')
 text('Descargá '+brand+' para Android',78,1822,35,'#9b1735',622)
 const code=qr(0,'M');code.addData(url);code.make()
 const n=code.getModuleCount(),scale=Math.floor(292/(n+8)),left=Math.round(861-scale*n/2),top=Math.round(1767-scale*n/2)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(code.isDark(i,j))rect(left+j*scale,top+i*scale,scale,scale,ink)
}

export async function share(canvas,summary,name){
 const png=canvas.toDataURL('image/png')
 if(window.WitchDevice?.shareYear){
  if(!WitchDevice.shareYear(png.split(',')[1],summary))throw Error()
  return ''
 }
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 const files=[new File([blob],name,{type:'image/png'})]
 if(navigator.share&&navigator.canShare?.({files,text:summary})){
  await navigator.share({files,text:summary})
  return ''
 }
 const a=document.createElement('a')
 a.download=name;a.href=URL.createObjectURL(blob);a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 await navigator.clipboard.writeText(summary)
 return 'Imagen lista para descargar. Copié el resumen y el enlace a la APK.'
}
