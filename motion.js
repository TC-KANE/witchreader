// A single foreground leaf follows the hand. The lower page moves more slowly.
// Both pages live inside the stage, so transforms never affect the scroll range.
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const translate=percent=>'translate3d('+percent+'%,0,0)'
const clamp=x=>Math.min(1,Math.max(0,x))

export function pageMotion(view){
 const stage=view.parentElement
 let scene
 function layout(s,x){
  const edge=s.dir===1?x:1-x
  return [translate(-100*edge),translate(12*(1-edge))]
 }
 function cancel(){
  if(!scene)return
  const s=scene;scene=null
  s.effects?.forEach(a=>a.cancel())
  s.preview.remove()
  view.style.removeProperty('transform')
  view.classList.remove('leaf','under')
 }
 function draw(s,x){
  s.progress=clamp(x)
  const [front,rear]=layout(s,s.progress)
  s.front.style.transform=front
  s.rear.style.transform=rear
 }
 function begin(dir,content){
  cancel()
  if(reduced.matches||!view.firstElementChild)return
  const preview=document.createElement('div')
  preview.className='sheet'
  preview.inert=true
  preview.setAttribute('aria-hidden','true')
  preview.append(content)
  stage.append(preview)
  const front=dir===1?view:preview,rear=dir===1?preview:view
  front.classList.add('leaf');rear.classList.add('under')
  scene={preview,front,rear,dir,content,progress:0}
  draw(scene,0)
 }
 function drag(dir,content,progress){
  if(scene?.content!==content)begin(dir,content)
  if(scene&&!scene.effects)draw(scene,progress)
 }
 async function settle(commit,speed=0){
  const s=scene
  if(!s)return
  const end=commit?1:0
  const delta=Math.abs(end-s.progress)
  if(delta>.001&&!reduced.matches){
   const from=layout(s,s.progress),to=layout(s,end)
   const duration=Math.max(95,(commit?255:180)*Math.sqrt(delta)/(1+Math.min(.45,Math.abs(speed)*.16)))
   const timing={duration,easing:commit?'cubic-bezier(.19,.74,.26,1)':'cubic-bezier(.23,.8,.3,1)',fill:'forwards'}
   s.effects=[s.front,s.rear].map((node,i)=>node.animate([{transform:from[i]},{transform:to[i]}],timing))
   await Promise.allSettled(s.effects.map(a=>a.finished))
  }
  if(scene===s)cancel()
 }
 return {cancel,drag,rollback:()=>settle(false),async finish(dir,content,speed){
  if(scene?.content!==content||scene.effects)begin(dir,content)
  await settle(true,speed)
 }}
}
