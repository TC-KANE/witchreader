import qr from 'qrcode-generator'
import jsQR from 'jsqr'
export function codeImage(text){
 const box=document.createElement('details'),label=document.createElement('summary')
 label.textContent='Mostrar QR'
 label.style.cssText='cursor:pointer;padding:12px'
 box.append(label)
 box.ontoggle=()=>{
  if(!box.open||box.children.length>1)return
  try{
   const matrix=qr(0,'L')
   matrix.addData(text);matrix.make()
   const n=matrix.getModuleCount(),canvas=document.createElement('canvas')
   canvas.width=canvas.height=(n+8)*6
   canvas.style.cssText='width:min(100%,420px);height:auto;image-rendering:pixelated'
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
   ctx.fillStyle='#000'
   for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(matrix.isDark(y,x))ctx.fillRect((x+4)*6,(y+4)*6,6,6)
   box.append(canvas)
  }catch{box.append('El código es demasiado largo para QR. Copialo como texto.')}
 }
 return box
}
export function scanCode(input,status){
 const label=document.createElement('label'),picker=document.createElement('input')
 label.textContent='Leer QR desde una foto'
 label.style.cssText='display:block;padding:12px;cursor:pointer'
 picker.type='file';picker.accept='image/*';picker.hidden=true
 label.append(picker)
 picker.onchange=async()=>{
  try{
   const file=picker.files[0]
   if(!file||file.size>16000000)throw Error()
   const img=await createImageBitmap(file),canvas=document.createElement('canvas')
   const scale=Math.min(1,2000/Math.max(img.width,img.height))
   canvas.width=img.width*scale;canvas.height=img.height*scale
   const ctx=canvas.getContext('2d')
   ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close()
   const result=jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)
   if(!result)throw Error()
   input.value=result.data;status.textContent='Código leído. Revisá antes de continuar.'
  }catch{status.textContent='No se pudo leer el QR. Probá otra foto o pegá el código.'}
  picker.value=''
 }
 return label
}
