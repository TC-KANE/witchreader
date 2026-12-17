import {localStorage as db,profiles,profile,switchTo,derive} from './space'
let locked=false
async function unlock(){
 if(!db.lockPIN||locked)return
 locked=true
 const {salt,hash}=JSON.parse(db.lockPIN)
 const shield=document.createElement('dialog')
 shield.style.cssText='width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;margin:0;border:none;border-radius:0;align-content:center;background:var(--bg)'
 shield.innerHTML='<form style="max-width:340px;display:grid;margin:auto;gap:12px"><h2></h2><input type="password" inputmode="numeric" maxlength="12" required autocomplete="off" aria-label="PIN" placeholder="PIN"><button class="primary">Desbloquear</button><small role="status"></small></form>'
 shield.oncancel=e=>e.preventDefault()
 const form=shield.firstChild,field=form.querySelector('input'),status=form.querySelector('small')
 form.firstChild.textContent=profiles()[profile]
 for(const [id,name] of Object.entries(profiles()))if(id!==profile){
  const b=document.createElement('button');b.type='button';b.textContent='Cambiar a '+name;b.onclick=()=>switchTo(id);form.append(b)
 }
 document.body.append(shield);shield.showModal()
 await new Promise(resolve=>{
  let pending=false
  const done=()=>{shield.close();shield.remove();locked=false;delete window.witchUnlock;resolve()}
  form.onsubmit=async e=>{
   e.preventDefault();if(pending)return
   pending=true
   if(await derive(field.value,salt)===hash)return done()
   field.value='';status.textContent='PIN incorrecto. Esperá unos segundos.'
   setTimeout(()=>{pending=false;status.textContent=''},3000)
  }
  if(window.WitchDevice?.canVerify()&&db.deviceLock==='1'){
   const b=document.createElement('button');b.type='button';b.textContent='Usar bloqueo del dispositivo'
   window.witchUnlock=done;b.onclick=()=>WitchDevice.verify();form.append(b)
  }
 })
}
unlock().then(()=>import('./reader'))
document.addEventListener('visibilitychange',()=>{if(document.hidden&&db.lockPIN)unlock()})
