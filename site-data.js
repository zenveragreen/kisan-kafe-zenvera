// The part of the store that the public website shows, as one file: content/site.json in the GitHub repository.
// Prices, stock, coupons, orders, customers and passwords are never part of it.
const {kv,tx,q,DEF,settings,products,gallery,saveProduct}=require('./db'),R=require('./public/rules'),{CAT}=require('./views');
const pub=p=>({id:p.id,active:p.active?1:0,n:p.n,c:p.c,img:p.img,style:p.style||'photo',wide:p.wide||'',v:p.v.map(v=>({s:v.s})),t:p.t||'',d:p.d||'',use:p.use||[],care:p.care||[]});
const FIRST=require('./gallery'); // for data saved before the gallery existed
const sorted=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>a<b?-1:1));
const exportData=()=>{const s=settings();return parse(JSON.stringify({products:products(true).map(pub),settings:Object.fromEntries(R.SHARED.map(k=>[k,s[k]])),content:kv.get('content',{}),gallery:gallery()}))};
const text=d=>JSON.stringify(d,null,1)+'\n',same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Reads the file strictly: anything unexpected stops the import instead of reaching the store
function parse(t){const d=JSON.parse(t),out={products:[],settings:{},content:{}};
  for(const p of d.products){if(!/^[a-z0-9-]{1,80}$/.test(p.id)||out.products.some(x=>x.id===p.id))throw new R.Bad('Product '+p.id);out.products.push(pub(R.cleanProduct(p,{id:p.id},CAT)))}
  for(const k of R.SHARED)out.settings[k]=R.str(d.settings[k]??DEF[k],400,k);
  for(const [k,v] of Object.entries(d.content))if(/^[\w.-]{1,100}$/.test(k)&&typeof v==='string')out.content[k]=v.slice(0,8000);
  out.content=sorted(out.content);out.gallery=R.cleanGallery(d.gallery??FIRST);return out}
// Changes made on both sides since the last sync are put together. Where both changed the same item, this computer wins.
function merge(base,mine,theirs){
  const pick=(b,m,t)=>{const o={};for(const k of new Set([...Object.keys(t),...Object.keys(m)])){const v=same(m[k],b[k])?t[k]:m[k];if(v!==undefined)o[k]=v}return o};
  const list=(f,k)=>{const by=d=>Object.fromEntries(f(d).map(p=>[p[k],p])),ids=d=>f(d).map(p=>p[k]),all=pick(by(base),by(mine),by(theirs)),own=new Set(ids(base)),order=same(ids(mine),ids(base))?ids(theirs):[...ids(theirs).filter(i=>!own.has(i)&&k==='img'),...ids(mine)];
    return [...new Set([...order,...Object.keys(all)])].filter(i=>all[i]).map(i=>all[i])};
  return {products:list(d=>d.products,'id'),settings:pick(base.settings,mine.settings,theirs.settings),content:sorted(pick(base.content,mine.content,theirs.content)),gallery:list(d=>d.gallery||FIRST,'img')}}
// Prices and stock on this computer stay with their pack sizes
const importData=d=>tx(()=>{const old=new Map(products(true).map(p=>[p.id,p]));
  d.products.forEach((p,i)=>{const o=old.get(p.id);old.delete(p.id);saveProduct({...p,v:p.v.map(v=>({...o?.v.find(x=>x.s===v.s),s:v.s}))},i)});
  for(const id of old.keys())q('DELETE FROM products WHERE id=?').run(id);
  kv.set('settings',{...kv.get('settings',{}),...d.settings});kv.set('content',d.content);kv.set('gallery',d.gallery);kv.set('ver',kv.get('ver',0)+1)});
const uploads=d=>[...new Set(JSON.stringify(d).match(/(?<=")uploads\/[\w.-]+(?=")/g)||[])].map(f=>f.slice(8));
module.exports={exportData,importData,merge,parse,text,same,uploads};
