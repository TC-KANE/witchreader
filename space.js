// Keep legacy keys untouched for the original library.
const raw=window.localStorage
const accounts=()=>JSON.parse(raw.getItem('@profiles')||'{"main":"Principal"}')
export const profile=Object.hasOwn(accounts(),raw.getItem('@profile'))?raw.getItem('@profile'):'main'
const prefix=profile==='main'?'':'@'+profile+':'
const keys=()=>Object.keys(raw).filter(k=>prefix?k.startsWith(prefix):!k.startsWith('@')).map(k=>k.slice(prefix.length))
const api={
 getItem:k=>raw.getItem(prefix+k),setItem:(k,v)=>raw.setItem(prefix+k,v),removeItem:k=>raw.removeItem(prefix+k),
 key:i=>keys()[i]??null,clear:()=>keys().forEach(k=>api.removeItem(k))
}
export const localStorage=new Proxy(Object.create(null),{
 get:(_,k)=>k==='length'?keys().length:Object.hasOwn(api,k)?api[k]:api.getItem(k)??undefined,
 ownKeys:keys,getOwnPropertyDescriptor:()=>({enumerable:true,configurable:true}),
 set:(_,k,v)=>{api.setItem(k,v);return true},deleteProperty:(_,k)=>{api.removeItem(k);return true}
})
export function profiles(){return accounts()}
export function switchTo(id,name){
 if(name)raw.setItem('@profiles',JSON.stringify({...accounts(),[id]:name}))
 raw.setItem('@profile',id)
 location.reload()
}
export async function derive(pin,salt){
 const enc=new TextEncoder()
 const key=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits'])
 const hash=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:300000},key,256)
 return btoa(String.fromCharCode(...new Uint8Array(hash)))
}
