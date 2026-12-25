{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e},rs=n=>'₹'+Number(n).toLocaleString('en-IN');
const load=(s,k)=>{try{const a=JSON.parse(s.getItem(k)||'[]');return Array.isArray(a)?a:[]}catch{return[]}},save=(s,k,v)=>{try{s.setItem(k,JSON.stringify(v))}catch{}};
const post=async(u,b)=>{const r=await fetch(u,{method:'POST',headers:{'Content-Type':'application/json','x-kk':'1'},body:JSON.stringify(b)}).catch(()=>null);if(!r)throw new Error('No connection. Please check your internet and try again.');const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'Something went wrong. Please try again.'),j);return j};
const KEY='kk-cart',BUY='kk-buy';let cart=load(localStorage,KEY),turn=0,timer;
const toast=$('#toast'),dlg=$('#cart'),say=t=>{toast.textContent=t;toast.className='on';clearTimeout(timer);timer=setTimeout(()=>toast.className='',2600)};
const count=()=>{$('[data-count]').textContent=cart.reduce((a,x)=>a+x.q,0)};
const keep=()=>{save(localStorage,KEY,cart);count()};
async function drawCart(){const box=$('#items'),go=$('#gocheck'),me=++turn;
  const empty=()=>{box.replaceChildren(el('p',{className:'empty',textContent:'Your cart is empty.'}));go.hidden=true;$('.tot').hidden=true;$('#cnote').textContent=''};
  if(!cart.length)return empty();let Q;try{Q=await post('/api/quote',{items:cart})}catch(e){if(me===turn)$('#cnote').textContent=e.message;return}if(me!==turn)return;
  cart=Q.lines.map(l=>({id:l.id,s:l.s,q:l.q}));keep();if(!cart.length){empty();$('#cnote').textContent=Q.notes.join(' ');return}
  box.replaceChildren(...Q.lines.map((l,i)=>{const step=d=>()=>{cart[i].q+=d;if(cart[i].q<1)cart.splice(i,1);keep();drawCart()};
    return el('div',{className:'item'},el('img',{src:l.img,alt:''}),el('div',{},el('strong',{textContent:l.n}),el('span',{textContent:l.s+' · '+rs(l.price)}),el('b',{textContent:rs(l.total)})),el('div',{className:'qty'},el('button',{textContent:'−',ariaLabel:'Reduce '+l.n,onclick:step(-1)}),el('b',{textContent:l.q}),el('button',{textContent:'+',ariaLabel:'Add one more '+l.n,onclick:step(1)})))}));
  $('.tot').hidden=go.hidden=false;$('#csub').textContent=rs(Q.sub);$('#cnote').textContent=[...Q.notes,Q.sub<Q.minOrder?`Minimum order is ${rs(Q.minOrder)}.`:'',Q.ship&&Q.freeAbove?`Add ${rs(Q.freeAbove-Q.sub)} more for free delivery.`:''].filter(Boolean).join(' ')}
/* When the owner changes something in the admin panel, an open page refreshes as soon as it is looked at again. */
const fresh=async()=>{if(document.hidden||$('#msg,#checkout,#track')||dlg.open)return;try{const r=await fetch('/api/version',{cache:'no-store'});if(r.ok&&String((await r.json()).v)!==document.documentElement.dataset.v)location.reload()}catch{}};
addEventListener('focus',fresh);document.addEventListener('visibilitychange',fresh);addEventListener('pageshow',e=>{if(e.persisted)fresh()});
count();$('[data-open]').onclick=()=>{dlg.showModal();drawCart()};$('[data-close]').onclick=()=>dlg.close();dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
$('#gocheck').onclick=()=>{try{sessionStorage.removeItem(BUY)}catch{}};
$$('.card').forEach(c=>{const b=$('.buy',c);if(!b)return;const pick=()=>$('.sizes input:checked',c);
  c.addEventListener('change',()=>{const d=pick().dataset,n=+d.now,w=+d.was,out='out' in d;$('[data-price]',c).replaceChildren(...(n?[el('b',{textContent:rs(n)}),...(w?[el('s',{textContent:rs(w)}),el('em',{textContent:Math.round((1-n/w)*100)+'% off'})]:[])]:[el('b',{className:'soon',textContent:'Price coming soon'})]));
    $('[data-add]',c).disabled=$('[data-buy]',c).disabled=!n||out;$('[data-buy]',c).textContent=n&&out?'Sold out':'Buy now'});
  $('[data-add]',c).onclick=()=>{const id=b.dataset.id,s=pick().value,f=cart.find(x=>x.id===id&&x.s===s);f?f.q++:cart.push({id,s,q:1});keep();say(`${b.dataset.n}, ${s} added to your cart`)};
  $('[data-buy]',c).onclick=()=>{save(sessionStorage,BUY,[{id:b.dataset.id,s:pick().value,q:1}]);location.href='checkout.html?buy=1'}});
const m=$('.menu'),nav=$('#nav');m.onclick=()=>m.setAttribute('aria-expanded',nav.classList.toggle('open'));
$$('[data-f]').forEach(b=>b.onclick=()=>{$$('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x===b));$$('.cards .card').forEach(c=>c.hidden=b.dataset.f&&c.dataset.cat!==b.dataset.f)});
$$('[data-print]').forEach(b=>b.onclick=()=>print());
const mf=$('#msg');if(mf)mf.onsubmit=async e=>{e.preventDefault();const b=$('button',mf),n=$('.formnote',mf);b.disabled=true;try{await post('/api/message',Object.fromEntries(new FormData(mf)));mf.reset();n.textContent='Thank you for contacting us. We have received your message and will get in touch with you.'}catch(x){n.textContent=x.message}b.disabled=false};
const tf=$('#track');if(tf)tf.onsubmit=async e=>{e.preventDefault();try{const r=await post('/api/track',Object.fromEntries(new FormData(tf)));location.href=`order.html?no=${r.no}&t=${r.token}`}catch(x){$('.formnote',tf).textContent=x.message}};
/* checkout */
const cf=$('#checkout');if(cf){
  const buy=new URLSearchParams(location.search).has('buy')&&load(sessionStorage,BUY).length>0;let items=buy?load(sessionStorage,BUY):cart,coupon='',Q=null,busy=false,run=0;
  const err=$('#err'),place=$('#place'),method=()=>$('input[name=method]:checked')?.value;
  const LAB={online:['Pay online','UPI, card, net banking or wallet, through Razorpay'],cod:['Cash on delivery','Pay when your order arrives']};
  function show(q){Q=q;if(q.lines.length!==items.length||q.notes.length){items=q.lines.map(l=>({id:l.id,s:l.s,q:l.q}));store()}
    $('#lines').replaceChildren(...(q.lines.length?q.lines.map((l,i)=>{const st=d=>()=>{items[i].q+=d;if(items[i].q<1)items.splice(i,1);store();refresh()};return el('div',{className:'oline'},el('span',{},`${l.n}, ${l.s}`,el('span',{className:'qty'},el('button',{type:'button',textContent:'−',ariaLabel:'Reduce '+l.n,onclick:st(-1)}),el('b',{textContent:l.q}),el('button',{type:'button',textContent:'+',ariaLabel:'Add one more '+l.n,onclick:st(1)}))),el('b',{textContent:rs(l.total)}))}):[el('p',{},'Your cart is empty. ',el('a',{href:'products.html',textContent:'Go to the shop'}))]));
    const row=(a,b,c='')=>[el('dt',{textContent:a,className:c}),el('dd',{textContent:b,className:c})];
    $('#sums').replaceChildren(...(q.lines.length?[...row('Subtotal',rs(q.sub)),...(q.discount?row(`Discount (${q.coupon})`,'−'+rs(q.discount)):[]),...row('Delivery',q.ship?rs(q.ship):'Free'),...(q.codFee?row('Cash on delivery fee',rs(q.codFee)):[]),...row('Total',rs(q.total),'grand')]:[]));
    $('#cmsg').textContent=q.couponError||(q.coupon?`${q.coupon} applied. You save ${rs(q.discount)}.`:'');
    const cur=method();if(!$('#methods').childElementCount){$('#methods').replaceChildren(...(q.methods.length?q.methods.map((k,i)=>el('label',{className:'pay'},el('input',{type:'radio',name:'method',value:k,checked:cur?k===cur:!i,onchange:refresh}),el('span',{},el('b',{textContent:LAB[k][0]}),LAB[k][1]))):[el('p',{textContent:'We are not taking online orders right now. Please call or WhatsApp us.'})]));if(q.methods[0]==='cod')return refresh()}
    const low=q.sub-q.discount<q.minOrder;err.textContent=[...q.notes,low&&q.lines.length?`The minimum order is ${rs(q.minOrder)}.`:''].filter(Boolean).join(' ');
    place.disabled=busy||!q.lines.length||!q.methods.length||low;place.textContent=q.lines.length?(method()==='online'?'Pay ':'Place order, ')+rs(q.total):'Place order'}
  const store=()=>{if(buy)save(sessionStorage,BUY,items);else{cart=items;keep()}};
  async function refresh(){const me=++run;try{const q=await post('/api/quote',{items,coupon,method:method()});if(me===run)show(q)}catch(e){err.textContent=e.message}}
  $('#apply').onclick=()=>{coupon=$('#coupon').value.trim().toUpperCase();refresh()};$('#coupon').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#apply').click()}};
  const done=r=>{if(buy)try{sessionStorage.removeItem(BUY)}catch{}else{cart=[];keep()}location.href=`order.html?no=${r.no}&t=${r.token}`};
  const lib=()=>new Promise((ok,no)=>{if(window.Razorpay)return ok();const s=el('script',{src:'https://checkout.razorpay.com/v1/checkout.js',onload:ok,onerror:()=>no(new Error('The payment window could not open. Please check your internet and try again.'))});document.head.append(s)});
  const lock=b=>{busy=b;place.disabled=b;if(b)place.textContent='Please wait…';else if(Q)show(Q)};
  cf.onsubmit=async e=>{e.preventDefault();if(busy)return;lock(true);err.textContent='';let msg='';
    try{if(method()==='online')await lib();const f=Object.fromEntries(new FormData(cf)),r=await post('/api/order',{...f,items,coupon:Q.coupon,total:Q.total});
      if(!r.rzp)return done(r);
      new Razorpay({...r.rzp,currency:'INR',theme:{color:'#0c4a1e'},handler:async p=>{try{done(await post('/api/pay',p))}catch(x){location.href=`order.html?no=${r.no}&t=${r.token}`}},modal:{ondismiss:()=>{lock(false);err.textContent='Payment was not completed. You can try again.'}}}).open();return}
    catch(x){msg=x.message;if(x.quote){busy=false;show(x.quote)}}lock(false);err.textContent=msg};
  refresh()}
}
