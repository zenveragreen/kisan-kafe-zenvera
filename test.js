// End-to-end check against a temporary store and a fake Razorpay. Never touches the real data folder.
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),{spawn}=require('child_process'),assert=require('assert');
const D=fs.mkdtempSync(path.join(os.tmpdir(),'kk-')),P=4291,R=4292,CF=process.env.CF_PORT,U=`http://${CF?"127.0.0.1":"localhost"}:${CF||P}`,SEC='test_secret';let paidList=[],rn=0,down=false;
const GH=CF?null:require('./test-github')(path.join(D,'gh'),R);
const rz=http.createServer((q,s)=>{let b='';q.on('data',c=>b+=c).on('end',()=>{if(GH?.handle(q,s,b))return;if(down){s.writeHead(500);return s.end('{}')}s.setHeader('Content-Type','application/json');s.end(JSON.stringify(q.method==='POST'?{id:'order_'+ ++rn,amount:JSON.parse(b).amount}:{items:paidList}))})}).listen(R);
let ck='';const call=async(m,u,b,h={})=>{const r=await fetch(U+u,{method:m,headers:{...(b!==undefined?{'Content-Type':'application/json','x-kk':'1'}:{}),cookie:ck,...h},body:b===undefined?undefined:Buffer.isBuffer(b)?b:JSON.stringify(b)});const t=await r.text();let j;try{j=JSON.parse(t)}catch{}return {s:r.status,j,t,h:r.headers}};
const post=(u,b,h)=>call('POST',u,b,h),adm=async(u,b)=>{const r=b===undefined?await call('GET','/api/admin'+u):await post('/api/admin'+u,b);assert.equal(r.s,200,u+' '+r.t);return r.j};
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++};
(async()=>{const p=CF?{kill(){}}:spawn(process.execPath,['server.js'],{cwd:__dirname,env:{...process.env,DATA_DIR:D,PORT:P,SITE_URL:'https://zenveragreen.in',RZP_BASE:`http://localhost:${R}`,PUBLISH_REMOTE:GH.GD,PUBLISH_URL:`http://localhost:${R}/site`,PUBLISH_EVERY:200},stdio:['ignore','pipe','inherit']});
 try{if(!CF)await new Promise(r=>p.stdout.once('data',r));
 // access
 ok((await call('GET','/api/admin/state')).s===401,'state needs login');ok((await post('/api/admin/settings',{cod:false})).s===401,'write needs login');ok((await call('GET','/api/admin/orders.csv')).s===401,'csv needs login');
 ok((await post('/api/admin/setup',{password:'short'})).s===400,'short password');ok((await post('/api/admin/setup',{password:'longenough1'},{'x-forwarded-for':'1.2.3.4'})).s===400,'remote setup blocked');
 let r=await post('/api/admin/setup',{password:'longenough1',code:'test-setup-code'});ck=r.h.get('set-cookie').split(';')[0];ok(r.s===200&&/HttpOnly; SameSite=Strict/.test(r.h.get('set-cookie')),'setup');ok((await post('/api/admin/setup',{password:'another-pass'})).s===400,'setup once');
 ok((await call('POST','/api/admin/settings',Buffer.from('{}'),{'x-kk':'0'})).s===400,'csrf header');
 // unpriced products cannot be sold
 const who={name:'Test',phone:'98765 43210',address:'1 Road',city:'Karnal',state:'Haryana',pin:'132001'},it=(q=1,s='500 g',id='mustard-honey')=>[{id,s,q}];
 r=await post('/api/quote',{items:it()});ok(r.j.lines.length===0&&r.j.notes.length===1,'no price, no sale');
 await adm('/prices',{rows:[{id:'mustard-honey',s:'500 g',mrp:350,price:300,stock:5},{id:'mustard-honey',s:'1 kg',mrp:'',price:550,stock:''}]});
 ok((await post('/api/admin/prices',{rows:[{id:'mustard-honey',s:'500 g',mrp:100,price:300}]})).s===400,'price above MRP');
 await adm('/settings',{shipFee:60,freeAbove:1000,codFee:20});
 r=(await post('/api/quote',{items:it(2),method:'cod'})).j;ok(r.sub===600&&r.ship===60&&r.codFee===20&&r.total===680,'totals');
 r=(await post('/api/quote',{items:it(2,'1 kg'),method:'cod'})).j;ok(r.ship===0&&r.total===1120,'free delivery');
 for(const q of[-1,0,'x',null])ok((await post('/api/quote',{items:it(q)})).j.lines.length===0,'bad quantity');ok((await post('/api/quote',{items:it(50)})).j.lines[0].q===5,'stock cap');
 // coupons
 await adm('/coupon',{isNew:true,code:'save10',type:'percent',value:10,max:50,min:500,limit:1,once:true,active:true});
 r=(await post('/api/quote',{items:it(2),coupon:'save10',method:'cod'})).j;ok(r.discount===50&&r.total===630,'capped percent');ok(/500/.test((await post('/api/quote',{items:it(1),coupon:'SAVE10'})).j.couponError),'coupon minimum');
 ok((await post('/api/quote',{items:it(),coupon:'NOPE'})).j.couponError,'bad coupon');
 // COD order
 ok((await post('/api/order',{...who,items:it(2),coupon:'SAVE10',method:'cod',total:1})).s===400,'tampered total');ok((await post('/api/order',{...who,phone:'123',items:it(),method:'cod',total:380})).s===400,'bad phone');
 const o=(await post('/api/order',{...who,items:it(2),coupon:'SAVE10',method:'cod',total:630})).j;ok(o.no===1001,'first order is KK1001');
 let st=async()=>(await adm('/state'));const stock=async()=>(await st()).products.find(p=>p.id==='mustard-honey').v[0].stock;ok(await stock()===3,'stock down');ok((await post('/api/quote',{items:it(2),coupon:'SAVE10'})).j.couponError,'coupon used up');
 ok((await call('GET',`/order.html?no=${o.no}&t=${o.token}`)).t.includes('KK1001'),'order page');ok((await call('GET',`/order.html?no=${o.no}&t=${'0'.repeat(24)}`)).s===404,'order page is private');
 ok((await post('/api/track',{no:'KK1001',phone:'9876543210'})).j.token===o.token,'track');ok((await post('/api/track',{no:'KK1001',phone:'9876543211'})).s===400,'track wrong mobile');
 await adm('/order',{no:o.no,status:'cancelled'});ok(await stock()===5&&(await st()).coupons[0].used===0,'cancel gives back');await adm('/order',{no:o.no,status:'shipped',courier:'X',tracking:'T1',paid:true});ok(await stock()===3,'restored order');ok((await call('GET',`/order.html?no=${o.no}&t=${o.token}`)).t.includes('T1'),'tracking shown');
 // last item, two buyers at once
 await adm('/prices',{rows:[{id:'bee-pollen',s:'100 g',mrp:'',price:200,stock:1}]});const race=await Promise.all([1,2,3].map(()=>post('/api/order',{...who,items:it(1,'100 g','bee-pollen'),method:'cod',total:280})));ok(race.filter(x=>x.s===200).length===1,'no overselling');
 // online payment
 ok((await post('/api/order',{...who,items:it(),method:'online',total:360})).s===400,'online off');ok((await post('/api/admin/settings',{online:true})).s===400,'online needs keys');await adm('/settings',{online:true,rzpKey:'rzp_test_x',rzpSecret:SEC});
 ok(!(await call('GET','/api/admin/state')).t.includes(SEC),'secret never returned');
 let y=(await post('/api/order',{...who,items:it(),method:'online',total:360})).j;ok(y.rzp.amount===36000,'amount in paise');const get=async no=>(await adm('/orders?q='+no)).orders[0];ok((await get(y.no)).status==='unpaid','waits for payment');
 const sig=id=>crypto.createHmac('sha256',SEC).update(id+'|pay_1').digest('hex');ok((await post('/api/pay',{razorpay_order_id:y.rzp.order_id,razorpay_payment_id:'pay_1',razorpay_signature:'00'.repeat(32)})).s===400&&!(await get(y.no)).paid,'forged payment');
 ok((await post('/api/pay',{razorpay_order_id:y.rzp.order_id,razorpay_payment_id:'pay_1',razorpay_signature:sig(y.rzp.order_id)})).s===200,'real payment');let g=await get(y.no);ok(g.paid===1&&g.status==='new','marked paid');
 y=(await post('/api/order',{...who,items:it(),method:'online',total:360})).j;ok((await adm('/recheck',{no:y.no})).paid===false,'not paid yet');paidList=[{id:'pay_2',status:'captured',amount:36000}];ok((await adm('/recheck',{no:y.no})).paid===true,'recovered payment');
 down=true;const b4=await stock();ok((await post('/api/order',{...who,items:it(),method:'online',total:360})).s===400&&await stock()===b4,'gateway down releases stock');
 // sale
 await adm('/settings',{saleOn:true,salePercent:10,saleCat:'honey'});r=(await post('/api/quote',{items:it()})).j;ok(r.lines[0].price===270&&r.lines[0].was===350,'store sale');await adm('/settings',{saleUntil:'2020-01-01'});ok((await post('/api/quote',{items:it()})).j.lines[0].price===300,'sale ended');
 // every admin change reaches the website
 {const ver=async()=>(await call('GET','/api/version')).j.v,page=async u=>(await call('GET',u)).t;let v=await ver();const step=async(name,u,b,where,want)=>{ok(!(await page(where)).includes(want),name+' not there before');await adm(u,b);ok((await page(where)).includes(want),name+' shows on the website');const w=await ver();ok(w>v,name+' refreshes open tabs');v=w};
 await step('price','/prices',{rows:[{id:'amla-murabba',s:'400 g',mrp:777,price:666}]},'/amla-murabba.html','₹666');await step('announcement','/settings',{announce:'Hello Diwali'},'/','Hello Diwali');await step('phone','/settings',{phone1:'+91 90000 11111'},'/contact.html','+91 90000 11111');await step('address','/settings',{branch:'Sector 12, Karnal'},'/about.html','Sector 12, Karnal');await step('text','/content',{set:{'about.title':'Our new heading'}},'/about.html','Our new heading');await step('photo','/content',{set:{'home.honey.photo':'images/candle.webp'}},'/','candle.webp" alt="Honey jars');
 const s0=await adm('/state'),pp=s0.products.find(p=>p.id==='bee-pollen');await step('product name','/product',{...pp,n:'Forest Bee Pollen',active:true},'/products.html','Forest Bee Pollen');await adm('/product',{...pp,active:false});ok(!(await page('/products.html')).includes('Bee Pollen</a></h3>')&&(await call('GET','/bee-pollen.html')).s===404,'hidden product leaves the website');
 await adm('/order',{no:1001,memo:'x'});ok(await ver()===v+1,'order edits do not refresh the website')}
 // search engines
 {const map=(await call('GET','/sitemap.xml')).t,urls=[...map.matchAll(/<loc>([^<]+)/g)].map(m=>m[1]),seen=new Set;ok(['honey','amla-products','bee-products','mustard-honey'].every(x=>urls.includes('https://zenveragreen.in/'+x+'.html')),'sitemap');
 for(const u of urls){const h=(await call('GET',u.replace('https://zenveragreen.in',''))).t,ti=/<title>([^<]*)/.exec(h)[1].replace(/&amp;/g,'&'),de=/name="description" content="([^"]*)/.exec(h)[1].replace(/&amp;/g,'&'),legal=/privacy|terms|refund|track/.test(u);
  assert.ok(ti&&!seen.has(ti)&&ti.length<=62,'title '+ti.length+' '+ti);seen.add(ti);assert.ok(legal||(de.length>=90&&de.length<=165),'description '+de.length+' '+u);assert.equal(h.split('<h1').length,2,'one h1 '+u);assert.ok(h.includes('rel="canonical" href="'+u+'"'),'canonical '+u);assert.ok(![...h.matchAll(/<img [^>]*>/g)].some(m=>!/alt="[^"]+"/.test(m[0])&&!/alt=""/.test(m[0])),'alt '+u);for(const m of h.matchAll(/ld\+json">([^<]*)</g))JSON.parse(m[1]);n++}
 r=(await call('GET','/mustard-honey.html')).t;ok(r.includes('sarson ka shahad')&&/"@type":"Offer"[^}]*"price":300/.test(r),'product keywords and price for Google');
 await adm('/content',{set:{'seo.honey.title':'My honey title','seo.mustard-honey.also':'peeli sarson honey'}});ok((await call('GET','/honey.html')).t.includes('<title>My honey title</title>')&&(await call('GET','/mustard-honey.html')).t.includes('peeli sarson honey'),'SEO is editable');
 await adm('/settings',{gsc:'<meta name="google-site-verification" content="abc_DEF-1234567" />'});ok((await call('GET','/')).t.includes('name="google-site-verification" content="abc_DEF-1234567"'),'Search Console code');ok((await post('/api/admin/settings',{gsc:'"><script>'})).s===400,'bad Search Console code');
 const www=await new Promise(f=>http.get({host:CF?"127.0.0.1":"localhost",port:CF||P,path:'/honey.html?a=1',headers:{host:'www.zenveragreen.in'}},x=>{x.resume();f(x)}));ok(www.statusCode===301&&www.headers.location==='https://zenveragreen.in/honey.html?a=1','www leads to one address')}
 // no Hindi left in the panel or its messages
 for(const f of['server.js','views.js','seo.js','public/admin.js','public/admin.html','public/shop.js'])ok(!/[\u0900-\u097F]/.test(fs.readFileSync(path.join(__dirname,f),'utf8')),'English only: '+f);
 // editing the site
 await adm('/content',{set:{'home.hero.title':'<script>alert(1)</script>','policy.refund':'Seven days'}});r=(await call('GET','/')).t;ok(r.includes('&lt;script&gt;alert(1)')&&!r.includes('<script>alert(1)'),'text is escaped');ok((await call('GET','/refund.html')).t.includes('Seven days')&&(await call('GET','/shipping.html')).s===404,'policy pages');
 const np=await adm('/product',{n:'Test & Jam',c:'honey',img:'images/mustard.webp',active:true,v:[{s:'1 jar',price:99}]});ok(np.id==='test-jam'&&(await call('GET','/test-jam.html')).t.includes('Test &amp; Jam'),'new product');await adm('/product-delete',{id:np.id});ok((await call('GET','/test-jam.html')).s===404,'deleted');
 ok((await post('/api/admin/product',{n:'X',c:'honey',img:'../server.js',v:[{s:'1'}]})).s===400,'image path');
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');r=await call('POST','/api/admin/upload',png);ok((await call('GET','/'+r.j.path)).s===200,'upload');ok((await call('POST','/api/admin/upload',Buffer.from('<svg onload=1>'))).s===400,'only photos');
 for(const u of['/data/store.db','/..%2fserver.js','/server.js','/images/..%2f..%2fserver.js','/uploads/..%5cstore.db'])ok((await call('GET',u)).s===404,'private file '+u);
 ok((await post('/api/message',{name:'A',phone:'9876543210',city:'K',text:'hi'})).s===200&&(await adm('/messages')).length===1,'message');
 await post('/api/order',{...who,name:'=1+1',items:it(1,'1 kg'),method:'cod',total:630});ok((await call('GET','/api/admin/orders.csv')).t.includes(`"'=1+1"`),'csv is safe');
 if(!CF){ // publishing from this computer
  const pub=async()=>{let s=await adm('/publish',{});ok(s.state==='busy','publishing starts');while(s.state==='busy'){await new Promise(r=>setTimeout(r,200));s=await adm('/publish')}return s},page=async f=>{const r=await fetch(`http://localhost:${R}/site/${f}`);return r.ok?r.text():''},prod=async id=>(await adm('/state')).products.find(p=>p.id===id);
  ok((await call('GET','/api/admin/publish',undefined,{cookie:''})).s===401,'publish needs login');ok((await call('GET','/api/admin/publish',undefined,{'x-forwarded-for':'1.2.3.4'})).s===400,'publish only on this computer');
  const mh=await prod('mustard-honey');await adm('/product',{...mh,active:true,d:'Shop text with ₹ and Buy now: publish-check-1'});await adm('/content',{set:{'policy.refund':'Our rules'}});
  let s=await pub();ok(s.state==='done'&&s.text==='Your changes are live.'&&!s.changed,'published: '+s.text);let h=await page('mustard-honey.html');ok(h.includes('publish-check-1'),'new text is on the site');
  ok(!/data-now|Razorpay|98765/.test(h+await page('index.html')),'no prices or orders on the site');const js=GH.file('content/site.json');ok(!/"(price|mrp|stock|pass|rzp\w*|orders)"|longenough|98765/.test(js),'only public details go to GitHub');
  s=await pub();ok(/already/.test(s.text),'nothing new to publish');ok(GH.str('rev-list','--count','main')==='2','one commit for each change');
  await adm('/product',{...mh,active:false});ok((await adm('/state')).publish.changed,'unpublished change is shown');s=await pub();ok(s.state==='done'&&!(await page('mustard-honey.html')),'hidden product leaves the site');
  fs.renameSync(GH.GD,GH.GD+'x');await adm('/product',{...mh,active:true});s=await pub();ok(s.state==='failed'&&s.changed,'failure is reported and stays unpublished');fs.renameSync(GH.GD+'x',GH.GD);await pub();
  // the live panel, run here with a pretend browser
  const U2=`http://localhost:${R}/site/`,adminPage=await page('admin.html'),meta=/name="kk-live" content='([^']+)'/.exec(adminPage)[1],store={},live={URL,URLSearchParams,TextEncoder,TextDecoder,crypto:globalThis.crypto,structuredClone,btoa,atob,setTimeout:(f,ms)=>ms<3000?setTimeout(f,ms):0,clearTimeout(){},localStorage:{getItem:k=>store[k]??null,setItem(k,v){store[k]=v},removeItem(k){delete store[k]}},document:{querySelector:()=>({content:meta}),getElementById:()=>null},fetch:(u,o)=>fetch(new URL(u,U2),o)};
  const vm=require('vm');vm.createContext(live);for(const f of ['rules.js','admin-live.js'])vm.runInContext(await page(f),live);const L=live.KKLIVE,no=async(p,re,m)=>{let e;try{await p}catch(x){e=x}ok(e&&re.test(e.message),m+': '+e?.message)};
  ok(/Content-Security-Policy/.test(adminPage)&&/noindex/.test(adminPage)&&!/(src|href)="\//.test(adminPage),'live panel page');await L.start();
  await no(L.login('hello'),/does not look like/,'not a key');await no(L.login('github_pat_'+'z'.repeat(30)),/wrong or has expired/,'wrong key');await no(L.login('github_pat_'+'r'.repeat(30)),/not allowed/,'read-only key');ok(!L.in(),'not logged in yet');await L.login(GH.TOKEN);ok(L.in(),'live login');
  let st=await L.api('/state');ok(st.products.length>=10&&st.settings.phone1&&!('price' in st.products[0].v[0]),'live panel lists products without prices');
  // both panels change different things, then sync
  const bp=st.products.find(p=>p.id==='bee-pollen');GH.failNext(1);await L.api('/product',{...bp,n:'Bee Pollen Live',v:[...bp.v,{s:'9 kg'}],active:true});ok(GH.json().products.find(p=>p.id==='bee-pollen').n==='Bee Pollen Live','live save, also when someone saves in between');
  const up=await L.api('/upload',new Blob([Buffer.from('RIFF0000WEBPxx')],{type:'image/webp'}));await L.api('/product',{n:'Live Only Honey',c:'honey',img:up.path,v:[{s:'1 kg'}],active:true,d:'<script>alert(1)</script>'});await L.api('/settings',{phone2:'+91 90000 22222'});await L.api('/content',{set:{'home.shop.title':'Live title','no.such.key':'x'}});
  await no(L.api('/product',{...bp,n:''}),/product name/,'live checks the name');await no(L.api('/product',{...bp,img:'https://x.example/a.png'}),/not valid/,'live checks the photo');await no(L.api('/settings',{ig:'javascript:alert(1)'}),/https/,'live checks the link');await no(L.api('/orders'),/not available/,'no orders live');
  ok(!('no.such.key' in GH.json().content)&&(await L.api('/content')).find(r=>r.k==='home.shop.title').v==='Live title','live text');
  h=await page('live-only-honey.html');ok(h.includes('Live Only Honey')&&!h.includes('<script>alert(1)')&&(await page('index.html')).includes('Live title')&&(await page('contact.html')).includes('90000 22222'),'live changes are on the site');ok((await page('admin-data.json')).includes('home.shop.title')&&!(await page('admin-data.json')).includes('policy.refund'),'live text list');
  const before=(await prod('mustard-honey')).v.map(v=>v.price).join();await adm('/product',{...await prod('beeswax-candle'),n:'Candle Local',active:true});s=await pub();ok(s.state==='done','both sides published');
  const all=GH.json(),nm=id=>all.products.find(p=>p.id===id)?.n;ok(nm('bee-pollen')==='Bee Pollen Live'&&nm('beeswax-candle')==='Candle Local'&&nm('live-only-honey')&&all.settings.phone2==='+91 90000 22222','changes from both panels are kept');
  ok((await prod('bee-pollen')).n==='Bee Pollen Live'&&(await prod('live-only-honey')).img===up.path&&fs.existsSync(path.join(D,up.path))&&(await prod('mustard-honey')).v.map(v=>v.price).join()===before&&(await adm('/content')).find(r=>r.k==='home.shop.title').v==='Live title','live changes reach this computer, prices stay');
  await L.api('/product-delete',{id:'live-only-honey'});const ids=GH.json().products.map(p=>p.id).reverse();await new Promise(r=>setTimeout(r,10100));await L.api('/product-order',{ids});await pub();ok(!await prod('live-only-honey')&&(await adm('/state')).products.map(p=>p.id).join()===ids.join(),'delete and order reach this computer');
  L.logout();ok(!L.in()&&!Object.keys(store).length,'live logout forgets the key')}
 let last;for(let i=0;i<10;i++)last=(await post('/api/admin/login',{password:'wrong'})).s;ok(last===429,'login limit');await adm('/logout',{});ok((await call('GET','/api/admin/state')).s===401,'logout');
 console.log(n+' checks passed')}finally{p.kill();rz.close();await new Promise(r=>setTimeout(r,400));fs.rmSync(D,{recursive:true,force:true})}})().catch(e=>{console.error('FAILED',e.message);process.exitCode=1});
