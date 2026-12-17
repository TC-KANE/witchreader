// Book bytes and thumbnails are separate from the small reading journal.
import {profile} from './space'
async function nativeKey(name){
 if(profile==='main')return name
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(profile+':'+name))
 return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('')+(name.endsWith('.jpg')?'.jpg':'')
}
const native=window.ReaderFiles
let dir
export async function init(){
 if(native)return
 try{dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('witchreader'+(profile==='main'?'':'-'+profile),{create:true})}catch{ return false }
 return true
}
export async function write(name,bytes){
 if(native){
  name=await nativeKey(name)
  if(!native.start(name))throw Error('storage')
  for(let i=0;i<bytes.length;i+=32768)
   if(!native.append(name,btoa(String.fromCharCode(...bytes.subarray(i,i+32768)))))throw Error('storage')
  return
 }
 if(!dir)throw Error('storage')
 const file=await dir.getFileHandle(name,{create:true}),out=await file.createWritable()
 await out.write(bytes);await out.close()
}
export async function read(name){
 if(native){
  name=await nativeKey(name)
  const n=native.size(name)
  if(n<0)throw Error('missing')
  const bytes=new Uint8Array(n)
  for(let i=0;i<n;i+=65536)bytes.set(Uint8Array.from(atob(native.chunk(name,i)),c=>c.charCodeAt(0)),i)
  return bytes
 }
 return new Uint8Array(await (await (await dir.getFileHandle(name)).getFile()).arrayBuffer())
}
export async function remove(name){if(native)native.remove(await nativeKey(name));else await dir.removeEntry(name).catch(()=>{})}
