{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const m=$('.menu'),nav=$('#nav');m.onclick=()=>m.setAttribute('aria-expanded',nav.classList.toggle('open'));
$$('[data-f]').forEach(b=>b.onclick=()=>{$$('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x===b));$$('.cards .card').forEach(c=>c.hidden=b.dataset.f&&c.dataset.cat!==b.dataset.f)});
/* The contact form opens WhatsApp with the message filled in. Nothing is stored. */
const f=$('#msg');if(f){const t=new URLSearchParams(location.search).get('type'),o=[...f.type.options].find(o=>o.value===t);if(o)o.selected=true;
f.onsubmit=e=>{e.preventDefault();const d=new FormData(f),L={name:'Name',org:'Organisation',email:'Email',phone:'Mobile',city:'City and state',type:'About',text:'Message'};
const msg=Object.keys(L).filter(k=>d.get(k)).map(k=>L[k]+': '+d.get(k)).join('\n');open('https://wa.me/'+$('[data-wa]').dataset.wa+'?text='+encodeURIComponent(msg),'_blank','noopener');$('.formnote').textContent='WhatsApp will open with your message. Press send there.'}}
}
