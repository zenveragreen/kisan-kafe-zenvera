// Home page slides: they move by themselves, by swipe and by the dots. They wait while someone reads the text or uses the dots.
{
const box=document.querySelector('.slider'),track=box.querySelector('.slides'),S=[...track.children],dots=[...box.querySelectorAll('[data-go]')],calm=matchMedia('(prefers-reduced-motion:reduce)');
let at=0,timer,settle;const held=new Set();
const mark=()=>{S.forEach((s,i)=>s.inert=i!==at);dots.forEach((d,i)=>i===at?d.setAttribute('aria-current','true'):d.removeAttribute('aria-current'))};
const go=i=>{at=(i+S.length)%S.length;mark();track.scrollTo({left:at*track.clientWidth,behavior:calm.matches?'auto':'smooth'});plan()};
const plan=()=>{clearTimeout(timer);if(!calm.matches&&!held.size&&!document.hidden)timer=setTimeout(()=>go(at+1),5000)};
const hold=(k,on)=>{on?held.add(k):held.delete(k);plan()};
dots.forEach((d,i)=>d.onclick=()=>go(i));
track.onscroll=()=>{clearTimeout(settle);settle=setTimeout(()=>{const i=Math.round(track.scrollLeft/track.clientWidth);if(i!==at){at=i;mark()}plan()},120)};
for(const x of box.querySelectorAll('.say,.ctl')){x.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hold('mouse',true)});x.addEventListener('pointerleave',()=>hold('mouse',false))}
box.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))hold('keys',true)});box.addEventListener('focusout',()=>hold('keys',false));
track.addEventListener('touchstart',()=>hold('touch',true),{passive:true});for(const t of ['touchend','touchcancel'])track.addEventListener(t,()=>hold('touch',false),{passive:true});
document.addEventListener('visibilitychange',plan);addEventListener('resize',()=>track.scrollTo({left:at*track.clientWidth,behavior:'instant'}));
box.classList.add('on');mark();plan();
}
