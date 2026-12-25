// Kisan Kafe store. Start with: node server.js
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {q,kv,tx,DEF,DIR,settings,products,saveProduct}=require('./db'),O=require('./orders'),W=require('./views');
const P=globalThis.KK?null:module.require('./publish'); // only on this computer, not on Cloudflare
const PORT=+process.env.PORT||4180,HOST=process.env.HOST||'127.0.0.1',PUB=path.join(__dirname,'public'),UP=path.join(DIR,'uploads'),{Bad}=O;
if(process.argv.includes('--reset-password')){kv.del('pass');q('DELETE FROM sessions').run();console.log('Password removed. Start the store and open /admin on this computer to set a new one.');process.exit()}
const MIME={'.css':'text/css','.js':'text/javascript','.html':'text/html; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const CSP="default-src 'self';script-src 'self' https://checkout.razorpay.com;frame-src https://api.razorpay.com https://checkout.razorpay.com;connect-src 'self' https://*.razorpay.com;img-src 'self' data: blob: https://*.razorpay.com;style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;font-src https://fonts.gstatic.com;base-uri 'none';form-action 'self';frame-ancestors 'self'";
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const hits=new Map();function limit(k,max,ms){const n=Date.now(),a=(hits.get(k)||[]).filter(t=>n-t<ms);if(a.length>=max)throw Object.assign(new Bad('Too many attempts. Please wait a while and try again.'),{code:429});a.push(n);hits.set(k,a);if(hits.size>5000)hits.clear()}
const ipOf=r=>process.env.TRUST_PROXY?String(r.headers['x-forwarded-for']||'').split(',').pop().trim()||r.socket.remoteAddress:r.socket.remoteAddress;
const isLocal=r=>/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(r.socket.remoteAddress)&&!r.headers['x-forwarded-for']&&/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(r.headers.host||'');
const body=(r,max)=>new Promise((ok,no)=>{const a=[];let n=0;r.on('data',c=>{n+=c.length;if(n>max){no(new Bad('This is too large.'));r.destroy()}else a.push(c)});r.on('end',()=>ok(Buffer.concat(a)));r.on('error',no)});
const json=async(r,max=2e5)=>{if(!/^application\/json/.test(r.headers['content-type']||''))throw new Bad('Bad request.');try{const j=JSON.parse(await body(r,max));if(j&&typeof j==='object')return j}catch(e){if(e instanceof Bad)throw e}throw new Bad('Bad request.')};
const cookie=r=>(/(?:^|;\s*)kk=([a-f0-9]{64})/.exec(r.headers.cookie||'')||[])[1];
const authed=r=>{const c=cookie(r);return !!c&&!!q('SELECT 1 FROM sessions WHERE h=? AND exp>?').get(sha(c),Date.now())};
const hash=(p,s=crypto.randomBytes(16).toString('hex'))=>s+':'+crypto.scryptSync(p,s,64).toString('hex');
const same=(p,h)=>{const [s,k]=h.split(':');return crypto.timingSafeEqual(crypto.scryptSync(p,s,64),Buffer.from(k,'hex'))};
function login(r,res){const t=crypto.randomBytes(32).toString('hex');q('DELETE FROM sessions WHERE exp<?').run(Date.now());q('INSERT INTO sessions VALUES(?,?)').run(sha(t),Date.now()+7*864e5);
  res.setHeader('Set-Cookie',`kk=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800${r.headers['x-forwarded-proto']==='https'?'; Secure':''}`)}
const str=(v,max,name)=>{v=String(v??'').trim();if(v.length>max)throw new Bad(`${name} is too long.`);return v};
const num=(v,name,max=1e6)=>{if(v===''||v==null)return null;const n=Number(v);if(!Number.isInteger(n)||n<0||n>max)throw new Bad(`${name}: enter a whole number, for example 299.`);return n};
const imgPath=v=>{v=String(v||'');if(v&&!/^(images|uploads)\/[\w.-]+$/.test(v))throw new Bad('This photo is not valid.');return v};
const lines=v=>(Array.isArray(v)?v:String(v||'').split('\n')).map(x=>String(x).trim()).filter(Boolean).slice(0,20).map(x=>x.slice(0,400));
function cleanProduct(b,old){
  const n=str(b.n,80,'Name');if(!n)throw new Bad('Enter the product name.');if(!W.CAT[b.c])throw new Bad('Choose a category.');
  const v=(Array.isArray(b.v)?b.v:[]).slice(0,12).map(x=>({s:str(x.s,30,'Size'),mrp:num(x.mrp,'MRP'),price:num(x.price,'Price'),stock:num(x.stock,'Stock')})).filter(x=>x.s);
  if(!v.length)throw new Bad('Add at least one size.');if(new Set(v.map(x=>x.s)).size!==v.length)throw new Bad('The same size appears twice.');
  for(const x of v)if(x.mrp&&x.price&&x.price>x.mrp)throw new Bad(`${n}, ${x.s}: the selling price is higher than the MRP.`);
  const img=imgPath(b.img);if(!img)throw new Bad('Add a product photo.');
  return {id:old?.id,active:b.active?1:0,n,c:b.c,img,style:['jar','photo','round'].includes(b.style)?b.style:'photo',wide:imgPath(b.wide),v,t:str(b.t,120,'One-line summary'),d:str(b.d,3000,'Description'),use:lines(b.use),care:lines(b.care)}}
const csv=v=>{v=String(v??'');if(/^[=+\-@\t]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};

const PUBLIC={
 'GET /api/version':async()=>({v:kv.get('ver',0)}),
 'POST /api/quote':async r=>O.quote(await json(r)),
 'POST /api/order':async r=>{limit('o'+ipOf(r),20,36e5);return O.place(await json(r))},
 'POST /api/pay':async r=>O.verify(await json(r)),
 'POST /api/track':async r=>{limit('t'+ipOf(r),30,9e5);const b=await json(r),no=parseInt(String(b.no).replace(/\D/g,''),10)||0,o=O.byNo(no);if(!o||o.phone!==O.cleanPhone(b.phone))throw new Bad('No order matches this number and mobile. Please check both.');return {no:o.no,token:o.token}},
 'POST /api/message':async r=>{limit('m'+ipOf(r),10,36e5);const b=await json(r),d={};for(const [k,m,req] of [['name',80,1],['org',120],['email',120],['phone',16,1],['city',120,1],['type',60],['text',3000,1]]){d[k]=String(b[k]??'').trim().slice(0,m);if(req&&!d[k])throw new Bad('Please fill in every required field.')}
   if(!O.cleanPhone(d.phone))throw new Bad('Enter a valid 10-digit mobile number.');q('INSERT INTO messages(created,data) VALUES(?,?)').run(Date.now(),JSON.stringify(d));return {ok:1}},
 'GET /api/admin/me':async r=>({in:authed(r),setup:!kv.get('pass'),local:isLocal(r)}),
 'POST /api/admin/setup':async(r,res)=>{limit('s'+ipOf(r),10,9e5);const b=await json(r);if(kv.get('pass'))throw new Bad('A password has already been created.');
   const need=process.env.SETUP_CODE;if(!isLocal(r)&&(!need||sha(String(b.code||''))!==sha(need)))throw new Bad('The setup code is not correct.');
   if(String(b.password||'').length<8)throw new Bad('Use a password of at least 8 characters.');kv.set('pass',hash(String(b.password)));login(r,res);return {ok:1}},
 'POST /api/admin/login':async(r,res)=>{limit('l'+ipOf(r),8,9e5);const b=await json(r),h=kv.get('pass');if(!h||!same(String(b.password||''),h))throw new Bad('Wrong password.');hits.delete('l'+ipOf(r));login(r,res);return {ok:1}}};

const dayStart=()=>{const d=new Date(Date.now()+198e5);d.setUTCHours(0,0,0,0);return d-198e5};
const ADMIN={
 'GET /publish':(b,u,r)=>{if(!P||!isLocal(r))throw new Bad('Publishing works only on the computer that runs the store.');return P.status()},
 'POST /publish':(b,u,r)=>{if(!P||!isLocal(r))throw new Bad('Publishing works only on the computer that runs the store.');return P.start()},
 'GET /state':(b,u,r)=>{const s=settings(),d=dayStart(),one=(sql,...a)=>q(sql).get(...a);const live="status NOT IN('cancelled','unpaid')";
   return {publish:P&&isLocal(r)?P.status():null,products:products(true),coupons:q('SELECT * FROM coupons ORDER BY code').all().map(c=>({...JSON.parse(c.data),code:c.code,used:c.used})),settings:{...s,rzpSecret:'',hasSecret:!!s.rzpSecret},cats:W.CAT,onlineReady:O.onlineReady(s),
    policy:{shipping:!!(kv.get('content',{})['policy.shipping']||'').trim(),refund:!!(kv.get('content',{})['policy.refund']||'').trim()},
    stats:{today:one(`SELECT COUNT(*) n,COALESCE(SUM(total),0) t FROM orders WHERE ${live} AND created>=?`,d),month:one(`SELECT COUNT(*) n,COALESCE(SUM(total),0) t FROM orders WHERE ${live} AND created>=?`,d-29*864e5),fresh:one("SELECT COUNT(*) n FROM orders WHERE status='new'").n,ship:one("SELECT COUNT(*) n FROM orders WHERE status IN('confirmed','packed')").n,msgs:one('SELECT COUNT(*) n FROM messages WHERE done=0').n}}},
 'GET /pulse':()=>({fresh:q("SELECT COUNT(*) n FROM orders WHERE status='new'").get().n,msgs:q('SELECT COUNT(*) n FROM messages WHERE done=0').get().n,last:q("SELECT COALESCE(MAX(no),0) n FROM orders WHERE status<>'unpaid'").get().n}),
 'GET /orders':(b,u)=>{const st=u.searchParams.get('status')||'',s=(u.searchParams.get('q')||'').trim(),off=+u.searchParams.get('off')||0,w=[],a=[];if(st){w.push('status=?');a.push(st)}if(s){const like='%'+s.replace(/^kk/i,'').replace(/[%_\\]/g,'\\$&')+'%';w.push("(CAST(no AS TEXT) LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\')");a.push(like,like,like)}
   const W2=w.length?'WHERE '+w.join(' AND '):'';return {total:q(`SELECT COUNT(*) n FROM orders ${W2}`).get(...a).n,orders:q(`SELECT * FROM orders ${W2} ORDER BY no DESC LIMIT 50 OFFSET ?`).all(...a,off).map(O.hydrate)}},
 'POST /order':b=>{const no=+b.no;if(b.status&&!['new','confirmed','packed','shipped','delivered','cancelled'].includes(b.status))throw new Bad('This status is not valid.');const x={};for(const k of['courier','tracking','memo'])if(k in b)x[k]=str(b[k],300,'This field');
   const o=O.setStatus(no,b.status,x);if('paid' in b&&!o.rzp_payment)q('UPDATE orders SET paid=? WHERE no=?').run(b.paid?1:0,no);return O.byNo(no)},
 'POST /recheck':async b=>{try{return {paid:await O.reconcile(+b.no),order:O.byNo(+b.no)}}catch(e){throw new Bad('No answer from Razorpay: '+e.message)}},
 'POST /product':b=>tx(()=>{const old=b.id&&products(true).find(p=>p.id===b.id),p=cleanProduct(b,old);if(b.id&&!old)throw new Bad('Product not found.');
   if(!old){let s=p.n.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'product',t=s,i=2;const all=products(true);while(W.RESERVED.has(t)||all.some(x=>x.id===t))t=s+'-'+i++;p.id=t}saveProduct(p);return p}),
 'POST /prices':b=>tx(()=>{const ps=products(true);for(const r of b.rows||[]){const p=ps.find(p=>p.id===r.id),v=p?.v.find(v=>v.s===r.s);if(!v)continue;v.mrp=num(r.mrp,'MRP');v.price=num(r.price,'Price');v.stock=num(r.stock,'Stock');if(v.price===0)v.price=null;if(v.mrp&&v.price&&v.price>v.mrp)throw new Bad(`${p.n}, ${v.s}: the selling price is higher than the MRP.`)}ps.forEach(p=>saveProduct(p));return {ok:1}}),
 'POST /product-order':b=>tx(()=>{(b.ids||[]).forEach((id,i)=>q('UPDATE products SET pos=? WHERE id=?').run(i,String(id)));return {ok:1}}),
 'POST /product-delete':b=>{q('DELETE FROM products WHERE id=?').run(String(b.id));return {ok:1}},
 'POST /coupon':b=>{const code=str(b.code,30,'Code').toUpperCase();if(!/^[A-Z0-9]{3,30}$/.test(code))throw new Bad('Use only letters and numbers in the code, at least 3.');const type=b.type==='flat'?'flat':'percent',value=num(b.value,'Discount');if(!value||(type==='percent'&&value>100))throw new Bad('Enter a valid discount (percentages from 1 to 100).');
   if(b.until&&!/^\d{4}-\d\d-\d\d$/.test(b.until))throw new Bad('This date is not valid.');if(b.isNew&&q('SELECT 1 FROM coupons WHERE code=?').get(code))throw new Bad('This code already exists.');
   q('INSERT INTO coupons(code,data) VALUES(?,?) ON CONFLICT(code) DO UPDATE SET data=excluded.data').run(code,JSON.stringify({type,value,min:num(b.min,'Minimum order')||0,max:num(b.max,'Maximum discount')||0,limit:num(b.limit,'Number of uses')||0,until:b.until||'',once:!!b.once,active:!!b.active}));return {ok:1}},
 'POST /coupon-delete':b=>{q('DELETE FROM coupons WHERE code=?').run(String(b.code));return {ok:1}},
 'POST /settings':b=>{const s=settings();for(const k in DEF){if(!(k in b))continue;const d=DEF[k];if(k==='rzpSecret'){if(b[k])s[k]=str(b[k],200,'Secret');continue}s[k]=typeof d==='boolean'?!!b[k]:typeof d==='number'?num(b[k],'Number')||0:str(b[k],400,'This field')}
   if(s.salePercent>90)throw new Bad('A sale cannot be more than 90%.');s.gsc=(/content=["']([^"']+)/.exec(s.gsc)||[0,s.gsc])[1].trim();if(s.gsc&&!/^[\w-]{10,100}$/.test(s.gsc))throw new Bad('The Google verification code is not valid. Paste the full HTML tag from Search Console.');s.wa=s.wa.replace(/\D/g,'');if(s.wa.length===10)s.wa='91'+s.wa;if(s.ig&&!/^https:\/\//.test(s.ig))throw new Bad('The Instagram link must start with https://.');if(s.online&&!(s.rzpKey&&s.rzpSecret))throw new Bad('To accept online payment, enter both the Razorpay Key ID and Secret.');kv.set('settings',s);return {ok:1}},
 'GET /content':()=>W.registry(),
 'POST /content':b=>{const reg=new Map(W.registry().map(r=>[r.k,r])),c=kv.get('content',{});for(const [k,v] of Object.entries(b.set||{})){const r=reg.get(k);if(!r)continue;const x=r.type==='image'?imgPath(v):str(v,8000,'Text');if(x===r.d||(r.type==='image'&&!x))delete c[k];else c[k]=x}kv.set('content',c);return {ok:1}},
 'GET /messages':()=>q('SELECT * FROM messages ORDER BY done,id DESC LIMIT 300').all().map(m=>({...JSON.parse(m.data),id:m.id,created:m.created,done:m.done})),
 'POST /message':b=>{if(b.del)q('DELETE FROM messages WHERE id=?').run(+b.id);else q('UPDATE messages SET done=? WHERE id=?').run(b.done?1:0,+b.id);return {ok:1}},
 'POST /password':(b,u,r,res)=>{limit('p'+ipOf(r),8,9e5);if(!same(String(b.old||''),kv.get('pass')))throw new Bad('The current password is wrong.');if(String(b.password||'').length<8)throw new Bad('Use a password of at least 8 characters.');kv.set('pass',hash(String(b.password)));q('DELETE FROM sessions').run();login(r,res);return {ok:1}},
 'POST /logout':(b,u,r,res)=>{q('DELETE FROM sessions WHERE h=?').run(sha(cookie(r)));res.setHeader('Set-Cookie','kk=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');return {ok:1}}};

const EDITS=new Set(['/product','/prices','/product-order','/product-delete','/settings','/content'].filter(k=>ADMIN['POST '+k]));
function file(res,p,cache){fs.readFile(p,(e,d)=>{if(e){res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});return res.end(W.render('notfound'))}res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream','Cache-Control':cache||'no-cache'});res.end(d)})}
async function handle(r,res){
  const u=new URL(r.url,'http://x'),p=u.pathname,site=new URL(W.SITE),bare=x=>String(x||'').toLowerCase().replace(/^www\./,''),key=r.method+' '+p,send=o=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('Content-Security-Policy',CSP);
  // One address for search engines: www and non-www both lead to SITE_URL
  if(process.env.SITE_URL&&r.method==='GET'&&!p.startsWith('/api/')&&r.headers.host!==site.host&&bare(r.headers.host)===bare(site.host)){res.writeHead(301,{Location:site.origin+u.pathname+u.search});return res.end()}
  if(p.startsWith('/api/')){
    if(r.method==='POST'&&r.headers['x-kk']!=='1')throw new Bad('Bad request.');
    if(PUBLIC[key])return send(await PUBLIC[key](r,res));
    if(!authed(r))throw Object.assign(new Bad('Please log in again.'),{code:401});
    if(key==='POST /api/admin/upload'){const d=await body(r,6e6),h=d.subarray(0,12),x=h[0]===0xff&&h[1]===0xd8?'jpg':h.subarray(0,4).toString('hex')==='89504e47'?'png':h.subarray(0,4).toString()==='RIFF'&&h.subarray(8,12).toString()==='WEBP'?'webp':'';if(!x)throw new Bad('Upload only JPG, PNG or WEBP photos.');const n=crypto.randomBytes(8).toString('hex')+'.'+x;fs.writeFileSync(path.join(UP,n),d);return send({path:'uploads/'+n})}
    if(key==='GET /api/admin/orders.csv'){const H=['Order','Date','Status','Payment','Paid','Name','Mobile','Email','Address','City','State','PIN','Items','Subtotal','Discount','Coupon','Delivery','COD fee','Total','Courier','Tracking','Note'];const rows=q('SELECT * FROM orders ORDER BY no DESC').all().map(O.hydrate).map(o=>['KK'+o.no,new Date(o.created+198e5).toISOString().slice(0,16).replace('T',' '),o.status,o.method,o.paid?'yes':'no',o.name,o.phone,o.email,o.address,o.city,o.state,o.pin,o.lines.map(l=>`${l.n} ${l.s} x${l.q}`).join('; '),o.sub,o.discount,o.coupon,o.ship,o.codFee,o.total,o.courier,o.tracking,o.note]);
      res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="kisan-kafe-orders.csv"'});return res.end('\ufeff'+[H,...rows].map(a=>a.map(csv).join(',')).join('\r\n'))}
    const f=ADMIN[r.method+' '+p.slice(10)];if(!p.startsWith('/api/admin/')||!f)throw Object.assign(new Bad('Not found.'),{code:404});
    const out=await f(r.method==='POST'?await json(r,1e6):null,u,r,res);
    if(EDITS.has(p.slice(10)))kv.set('ver',kv.get('ver',0)+1); // tells open website tabs to refresh
    return send(out)}
  if(r.method!=='GET'&&r.method!=='HEAD'){res.writeHead(405);return res.end()}
  if(p==='/admin'||p==='/admin/'){res.setHeader('X-Robots-Tag','noindex');return file(res,path.join(PUB,'admin.html'))}
  if(p==='/robots.txt'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${W.SITE}sitemap.xml\n`)}
  if(p==='/sitemap.xml'){res.writeHead(200,{'Content-Type':'application/xml'});const c=kv.get('content',{});return res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...W.STATIC.filter(x=>!['checkout','track'].includes(x)&&(!['shipping','refund'].includes(x)||c['policy.'+x])),...products().map(p=>p.id)].map(x=>`<url><loc>${W.SITE}${x==='index'?'':x+'.html'}</loc></url>`).join('')}</urlset>`)}
  const m=/^\/(images|uploads)\/([\w-][\w.-]*)$/.exec(p);if(m)return file(res,path.join(m[1]==='images'?path.join(PUB,'images'):UP,m[2]),'public, max-age=86400');
  if(/^\/(style|admin)\.css$|^\/(shop|admin)\.js$/.test(p))return file(res,path.join(PUB,p.slice(1)));
  const n=p==='/'?'index':(/^\/([a-z0-9-]+)(\.html)?$/.exec(p)||[])[1];let html=null,code=200;
  if(n==='order'){const o=O.byNo(+u.searchParams.get('no')||0),t=u.searchParams.get('t')||'';if(o&&t.length===o.token.length&&crypto.timingSafeEqual(Buffer.from(t.padEnd(24).slice(0,24)),Buffer.from(o.token)))html=W.render('order',o);res.setHeader('Referrer-Policy','no-referrer')}
  else if(W.STATIC.includes(n))html=W.render(n,u);else{const x=products().find(x=>x.id===n);if(x)html=W.render('product',x)}
  if(!html){html=W.render('notfound');code=404}
  res.writeHead(code,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});res.end(html)}
const app=(r,res)=>handle(r,res).catch(e=>{const bad=e instanceof Bad;if(!bad)console.error(e);if(res.headersSent)return res.end();res.writeHead(e.code>=400&&e.code<500?e.code:bad?400:500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:bad?e.message:'Something went wrong. Please try again.',...(e.extra||{})}))});
module.exports={app};W.registry();
if(!globalThis.KK){http.createServer(app).listen(PORT,HOST,()=>console.log(`Kisan Kafe is running.\n  Website: http://localhost:${PORT}\n  Admin:   http://localhost:${PORT}/admin`));
setInterval(()=>O.sweep().catch(console.error),12e4).unref();}
