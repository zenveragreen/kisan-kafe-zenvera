// Makes the information-only website for GitHub Pages in the github-site folder: node build-github.js
// GitHub Pages cannot run the shop or the admin panel and does not allow online shops, so cart, prices, checkout and orders are left out.
// Texts, photos and products come from a copy of this computer's store. Your store itself is only read.
const fs=require('fs'),path=require('path'),os=require('os'),{DatabaseSync}=require('node:sqlite');
const URL_=process.env.SITE_URL||'https://zenveragreen-bot.github.io/kisan-kafe-zenvera',NAME='Kisan Kafe Zenvera',OUT=path.join(__dirname,'github-site'),PUB=path.join(__dirname,'public');
const SRC=process.env.DATA_DIR||path.join(__dirname,'data'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'kk-'));
if(fs.existsSync(path.join(SRC,'store.db'))){const d=new DatabaseSync(path.join(SRC,'store.db'),{readOnly:true});d.prepare('VACUUM INTO ?').run(path.join(TMP,'store.db'));d.close()}
process.env.DATA_DIR=TMP;process.env.SITE_URL=URL_;
// Christmas and New Year decoration. The visitor's browser shows it by India date and it is gone after 5 January 2027.
const FEST={x:['2026-12-20','2026-12-26','Merry Christmas and a Happy New Year from all of us at '+NAME],n:['2026-12-27','2027-01-05','Happy New Year 2027 from all of us at '+NAME]};
const festJs=`<script>{const d=new Date(Date.now()+198e5).toISOString().slice(0,10),f=${JSON.stringify(Object.entries(FEST).map(([k,[a,b]])=>[k,a,b]))}.find(f=>d>=f[1]&&d<=f[2]);if(f)document.documentElement.dataset.fest=f[0]}</script>`;
const bulbs=on=>{let s='<path d="M0 6Q120 44 240 6" fill="none" stroke="#4a2a10" stroke-width="2"/>';[['#c21f1f',20],['#ffffff',60],['#1f7a35',100],['#c21f1f',140],['#ffffff',180],['#1f7a35',220]].forEach(([c,x],i)=>{if(i%2!==on)return;const t=x/240,y=6*(1-t)**2+88*t*(1-t)+6*t*t;s+=`<path d="M${x-3} ${(y-1).toFixed(1)}h6v5h-6z" fill="#4a2a10"/><ellipse cx="${x}" cy="${(y+11).toFixed(1)}" rx="6" ry="8.500" fill="${c}" stroke="#4a2a10" stroke-opacity=".35"/>`});return "url('data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="48">'+s+'</svg>').replace(/'/g,'%27')+"')"};
const festCss=`
/* Christmas and New Year */
.fest,.star{display:none}[data-fest=x] .fest-x,[data-fest=n] .fest-n{display:block}.fest-x{background:#a51d1a}.fest-n{background:var(--green)}
[data-fest] :is(.hero,.title)::before,[data-fest] :is(.hero,.title)::after{content:"";position:absolute;inset:0 0 auto;height:48px;background:${bulbs(0)} 0 0/240px 48px repeat-x;pointer-events:none}
[data-fest] :is(.hero,.title)::after{background-image:${bulbs(1)}}
[data-fest] .hero{padding-top:62px}[data-fest] .title{padding-top:clamp(70px,7vw,96px)}
[data-fest] .star{display:block;position:absolute;z-index:2;left:50%;top:0;width:9%;transform:translate(-50%,-58%)}[data-fest] .hutbig{position:relative}
[data-fest=x] .hutbig .roof{filter:drop-shadow(0 -6px 0 #fff)}
@media(prefers-reduced-motion:no-preference){[data-fest] :is(.hero,.title)::before{animation:glow 2.8s ease-in-out infinite}[data-fest] :is(.hero,.title)::after{animation:glow 2.8s ease-in-out -1.4s infinite}}@keyframes glow{50%{opacity:.55}}
`;
const {db,kv,products,saveProduct,settings}=require('./db'),SEO=require('./seo');
for(const t of ['orders','messages','sessions'])db.exec('DELETE FROM '+t);
products(true).forEach(p=>saveProduct({...p,v:p.v.map(v=>({s:v.s}))})); // no prices or stock
// Wording that only makes sense in a shop. Anything changed in the admin panel wins.
const noBuy=s=>s.replace(/^Buy (\w)/,(_,c)=>c.toUpperCase()).replace(/^Shop (\w)/,(_,c)=>c.toUpperCase()).replace(/\. (Buy|Order) [^.]*\./g,'.').replace(/ before you order/,' first').replace(/ [Oo]nline(?= \||\.|,| from)/g,'');
const text={'home.shop.title':'Our honey, amla and bee products','home.shop.text':'Open a product to see its pack sizes, uses and details.','home.end.text':'See our range, source in bulk, promote your products or explore a partnership.','shop.title':'Our honey, amla and bee products','cat.honey.title':'Pure honey from Haryana',
 'contact.intro':'Sourcing honey in bulk, looking for a market for your own products, or have a question about our range? Write to us.','seo.contact.desc':'Contact Kisan Kafe and Zenvera Green in Sonipat and Karnal, Haryana, about honey, bulk supply and partnerships.','seo.contact.title':'Contact Kisan Kafe | Honey Brand in Sonipat & Karnal',
 'privacy.1':'This website does not ask you to log in and does not store your details. When you write to us on WhatsApp, by email or by phone, we receive what you send us.','privacy.2':'We use your details only to answer you and to keep the records the law requires.','privacy.3':'No payments are taken on this website.','privacy.4':'This website does not set its own cookies. It is hosted on GitHub Pages, which may log visitors’ IP addresses for security.',
 'terms.2':'This website gives information about our products. It does not take orders or payments.','terms.3':'Pack sizes and availability can change. Please contact us for current details.'};
for(const [k,[t,d]] of Object.entries({...SEO.PAGES,...SEO.PRODUCTS}))for(const [f,v] of [['title',t],['desc',d]])text[`seo.${k}.${f}`]??=noBuy(v);
kv.set('content',{...text,...kv.get('content',{})});
const W=require('./views'),s=settings(),esc=x=>String(x).replace(/&/g,'&amp;').replace(/"/g,'&quot;');
const wa=t=>esc(`https://wa.me/${s.wa}?text=${encodeURIComponent(t)}`);
const swap=(h,a,b,must)=>{const n=h.replace(a,b);if(must&&n===h)throw Error('Page layout changed, update build-github.js: '+a);return n};
function info(h){
  h=swap(h,/<button class="btn basket"[\s\S]*?<\/button>/,`<a class="btn call" href="${wa('Hello Kisan Kafe, I have a question about your products.')}" target="_blank" rel="noopener">WhatsApp</a>`,1);
  h=swap(h,/<dialog id="cart"[\s\S]*<script src="shop\.js"><\/script>/,'<script src="site.js"></script>',1);
  h=swap(h,'<a href="track.html">Track your order</a>','',1);
  h=h.replace(/<p class="price"[\s\S]*?<\/p><fieldset class="sizes">[\s\S]*?<\/legend>([\s\S]*?)<\/fieldset>\s*<div class="buy" data-id="([^"]*)" data-n="([^"]*)">[\s\S]*?<\/div>/g,(_,z,id,n)=>`<p class="packs"><b>Pack sizes:</b> ${[...z.matchAll(/<span>([^<]*)<\/span>/g)].map(m=>m[1]).join(', ')}</p><div class="ask"><a class="btn line" href="${id}.html">Details</a><a class="btn" href="${wa(`Hello Kisan Kafe, please tell me more about ${n.replace(/&amp;/g,'&')}.`)}" target="_blank" rel="noopener">Ask on WhatsApp</a></div>`);
  h=h.replace(/(<h1>[\s\S]*?<div class="ask">)<a class="btn line" href="[^"]*">Details<\/a>/,(m,a)=>/class="split top0 card"/.test(h)?a:m);
  h=h.replace(/>Shop now</g,'>See our products<').replace(/>Go to the shop</g,'>See our products<').replace(/(<nav[\s\S]*?products\.html"[^>]*>)Shop</,'$1Products<').replace('<h2>Shop</h2>','<h2>Products</h2>').replace(/>Buy honey online</g,'>Honey guide<').replace(/(<p class="crumb"><a href="products\.html">)Shop</,'$1Products<').replace(/"name":"Shop"/g,'"name":"Products"').replace('<option>Help with an order</option>','').replace(/Bulk honey order/g,'Bulk honey').replace(/Bulk%20honey%20order/g,'Bulk%20honey').replace(/>Bulk orders</g,'>Bulk supply<').replace('<h2>Payment</h2>','').replace('<h2>Orders</h2>','<h2>Orders and payments</h2>').replace('<h2>Prices and payment</h2>','<h2>Availability</h2>').replace('<h2>Your cart</h2>','<h2>Cookies and hosting</h2>').replace(/or the product may no longer be on sale/,'or the product may no longer be listed');
  // The website's name: titles, search results, WhatsApp greeting and footer
  h=h.replace(/<title>[^<]*<\/title>|<meta property="og:title"[^>]*>/g,t=>t.replace(/Kisan Kafe(?! Zenvera)(?=\s*\||<|"|$)/g,NAME)).replace('og:site_name" content="Kisan Kafe"',`og:site_name" content="${NAME}"`).replace('"@type":"WebSite","name":"Kisan Kafe"',`"@type":"WebSite","name":"${NAME}"`).replace(/Hello%20Kisan%20Kafe(?!%20Z)/g,'Hello%20Kisan%20Kafe%20Zenvera').replace('More from Kisan Kafe<','More from '+NAME+'<');
  h=swap(h,'<p class="legal"><span>Copyright © 2026 Zenvera Green.','<p class="legal"><span><b>'+NAME+'</b></span><span>Copyright © 2026 Zenvera Green.',1);
  h=swap(h,'</head>',festJs+'</head>',1);h=swap(h,/<header class="top">/,Object.entries(FEST).map(([k,f])=>`<p class="announce fest fest-${k}">${f[2]}</p>`).join('')+'<header class="top">',1);
  h=h.replace('<div class="hutbig">','<div class="hutbig"><svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" stroke="#a51d1a" stroke-width="1.4" stroke-linejoin="round" d="m12 1.800 3 6.700 7.300.8-5.400 4.900 1.500 7.200L12 17.700l-6.400 3.700 1.500-7.200L1.700 9.300 9 8.500z"/></svg>');
  return h.replace('<button class="btn">Send message</button>',`<button class="btn" data-wa="${esc(s.wa)}">Send on WhatsApp</button>`)}
if(fs.existsSync(OUT))fs.rmSync(OUT,{recursive:true});fs.mkdirSync(OUT);
const pages=[],put=(n,h)=>fs.writeFileSync(path.join(OUT,n+'.html'),info(h));
for(const n of W.STATIC){if(['checkout','track','refund','shipping'].includes(n))continue;put(n,W.render(n));pages.push(n)}
for(const p of products()){put(p.id,W.render('product',p));pages.push(p.id)}
put('404',W.render('notfound').replace('<head>',`<head><base href="${new URL(URL_).pathname.replace(/\/?$/,'/')}">`));
fs.cpSync(path.join(PUB,'images'),path.join(OUT,'images'),{recursive:true});
if(fs.existsSync(path.join(SRC,'uploads'))&&fs.readdirSync(path.join(SRC,'uploads')).length){const all=fs.readdirSync(OUT).filter(f=>f.endsWith('.html')).map(f=>fs.readFileSync(path.join(OUT,f),'utf8')).join('');fs.mkdirSync(path.join(OUT,'uploads'));for(const f of fs.readdirSync(path.join(SRC,'uploads')))if(all.includes('uploads/'+f))fs.copyFileSync(path.join(SRC,'uploads',f),path.join(OUT,'uploads',f))}
fs.writeFileSync(path.join(OUT,'style.css'),fs.readFileSync(path.join(PUB,'style.css'),'utf8')+`
.packs{margin:0 0 14px!important}.ask{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto}.ask .btn{flex:1 1 auto;padding-inline:10px;white-space:nowrap;text-align:center}.pd .split .ask{max-width:300px;margin-top:18px}
.call{margin-left:auto;white-space:nowrap}@media(min-width:1180px){.call{order:2;margin-left:0}}@media(max-width:1179px){.call{margin:0}}@media(max-width:560px){.call{display:none}}
`+festCss);
fs.writeFileSync(path.join(OUT,'site.js'),`{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const m=$('.menu'),nav=$('#nav');m.onclick=()=>m.setAttribute('aria-expanded',nav.classList.toggle('open'));
$$('[data-f]').forEach(b=>b.onclick=()=>{$$('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x===b));$$('.cards .card').forEach(c=>c.hidden=b.dataset.f&&c.dataset.cat!==b.dataset.f)});
/* The contact form opens WhatsApp with the message filled in. Nothing is stored. */
const f=$('#msg');if(f){const t=new URLSearchParams(location.search).get('type'),o=[...f.type.options].find(o=>o.value===t);if(o)o.selected=true;
f.onsubmit=e=>{e.preventDefault();const d=new FormData(f),L={name:'Name',org:'Organisation',email:'Email',phone:'Mobile',city:'City and state',type:'About',text:'Message'};
const msg=Object.keys(L).filter(k=>d.get(k)).map(k=>L[k]+': '+d.get(k)).join('\\n');open('https://wa.me/'+$('[data-wa]').dataset.wa+'?text='+encodeURIComponent(msg),'_blank','noopener');$('.formnote').textContent='WhatsApp will open with your message. Press send there.'}}
}
`);
fs.writeFileSync(path.join(OUT,'.nojekyll'),'');
fs.writeFileSync(path.join(OUT,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${W.SITE}sitemap.xml\n`);
fs.writeFileSync(path.join(OUT,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(n=>`<url><loc>${W.SITE}${n==='index'?'':n+'.html'}</loc></url>`).join('')}</urlset>`);
db.close();fs.rmSync(TMP,{recursive:true,force:true});
// Checks: every local link and photo exists, and nothing from the shop is left
const bad=[];for(const f of fs.readdirSync(OUT).filter(f=>f.endsWith('.html'))){const h=fs.readFileSync(path.join(OUT,f),'utf8');
  for(const m of h.matchAll(/(?:href|src)="([^"#?:]+)(?:[?#][^"]*)?"/g))if(!m[1].startsWith('/')&&!fs.existsSync(path.join(OUT,m[1])))bad.push(f+': missing '+m[1]);
  const t=h.replace(/<style[\s\S]*?<\/style>/g,'');for(const w of ['cart','checkout','Buy ','Shop','₹','Price coming','Razorpay','place an order','Track your','undefined','Order from','Order now'])if(t.includes(w))bad.push(f+': "'+w+'" '+t.slice(Math.max(0,t.indexOf(w)-50),t.indexOf(w)+40).replace(/\s+/g,' '))}
if(bad.length){console.error(bad.join('\n'));process.exitCode=1}else console.log(`${pages.length} pages ready in github-site for ${W.SITE}`);
