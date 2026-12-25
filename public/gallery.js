// Gallery page: albums, "Show more photos", and a large view with keys and swipe
{
const $=s=>document.querySelector(s),all=[...document.querySelectorAll('.photos figure')],tabs=[...document.querySelectorAll('[data-g]')],more=$('#more'),box=$('#zoom'),STEP=24;let cat='',max=STEP,at=0,x0;
const shown=()=>all.filter(f=>!cat||f.dataset.cat===cat);
const draw=()=>{const s=shown();all.forEach(f=>f.hidden=true);s.slice(0,max).forEach(f=>f.hidden=false);more.hidden=s.length<=max};
tabs.forEach(b=>b.onclick=()=>{cat=b.dataset.g;max=STEP;tabs.forEach(t=>t.setAttribute('aria-pressed',t===b));draw()});
more.onclick=()=>{const i=max;max+=STEP;draw();shown()[i]?.querySelector('a').focus()};
const show=i=>{const s=shown();at=(i+s.length)%s.length;const f=s[at],im=box.querySelector('img'),c=f.querySelector('figcaption')?.textContent||'';im.src=f.querySelector('a').href;im.alt=f.querySelector('img').alt;box.querySelector('p').textContent=c;for(const b of box.querySelectorAll('[data-step]'))b.hidden=s.length<2};
all.forEach(f=>f.querySelector('a').onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();show(shown().indexOf(f));box.showModal()});
box.onclick=e=>{const b=e.target.closest('button');if(b?.dataset.step)show(at+ +b.dataset.step);else if(b||e.target===box)box.close()};
box.onkeydown=e=>{if(e.key==='ArrowRight')show(at+1);if(e.key==='ArrowLeft')show(at-1)};
box.addEventListener('touchstart',e=>{x0=e.touches.length===1?e.touches[0].clientX:null},{passive:true});box.addEventListener('touchend',e=>{if(x0==null)return;const d=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(d)>50)show(at+(d<0?1:-1))},{passive:true});
draw();
}
