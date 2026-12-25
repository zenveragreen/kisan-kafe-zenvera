// Makes the information-only website for GitHub Pages in the github-site folder: node build-github.js
// GitHub Pages cannot run the shop or the admin panel and does not allow online shops, so cart, prices, checkout and orders are left out.
// Texts, photos and products come from a copy of this computer's store. Your store itself is only read.
const fs=require('fs'),path=require('path'),os=require('os'),{DatabaseSync}=require('node:sqlite');
const URL_=process.env.SITE_URL||'https://zenveragreen.github.io/kisan-kafe-zenvera',NAME='Kisan Kafe Zenvera',OUT=process.env.SITE_OUT||path.join(__dirname,'github-site'),PUB=path.join(__dirname,'public');
const SRC=process.env.DATA_DIR||path.join(__dirname,'data'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'kk-'));
const DATA=process.env.SITE_DATA; // the content folder of the repository, used by GitHub itself
if(!DATA&&fs.existsSync(path.join(SRC,'store.db'))){const d=new DatabaseSync(path.join(SRC,'store.db'),{readOnly:true});d.prepare('VACUUM INTO ?').run(path.join(TMP,'store.db'));d.close()}
process.env.DATA_DIR=TMP;process.env.SITE_URL=URL_;
// Christmas and New Year decoration. The visitor's browser shows it by India date and it is gone after 5 January 2027.
const FEST={x:['2026-12-20','2026-12-26','Merry Christmas and a Happy New Year from all of us at '+NAME],n:['2026-12-27','2027-01-05','Happy New Year 2027 from all of us at '+NAME]};
const festJs=`<script>{const d=new Date(Date.now()+198e5).toISOString().slice(0,10),f=${JSON.stringify(Object.entries(FEST).map(([k,[a,b]])=>[k,a,b]))}.find(f=>d>=f[1]&&d<=f[2]);if(f)document.documentElement.dataset.fest=f[0]}</script>`;
const uri=(w,h,s)=>"url('data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+s+'</svg>').replace(/'/g,'%27')+"')";
// Six coloured bulbs on a wire. Three groups take turns: group -1 draws the wire and the bulbs that are off.
const COL=['#ff3b30','#ffc21a','#2fd159','#38a5ff','#ff7a1a','#ff4fa3'],DIM=['#7d2420','#8a6a1c','#1f6b36','#22597f','#8a4a1c','#7d2f55'];
const bulb=(x,y,c,on)=>(on?`<radialGradient id="g${x}"><stop offset="0" stop-color="${c}" stop-opacity=".85"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${y+12}" r="21" fill="url(#g${x})"/>`:`<path d="M${x-3} ${y-1}h6v6h-6z" fill="#3a2412"/>`)+`<ellipse cx="${x}" cy="${y+12}" rx="6.500" ry="9" fill="${c}"/>`+(on?`<ellipse cx="${x-2}" cy="${y+9}" rx="1.800" ry="3" fill="#fff" fill-opacity=".85"/>`:'');
const lights=g=>uri(300,66,(g<0?'<path d="M0 6Q150 48 300 6" fill="none" stroke="#3a2412" stroke-width="2.500"/>':'')+COL.map((c,i)=>{if(g>=0&&i%3!==g)return '';const x=25+i*50,u=x/300;return bulb(x,Math.round(6*(1-u)**2+96*u*(1-u)+6*u*u),g<0?DIM[i]:c,g>=0)}).join(''));
// The same bulbs along the roof of the hut
const roofLights=`<svg class="rl" viewBox="0 0 1259 446" aria-hidden="true">${[0,1,2].map(g=>`<g class="b${g}">${[...Array(14)].map((_,i)=>{if(i%3!==g)return '';const s=i<7?-1:1,k=(i%7+.6)/7,x=Math.round(629+s*k*610),y=Math.round(34+k*330+k*k*52),c=COL[i%6];return `<circle cx="${x}" cy="${y}" r="30" fill="${c}" opacity=".35"/><circle cx="${x}" cy="${y}" r="13" fill="${c}"/>`}).join('')}</g>`).join('')}</svg>`;
const dots=(n,seed,c,r0,r1)=>{let r=seed,s='';const f=()=>(r=(r*16807)%2147483647)/2147483647;for(let i=0;i<n;i++)s+=`<circle cx="${(10+f()*340).toFixed(0)}" cy="${(10+f()*340).toFixed(0)}" r="${(r0+f()*(r1-r0)).toFixed(1)}" fill="${c}" fill-opacity="${(.55+f()*.45).toFixed(2)}"/>`;return uri(360,360,s)};
const burst=(x,y,c,d)=>`<g transform="translate(${x} ${y})"><g class="fw" style="animation-delay:${d}s" stroke="${c}" stroke-width="3" stroke-linecap="round">${[...Array(14)].map((_,i)=>`<path d="M0 -20V-${i%2?44:58}" transform="rotate(${(i*360/14).toFixed(0)})"/>`).join('')}</g></g>`;
const LIGHTS='<div class="lights" aria-hidden="true"><i></i><i></i><i></i></div>',SKY='<div class="snow" aria-hidden="true"><i></i><i></i></div><svg class="fire" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true">'+burst(572,96,'#ffd54a',0)+burst(1022,118,'#ff7a6b',-1.1)+burst(668,70,'#7fe3a1',-2.1)+'</svg>'+LIGHTS;
const festCss=`
/* Christmas and New Year */
.fest,.star,.lights,.snow,.fire,.rl{display:none}[data-fest=x] .fest-x,[data-fest=n] .fest-n{display:block}.fest-x{background:#a51d1a}.fest-n{background:var(--green)}
[data-fest] .lights{display:block;position:absolute;z-index:2;inset:0 0 auto;height:66px;background:${lights(-1)} 0 0/300px 66px repeat-x;pointer-events:none}.lights i{position:absolute;inset:0;background:${lights(0)} 0 0/300px 66px repeat-x}.lights i:nth-child(2){background-image:${lights(1)}}.lights i:nth-child(3){background-image:${lights(2)}}
[data-fest] .hero{padding-top:58px;background:linear-gradient(#0a1b33,#12384a 62%,#1f5b58)}[data-fest] .title{padding-top:78px}
[data-fest] .hero :is(h1,h2){color:#ffd75f}[data-fest] .hero p{color:#f6f1e3}[data-fest] .hero .btn:not(.line){background:var(--honey);border-color:var(--honey);color:var(--ink)}[data-fest] .hero .btn:not(.line):hover{background:#ffd75f}[data-fest] .hero .btn.line{border-color:#fff}
[data-fest] .hero .roof{fill:#b8651d}[data-fest] .hutbig{position:relative}[data-fest] .rl{display:block;position:absolute;z-index:2;inset:0 0 auto;width:100%;overflow:visible}
[data-fest] .star{display:block;position:absolute;z-index:3;left:50%;top:0;width:10%;transform:translate(-50%,-62%);filter:drop-shadow(0 0 10px #ffd54a)}
[data-fest=x] .hutbig .roof{filter:drop-shadow(0 -6px 0 #fff)}[data-fest=x] .field path:nth-of-type(1){fill:#a9c6d3}[data-fest=x] .field path:nth-of-type(2){fill:#dfeaf0}[data-fest=x] .field path:nth-of-type(3){fill:#fff}[data-fest=x] .field circle{fill:#fff}
[data-fest] .snow{display:block;position:absolute;inset:0;overflow:hidden;pointer-events:none;-webkit-mask:linear-gradient(90deg,#0004 34%,#000 50%);mask:linear-gradient(90deg,#0004 34%,#000 50%)}.snow i{position:absolute;inset:-360px 0 0;background:${dots(16,11,'#fff',1.6,3.4)}}.snow i:nth-child(2){background:${dots(22,77,'#fff',.8,1.8)}}[data-fest=n] .snow i{background:${dots(16,23,'#ffd54a',.8,2)}}[data-fest=n] .snow i:nth-child(2){background:${dots(16,91,'#fff',.6,1.5)}}
[data-fest=n] .fire{display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.fw{fill:none;opacity:.8}
@media(max-width:820px){[data-fest] .snow{-webkit-mask:linear-gradient(#0004 48%,#000 62%);mask:linear-gradient(#0004 48%,#000 62%)}.fire{opacity:.3}}
@media(prefers-reduced-motion:no-preference){.lights i,.rl g{animation:blink 1.8s linear infinite}.lights i:nth-child(2),.rl .b1{animation-delay:-.6s}.lights i:nth-child(3),.rl .b2{animation-delay:-1.2s}
[data-fest=x] .snow i{animation:fall 13s linear infinite}[data-fest=x] .snow i:nth-child(2){animation-duration:24s}[data-fest=n] .snow i{animation:glow 2.6s ease-in-out infinite}[data-fest=n] .snow i:nth-child(2){animation-delay:-1.3s}.fw{animation:burst 3.4s ease-out infinite}[data-fest] .star{animation:star 2.4s ease-in-out infinite}}
@keyframes blink{0%,58%{opacity:1}66%,92%{opacity:.08}100%{opacity:1}}@keyframes fall{to{transform:translateY(360px)}}@keyframes glow{50%{opacity:.25}}@keyframes star{50%{filter:drop-shadow(0 0 22px #ffd54a)}}@keyframes burst{0%{transform:scale(.1);opacity:0}25%{opacity:1}70%,100%{transform:scale(1.5);opacity:0}}
`;
const {db,kv,products,saveProduct,settings}=require('./db'),SEO=require('./seo');
if(DATA){const D=require('./site-data');D.importData(D.parse(fs.readFileSync(path.join(DATA,'site.json'),'utf8')))}
const UP=path.join(DATA||SRC,'uploads');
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
  h=h.replace(/<a href="(?:refund|shipping)\.html">[^<]*<\/a>/g,''); // delivery and refund policies belong to the shop
  h=h.replace(/<p class="price"[\s\S]*?<\/p><fieldset class="sizes">[\s\S]*?<\/legend>([\s\S]*?)<\/fieldset>\s*<div class="buy" data-id="([^"]*)" data-n="([^"]*)">[\s\S]*?<\/div>/g,(_,z,id,n)=>`<p class="packs"><b>Pack sizes:</b> ${[...z.matchAll(/<span>([^<]*)<\/span>/g)].map(m=>m[1]).join(', ')}</p><div class="ask"><a class="btn line" href="${id}.html">Details</a><a class="btn" href="${wa(`Hello Kisan Kafe, please tell me more about ${n.replace(/&amp;/g,'&')}.`)}" target="_blank" rel="noopener">Ask on WhatsApp</a></div>`);
  h=h.replace(/(<h1>[\s\S]*?<div class="ask">)<a class="btn line" href="[^"]*">Details<\/a>/,(m,a)=>/class="split top0 card"/.test(h)?a:m);
  h=h.replace(/>Shop now</g,'>See our products<').replace(/>Go to the shop</g,'>See our products<').replace(/(<nav[\s\S]*?products\.html"[^>]*>)Shop</,'$1Products<').replace('<h2>Shop</h2>','<h2>Products</h2>').replace(/>Buy honey online</g,'>Honey guide<').replace(/(<p class="crumb"><a href="products\.html">)Shop</,'$1Products<').replace(/"name":"Shop"/g,'"name":"Products"').replace('<option>Help with an order</option>','').replace(/Bulk honey order/g,'Bulk honey').replace(/Bulk%20honey%20order/g,'Bulk%20honey').replace(/>Bulk orders</g,'>Bulk supply<').replace('<h2>Payment</h2>','').replace('<h2>Orders</h2>','<h2>Orders and payments</h2>').replace('<h2>Prices and payment</h2>','<h2>Availability</h2>').replace('<h2>Your cart</h2>','<h2>Cookies and hosting</h2>').replace(/or the product may no longer be on sale/,'or the product may no longer be listed');
  // The website's name: titles, search results, WhatsApp greeting and footer
  h=h.replace(/<title>[^<]*<\/title>|<meta property="og:title"[^>]*>/g,t=>t.replace(/Kisan Kafe(?! Zenvera)(?=\s*\||<|"|$)/g,NAME)).replace('og:site_name" content="Kisan Kafe"',`og:site_name" content="${NAME}"`).replace('"@type":"WebSite","name":"Kisan Kafe"',`"@type":"WebSite","name":"${NAME}"`).replace(/Hello%20Kisan%20Kafe(?!%20Z)/g,'Hello%20Kisan%20Kafe%20Zenvera').replace('More from Kisan Kafe<','More from '+NAME+'<');
  h=swap(h,'<p class="legal"><span>Copyright © 2026 Zenvera Green.','<p class="legal"><span><b>'+NAME+'</b></span><span>Copyright © 2026 Zenvera Green.',1);
  h=swap(h,'</head>',festJs+'</head>',1);h=swap(h,/<header class="top">/,Object.entries(FEST).map(([k,f])=>`<p class="announce fest fest-${k}">${f[2]}</p>`).join('')+'<header class="top">',1);
  h=h.replace('<section class="hero">','<section class="hero">'+SKY).replace('<section class="band title">','<section class="band title">'+LIGHTS).replace('<div class="hutbig">','<div class="hutbig">'+roofLights+'<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffe27a" stroke="#c98a00" stroke-width="1.4" stroke-linejoin="round" d="m12 1.800 3 6.700 7.300.8-5.400 4.900 1.500 7.200L12 17.700l-6.400 3.700 1.500-7.200L1.700 9.300 9 8.500z"/></svg>');
  return h.replace('<button class="btn">Send message</button>',`<button class="btn" data-wa="${esc(s.wa)}">Send on WhatsApp</button>`)}
if(fs.existsSync(OUT))fs.rmSync(OUT,{recursive:true});fs.mkdirSync(OUT);
const pages=[],put=(n,h)=>fs.writeFileSync(path.join(OUT,n+'.html'),info(h));
for(const n of W.STATIC){if(['checkout','track','refund','shipping'].includes(n))continue;put(n,W.render(n));pages.push(n)}
for(const p of products()){put(p.id,W.render('product',p));pages.push(p.id)}
put('404',W.render('notfound').replace('<head>',`<head><base href="${new URL(URL_).pathname.replace(/\/?$/,'/')}">`));
for(const d of ['images','files'])fs.cpSync(path.join(PUB,d),path.join(OUT,d),{recursive:true});
if(fs.existsSync(UP)&&fs.readdirSync(UP).length){const all=fs.readdirSync(OUT).filter(f=>f.endsWith('.html')).map(f=>fs.readFileSync(path.join(OUT,f),'utf8')).join('');fs.mkdirSync(path.join(OUT,'uploads'));for(const f of fs.readdirSync(UP))if(all.includes('uploads/'+f))fs.copyFileSync(path.join(UP,f),path.join(OUT,'uploads',f))}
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
// The live admin panel: the same pages as on this computer, with GitHub in place of the server
const REPO=process.env.GITHUB_REPOSITORY||'zenveragreen/kisan-kafe-zenvera',API=process.env.PANEL_API||'https://api.github.com',RAW=process.env.PANEL_RAW||'https://raw.githubusercontent.com';
for(const f of ['slider.js','gallery.js','admin.css','admin.js','admin-live.js','rules.js'])fs.copyFileSync(path.join(PUB,f),path.join(OUT,f));
const skip=/^policy\.|^seo\.(checkout|track|shipping|refund)\./;
fs.writeFileSync(path.join(OUT,'admin-data.json'),JSON.stringify({cats:W.CAT,gallery:require('./gallery'),reserved:[...W.RESERVED,'admin'],settings:Object.fromEntries(require('./public/rules').SHARED.map(k=>[k,s[k]])),registry:W.registry().filter(r=>!skip.test(r.k)).map(r=>({k:r.k,type:r.type,l:r.l,d:text[r.k]??r.d}))}));
fs.writeFileSync(path.join(OUT,'version.json'),JSON.stringify({at:+process.env.BUILT_AT||0}));
fs.writeFileSync(path.join(OUT,'admin.html'),swap(fs.readFileSync(path.join(PUB,'admin.html'),'utf8').replace(/(href|src)="\//g,'$1="'),'<script src="admin.js"></script>',`<script src="rules.js"></script><script src="admin-live.js"></script><script src="admin.js"></script>`,1).replace('<meta name="robots"',`<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'self';connect-src 'self' ${API};img-src 'self' blob: ${RAW};style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;font-src https://fonts.gstatic.com;base-uri 'none';form-action 'none'"><meta name="referrer" content="no-referrer"><meta name="kk-live" content='${JSON.stringify({repo:REPO,api:API,raw:RAW})}'><meta name="robots"`));
fs.writeFileSync(path.join(OUT,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${W.SITE}sitemap.xml\n`);
fs.writeFileSync(path.join(OUT,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(n=>`<url><loc>${W.SITE}${n==='index'?'':n+'.html'}</loc></url>`).join('')}</urlset>`);
db.close();fs.rmSync(TMP,{recursive:true,force:true});
// Checks: every local link and photo exists, and nothing from the shop is left
const bad=[];for(const f of fs.readdirSync(OUT).filter(f=>f.endsWith('.html'))){const h=fs.readFileSync(path.join(OUT,f),'utf8');
  for(const m of h.matchAll(/(?:href|src)="([^"#?:]+)(?:[?#][^"]*)?"/g))if(!m[1].startsWith('/')&&!fs.existsSync(path.join(OUT,m[1])))bad.push(f+': missing '+m[1]);
  const t=h.replace(/<style[\s\S]*?<\/style>/g,'');for(const w of process.env.PUBLISHING?['id="cart"','checkout.html','data-now','class="buy"','undefined']:['cart','checkout','Buy ','Shop','₹','Price coming','Razorpay','place an order','Track your','undefined','Order from','Order now'])if(t.includes(w))bad.push(f+': "'+w+'" '+t.slice(Math.max(0,t.indexOf(w)-50),t.indexOf(w)+40).replace(/\s+/g,' '))}
if(bad.length){const m=/^(.+)\.html: missing (.+)$/.exec(bad[0]);console.error((process.env.PUBLISHING&&m?`PROBLEM A photo or link is missing on the page "${m[1]}" (${m[2]}). Fix it, save, and publish again.\n`:'')+bad.join('\n'));process.exitCode=1}else console.log(`${pages.length} pages ready in github-site for ${W.SITE}`);
