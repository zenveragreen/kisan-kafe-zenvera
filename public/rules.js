// What may be saved, for both admin panels: the one on this computer (server.js) and the live one (admin-live.js).
(root=>{
class Bad extends Error{constructor(m,extra){super(m);this.extra=extra}}
const str=(v,max,name)=>{v=String(v??'').trim();if(v.length>max)throw new Bad(`${name} is too long.`);return v};
const num=(v,name,max=1e6)=>{if(v===''||v==null)return null;const n=Number(v);if(!Number.isInteger(n)||n<0||n>max)throw new Bad(`${name}: enter a whole number, for example 299.`);return n};
const imgPath=v=>{v=String(v||'');if(v&&!/^(images|uploads)\/[\w.-]+$/.test(v)||/\.pdf$/i.test(v))throw new Bad('This photo is not valid.');return v};
const pdfPath=v=>{v=String(v||'');if(v&&!/^(files|uploads)\/[\w.-]+\.pdf$/.test(v))throw new Bad('This PDF is not valid.');return v};
const lines=v=>(Array.isArray(v)?v:String(v||'').split('\n')).map(x=>String(x).trim()).filter(Boolean).slice(0,20).map(x=>x.slice(0,400));
function cleanProduct(b,old,cats){
  const n=str(b.n,80,'Name');if(!n)throw new Bad('Enter the product name.');if(!Object.hasOwn(cats,b.c))throw new Bad('Choose a category.');
  const v=(Array.isArray(b.v)?b.v:[]).slice(0,12).map(x=>({s:str(x.s,30,'Size'),mrp:num(x.mrp,'MRP'),price:num(x.price,'Price'),stock:num(x.stock,'Stock')})).filter(x=>x.s);
  if(!v.length)throw new Bad('Add at least one size.');if(new Set(v.map(x=>x.s)).size!==v.length)throw new Bad('The same size appears twice.');
  for(const x of v)if(x.mrp&&x.price&&x.price>x.mrp)throw new Bad(`${n}, ${x.s}: the selling price is higher than the MRP.`);
  const img=imgPath(b.img);if(!img)throw new Bad('Add a product photo.');
  return {id:old?.id,active:b.active?1:0,n,c:b.c,img,style:['jar','photo','round'].includes(b.style)?b.style:'photo',wide:imgPath(b.wide),v,t:str(b.t,120,'One-line summary'),d:str(b.d,3000,'Description'),use:lines(b.use),care:lines(b.care)}}
const newId=(n,used)=>{const s=n.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'product';let t=s,i=2;while(used(t))t=s+'-'+i++;return t};
// Settings the public website shows. Nothing else ever leaves this computer.
const SHARED=['phone1','phone2','wa','email','reg','branch','gst','fssai','ig','gsc','announce'];
const cleanCompany=s=>{s.gsc=(/content=["']([^"']+)/.exec(s.gsc)||[0,s.gsc])[1].trim();if(s.gsc&&!/^[\w-]{10,100}$/.test(s.gsc))throw new Bad('The Google verification code is not valid. Paste the full HTML tag from Search Console.');s.wa=s.wa.replace(/\D/g,'');if(s.wa.length===10)s.wa='91'+s.wa;if(s.ig&&!/^https:\/\//.test(s.ig))throw new Bad('The Instagram link must start with https://.');return s};
const setContent=(c,set,reg)=>{const m=new Map(reg.map(r=>[r.k,r]));for(const [k,v] of Object.entries(set||{})){const r=m.get(k);if(!r)continue;const x=r.type==='image'?imgPath(v):r.type==='pdf'?pdfPath(v):str(v,8000,'Text');if(x===r.d||(['image','pdf'].includes(r.type)&&!x))delete c[k];else c[k]=x}return c};
// The gallery: a list of {img, cap, cat}, newest first
const ALBUMS={events:'Events and stalls',products:'Products',hampers:'Gift hampers',guides:'Product guides'};
const cleanGallery=a=>{if(!Array.isArray(a)||a.length>3000)throw new Bad('The gallery is too large.');const seen=new Set();return a.map(g=>{const img=imgPath(g?.img);if(!img)throw new Bad('This photo is not valid.');if(!Object.hasOwn(ALBUMS,g.cat))throw new Bad('Choose an album.');return {img,cap:str(g.cap,160,'Caption'),cat:g.cat}}).filter(g=>!seen.has(g.img)&&seen.add(g.img))};
// One change from the panel: new photos, edited captions, a deleted photo, a new order
const changeGallery=(list,b)=>{const m=new Map((b.set||[]).map(g=>[g.img,g]));let a=list.map(g=>m.has(g.img)?{...g,cap:m.get(g.img).cap,cat:m.get(g.img).cat}:g);if(b.del)a=a.filter(g=>g.img!==b.del);if(b.order)a.sort((x,y)=>(b.order.indexOf(x.img)+1||1e5)-(b.order.indexOf(y.img)+1||1e5));return cleanGallery([...(b.add||[]),...a])};
const R={ALBUMS,cleanGallery,changeGallery,Bad,str,num,imgPath,cleanProduct,newId,SHARED,cleanCompany,setContent};
if(typeof module!=='undefined')module.exports=R;else root.KKRules=R;
})(globalThis);
