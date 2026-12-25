// Pricing, coupons, stock, orders and Razorpay.
const crypto=require('crypto'),{q,tx,settings,products,saveProduct,priceOf,today}=require('./db');
const RZP=process.env.RZP_BASE||'https://api.razorpay.com';
class Bad extends Error{constructor(m,extra){super(m);this.extra=extra}}
const money=n=>'₹'+Number(n).toLocaleString('en-IN');
const onlineReady=s=>!!(s.online&&s.rzpKey&&s.rzpSecret);
const getCoupon=code=>{const r=q('SELECT * FROM coupons WHERE code=?').get(code);return r&&{...JSON.parse(r.data),code:r.code,used:r.used}};
/** Works out the bill on the server. The browser's numbers are never trusted. */
function quote({items,coupon,method,phone}){
  const s=settings(),ps=products(),lines=[],notes=[],seen=new Map();
  for(const it of Array.isArray(items)?items.slice(0,60):[]){const k=it?.id+'|'+it?.s,n=Math.floor(Number(it?.q));if(n>0)seen.set(k,{id:it.id,s:it.s,q:Math.min(99,(seen.get(k)?.q||0)+n)})}
  for(const it of seen.values()){const p=ps.find(p=>p.id===it.id),v=p?.v.find(v=>v.s===it.s),pr=v&&priceOf(p,v,s);
    if(!pr){notes.push(`${p?p.n+', '+it.s:'One product'} is not available now and was removed.`);continue}
    let n=it.q;if(v.stock!=null&&n>v.stock){n=v.stock;notes.push(n?`Only ${n} of ${p.n}, ${v.s} left in stock.`:`${p.n}, ${v.s} is sold out and was removed.`)}
    if(n)lines.push({id:p.id,n:p.n,s:v.s,q:n,price:pr.now,was:pr.was,img:p.img,total:pr.now*n})}
  const sub=lines.reduce((a,l)=>a+l.total,0);let discount=0,code='',couponError='';
  if(coupon){const c=getCoupon(String(coupon).trim().toUpperCase());
    if(!c||!c.active)couponError='This coupon code is not valid.';
    else if(c.until&&today()>c.until)couponError='This coupon has expired.';
    else if(c.limit&&c.used>=c.limit)couponError='This coupon has been fully used.';
    else if(sub<(c.min||0))couponError=`This coupon needs an order of ${money(c.min)} or more.`;
    else if(c.once&&phone&&q("SELECT 1 FROM orders WHERE coupon=? AND phone=? AND status<>'cancelled'").get(c.code,phone))couponError='You have already used this coupon.';
    else{discount=c.type==='percent'?Math.round(sub*c.value/100):c.value;if(c.type==='percent'&&c.max)discount=Math.min(discount,c.max);discount=Math.min(discount,sub);code=c.code}}
  const after=sub-discount,ship=!lines.length||(s.freeAbove&&after>=s.freeAbove)?0:s.shipFee,codFee=lines.length&&method==='cod'?s.codFee:0;
  return {lines,sub,discount,coupon:code,couponError,ship,codFee,total:after+ship+codFee,notes,minOrder:s.minOrder,freeAbove:s.freeAbove,methods:[...(onlineReady(s)?['online']:[]),...(s.cod?['cod']:[])]};
}
function moveStock(lines,sign){const ps=products(true);for(const l of lines){const p=ps.find(p=>p.id===l.id),v=p?.v.find(v=>v.s===l.s);if(v&&v.stock!=null){v.stock=Math.max(0,v.stock+sign*l.q);saveProduct(p)}}}
const useCoupon=(c,n)=>c&&q('UPDATE coupons SET used=MAX(0,used+?) WHERE code=?').run(n,c);
const hydrate=r=>r&&{...JSON.parse(r.data),...r,data:undefined};
const byNo=no=>hydrate(q('SELECT * FROM orders WHERE no=?').get(no));
const STATES=['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry'];
const cleanPhone=x=>{let d=String(x||'').replace(/\D/g,'');if(d.length===12&&d.startsWith('91'))d=d.slice(2);if(d.length===11&&d[0]==='0')d=d.slice(1);return /^[6-9]\d{9}$/.test(d)?d:''};
async function rzp(path,body){const s=settings();const r=await fetch(RZP+path,{method:body?'POST':'GET',signal:AbortSignal.timeout(15000),headers:{Authorization:'Basic '+Buffer.from(s.rzpKey+':'+s.rzpSecret).toString('base64'),'Content-Type':'application/json'},body:body&&JSON.stringify(body)});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error('Razorpay '+r.status+': '+(j.error?.description||''));return j}
async function place(b){
  const t=(k,max,req=1)=>{const v=String(b[k]??'').trim();if(req&&!v)throw new Bad('Please fill in every required field.');if(v.length>max)throw new Bad('One of the fields is too long.');return v};
  const c={name:t('name',80),email:t('email',120,0),address:t('address',300),city:t('city',80),state:t('state',60),pin:t('pin',6),note:t('note',400,0)},phone=cleanPhone(b.phone);
  if(!phone)throw new Bad('Enter a valid 10-digit mobile number.');if(!/^[1-9]\d{5}$/.test(c.pin))throw new Bad('Enter a valid 6-digit PIN code.');
  if(!STATES.includes(c.state))throw new Bad('Please choose your state.');if(c.email&&!/^\S+@\S+\.\S+$/.test(c.email))throw new Bad('Enter a valid email address.');
  const o=tx(()=>{const Q=quote({items:b.items,coupon:b.coupon,method:b.method,phone});
    if(!Q.lines.length)throw new Bad('Your cart is empty.',{quote:Q});if(!Q.methods.includes(b.method))throw new Bad('Please choose a payment method.',{quote:Q});
    if(b.coupon&&Q.couponError)throw new Bad(Q.couponError,{quote:Q});if(Q.sub-Q.discount<Q.minOrder)throw new Bad(`The minimum order is ${money(Q.minOrder)}.`,{quote:Q});
    if(Q.notes.length||Q.total!==b.total)throw new Bad('Prices or stock have changed. Please check the updated total and place the order again.',{quote:Q});
    const token=crypto.randomBytes(12).toString('hex'),online=b.method==='online';
    if(!q('SELECT 1 FROM orders LIMIT 1').get())q("INSERT OR IGNORE INTO sqlite_sequence(name,seq) SELECT 'orders',1000 WHERE NOT EXISTS(SELECT 1 FROM sqlite_sequence WHERE name='orders')").run();
    const no=Number(q('INSERT INTO orders(token,created,status,method,total,phone,name,coupon,data) VALUES(?,?,?,?,?,?,?,?,?)').run(token,Date.now(),online?'unpaid':'new',b.method,Q.total,phone,c.name,Q.coupon||null,JSON.stringify({...c,lines:Q.lines,sub:Q.sub,discount:Q.discount,ship:Q.ship,codFee:Q.codFee,history:[[online?'unpaid':'new',Date.now()]]})).lastInsertRowid);
    moveStock(Q.lines,-1);useCoupon(Q.coupon,1);return byNo(no)});
  if(o.method!=='online')return {no:o.no,token:o.token};
  try{const r=await rzp('/v1/orders',{amount:o.total*100,currency:'INR',receipt:'KK'+o.no,payment_capture:1});q('UPDATE orders SET rzp=? WHERE no=?').run(r.id,o.no);
    return {no:o.no,token:o.token,rzp:{key:settings().rzpKey,order_id:r.id,amount:o.total*100,name:'Kisan Kafe',prefill:{name:o.name,email:o.email,contact:'+91'+o.phone}}}}
  catch(e){console.error(e.message);setStatus(o.no,'cancelled');throw new Bad('Online payment is not working right now. Please try again or choose another payment method.')}
}
function setStatus(no,to,extra={}){return tx(()=>{const r=q('SELECT * FROM orders WHERE no=?').get(no);if(!r)throw new Bad('Order not found.');const d=JSON.parse(r.data);
  if(to&&to!==r.status){if(to==='cancelled'){moveStock(d.lines,1);useCoupon(r.coupon,-1)}else if(r.status==='cancelled'){moveStock(d.lines,-1);useCoupon(r.coupon,1)}d.history.push([to,Date.now()])}
  Object.assign(d,extra);q('UPDATE orders SET status=?,data=? WHERE no=?').run(to||r.status,JSON.stringify(d),no);return byNo(no)})}
function markPaid(no,pay){tx(()=>{const r=q('SELECT status,paid FROM orders WHERE no=?').get(no);if(!r||r.paid)return;q('UPDATE orders SET paid=1,rzp_payment=? WHERE no=?').run(pay||null,no);if(r.status==='unpaid'||(pay&&r.status==='cancelled'))setStatus(no,'new')})}
function verify(b){const s=settings(),o=hydrate(q('SELECT * FROM orders WHERE rzp=?').get(String(b.razorpay_order_id||'')));if(!o)throw new Bad('Order not found.');
  const want=crypto.createHmac('sha256',s.rzpSecret).update(o.rzp+'|'+b.razorpay_payment_id).digest(),got=Buffer.from(String(b.razorpay_signature||''),'hex');
  if(got.length!==want.length||!crypto.timingSafeEqual(got,want))throw new Bad('We could not confirm this payment. If money was deducted, please contact us.');markPaid(o.no,b.razorpay_payment_id);return {no:o.no,token:o.token}}
/** Asks Razorpay whether an order was paid, for customers who closed the page too early. */
async function reconcile(no){const o=byNo(no);if(!o?.rzp||o.paid)return !!o?.paid;const r=await rzp('/v1/orders/'+encodeURIComponent(o.rzp)+'/payments');const p=(r.items||[]).find(p=>p.status==='captured'&&p.amount>=o.total*100);if(p)markPaid(no,p.id);return !!p}
/** Unpaid online orders give their stock back after 30 minutes. */
async function sweep(){for(const {no} of q("SELECT no FROM orders WHERE status='unpaid' AND created<?").all(Date.now()-18e5)){try{if(!await reconcile(no)&&byNo(no).status==='unpaid')setStatus(no,'cancelled')}catch(e){console.error('Payment check',no,e.message)}}}
module.exports={Bad,quote,place,verify,reconcile,sweep,setStatus,markPaid,byNo,hydrate,cleanPhone,STATES,onlineReady,money};
