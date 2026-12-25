// Data layer: one SQLite file in the data folder. No packages needed.
const {DatabaseSync}=require('node:sqlite'),fs=require('fs'),path=require('path');
const DIR=(process.env.DATA_DIR||path.join(__dirname,'data')).replace(/^~(?=[\\/])/,require('os').homedir());fs.mkdirSync(path.join(DIR,'uploads'),{recursive:true});
const db=new DatabaseSync(path.join(DIR,'store.db'));
db.exec(`PRAGMA journal_mode=WAL;PRAGMA busy_timeout=4000;
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY,data TEXT NOT NULL,pos INTEGER NOT NULL,active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS coupons(code TEXT PRIMARY KEY,data TEXT NOT NULL,used INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS orders(no INTEGER PRIMARY KEY AUTOINCREMENT,token TEXT NOT NULL,created INTEGER NOT NULL,status TEXT NOT NULL,method TEXT NOT NULL,paid INTEGER NOT NULL DEFAULT 0,total INTEGER NOT NULL,phone TEXT NOT NULL,name TEXT NOT NULL,coupon TEXT,rzp TEXT,rzp_payment TEXT,data TEXT NOT NULL,seen INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS o_status ON orders(status,created);CREATE INDEX IF NOT EXISTS o_rzp ON orders(rzp);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT,created INTEGER NOT NULL,data TEXT NOT NULL,done INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(h TEXT PRIMARY KEY,exp INTEGER NOT NULL);`);
const q=s=>db.prepare(s);
const kv={get:(k,d)=>{const r=q('SELECT v FROM kv WHERE k=?').get(k);return r?JSON.parse(r.v):d},set:(k,v)=>q('INSERT INTO kv VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k,JSON.stringify(v)),del:k=>q('DELETE FROM kv WHERE k=?').run(k)};
let depth=0;
const tx=f=>{if(depth)return f();if(db.transaction){depth++;try{return db.transaction(f)}finally{depth--}}db.exec('BEGIN IMMEDIATE');depth++;try{const r=f();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}finally{depth--}};
const DEF={phone1:'+91 74041 55900',phone2:'',wa:'917404155900',email:'zenveragreen@gmail.com',reg:'460, Ground Floor, Gali Number 7, Devru Road, Sonipat - 131001, Haryana, India',branch:'440, Huda Market, Sector 8, Karnal, Haryana 132001, India',gst:'06AAEFZ4658D1Z1',ig:'https://www.instagram.com/zenveragreen/',fssai:'',gsc:'',announce:'',shipFee:0,freeAbove:0,minOrder:0,cod:true,codFee:0,online:false,rzpKey:'',rzpSecret:'',saleOn:false,salePercent:0,saleCat:'',saleUntil:''};
const settings=()=>({...DEF,...kv.get('settings',{})});
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10); // India date
const products=all=>q(`SELECT * FROM products ${all?'':'WHERE active=1'} ORDER BY pos,id`).all().map(r=>({...JSON.parse(r.data),id:r.id,active:r.active}));
const gallery=()=>kv.get('gallery')||require('./gallery');
const saveProduct=(p,pos)=>{const {id,active,...d}=p;q('INSERT INTO products VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,active=excluded.active'+(pos===undefined?'':',pos=excluded.pos')).run(id,JSON.stringify(d),pos??(q('SELECT COALESCE(MAX(pos),0)+1 n FROM products').get().n),active?1:0)};
if(!kv.get('seeded')){tx(()=>{require('./seed').forEach((p,i)=>saveProduct({...p,active:1},i));kv.set('seeded',true)})}
// Gift hampers were added after the first catalogue: a store that already exists gets them once
if(!kv.get('hampers')){tx(()=>{const have=products(true).map(p=>p.id);require('./seed').filter(p=>p.c==='hamper'&&!have.includes(p.id)).forEach(p=>saveProduct({...p,active:1}));kv.set('hampers',true)})}
// Honey is sold raw or processed. Updates the original text only where the owner has not rewritten it.
{const A=', then processed, bottled and packed under our own brand.',B=', then bottled and packed under our own brand. Available raw or processed: tell us which one you want.';for(const p of products(true))if(p.c==='honey'&&p.d?.endsWith(A))saveProduct({...p,d:p.d.replace(A,B)})}
/** Price the customer pays for a pack, after any store-wide sale. null = no price set yet. */
function priceOf(p,v,s=settings()){
  if(!v.price)return null;let now=v.price;
  if(s.saleOn&&s.salePercent>0&&(!s.saleCat||s.saleCat===p.c)&&(!s.saleUntil||today()<=s.saleUntil))now=Math.max(1,Math.round(now*(100-s.salePercent)/100));
  const was=Math.max(v.mrp||0,v.price);return {now,was:was>now?was:null};
}
module.exports={db,q,kv,tx,DEF,DIR,settings,products,gallery,saveProduct,priceOf,today};
