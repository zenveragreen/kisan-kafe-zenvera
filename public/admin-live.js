// The live admin panel on GitHub Pages. It has no server: every save becomes a change to content/site.json in the
// GitHub repository, and GitHub then rebuilds the website. The owner's website key stays in this browser and is sent only to GitHub.
{
const C=JSON.parse(document.querySelector('meta[name="kk-live"]').content),R=KKRules,FILE='/contents/content/site.json',KEY='kk-key',LAST='kk-last';
const box={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
let key=box.get(KEY),info,cur;const fresh={};
const out=m=>{key=null;box.set(KEY,null);return Object.assign(new Error(m),{out:1})};
async function gh(m,p,b,k=key){
  const r=await fetch(C.api+'/repos/'+C.repo+p,{method:m,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+k},body:b&&JSON.stringify(b)}).catch(()=>null);
  if(!r)throw new Error('Could not reach GitHub. Check your internet and try again.');
  const j=await r.json().catch(()=>({}));if(r.ok)return j;
  if(r.status===401)throw out('This key is wrong or has expired. Make a new key and log in again.');
  if(r.status===403&&/rate limit/i.test(j.message||''))throw new Error('GitHub is busy. Wait a few minutes and try again.');
  if(r.status===403||r.status===404)throw new Error('This key is not allowed to change the website. Make a new key: choose the repository '+C.repo.split('/')[1]+' and give Contents "Read and write".');
  throw Object.assign(new Error('GitHub could not save this. Please try again.'),{code:r.status})}
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const read=async force=>{if(!force&&cur&&Date.now()-cur.at<1e4)return cur;const j=await gh('GET',FILE+'?ref=main');return cur={sha:j.sha,at:Date.now(),d:JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\s/g,'')),c=>c.charCodeAt(0))))}};
// Applies one change to the newest version. If someone else saved in between, reads again and repeats.
async function change(msg,f){for(let i=0;;i++){const {d,sha}=await read(i>0),n=structuredClone(d);f(n);const t=JSON.stringify(n,null,1)+'\n';if(t===JSON.stringify(d,null,1)+'\n')return;
  try{const j=await gh('PUT',FILE,{message:msg,branch:'main',sha,content:b64(new TextEncoder().encode(t))});cur={d:n,sha:j.content.sha,at:Date.now()};box.set(LAST,JSON.stringify({c:Date.parse(j.commit.committer.date)/1000,at:Date.now()}));watch();return}
  catch(e){cur=null;if(i>3||![409,422].includes(e.code))throw e;await new Promise(r=>setTimeout(r,500*(i+1)))}}}
const find=(d,id)=>{const p=d.products.find(p=>p.id===id);if(!p)throw new Error('Product not found. It may have been deleted.');return p};
const POST={
 '/product':async b=>change('Product: '+String(b.n).slice(0,60),d=>{const old=b.id&&find(d,b.id),p=R.cleanProduct(b,old||null,info.cats);p.v=p.v.map(v=>({s:v.s}));if(old)d.products[d.products.indexOf(old)]=p;else{p.id=R.newId(p.n,t=>info.reserved.includes(t)||d.products.some(x=>x.id===t));d.products.push(p)}}),
 '/product-order':async b=>change('Product order',d=>d.products.sort((x,y)=>(b.ids.indexOf(x.id)+1||1e4)-(b.ids.indexOf(y.id)+1||1e4))),
 '/product-delete':async b=>change('Product deleted',d=>{d.products.splice(d.products.indexOf(find(d,b.id)),1)}),
 '/settings':async b=>change('Company details',d=>{for(const k of R.SHARED)if(k in b)d.settings[k]=R.str(b[k],400,'This field');R.cleanCompany(d.settings)}),
 '/gallery':async b=>change('Gallery',d=>{d.gallery=R.changeGallery(d.gallery||info.gallery,b)}),
 '/content':async b=>change('Website text',d=>R.setContent(d.content,b.set,info.registry)),
 '/upload':async b=>{const u=new Uint8Array(await b.arrayBuffer()),n=[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,'0')).join('')+(b.type==='application/pdf'?'.pdf':b.type==='image/webp'?'.webp':b.type==='image/jpeg'?'.jpg':'.png');
   await gh('PUT','/contents/content/uploads/'+n,{message:(b.type==='application/pdf'?'Brochure':'Photo')+' [skip ci]',branch:'main',content:b64(u)});fresh['uploads/'+n]=URL.createObjectURL(b);return {path:'uploads/'+n}}};
const GET={
 '/state':async()=>{const {d}=await read();return {products:d.products,settings:{...info.settings,...d.settings},cats:info.cats,gallery:d.gallery||info.gallery,albums:R.ALBUMS,coupons:[],stats:{fresh:0,msgs:0},publish:null}},
 '/content':async()=>{const {d}=await read();return info.registry.map(r=>({...r,v:d.content[r.k]??r.d}))}};
// Tells the panel when the last saved change is on the website: the built site carries the time of the change it was made from
let timer;const show=t=>{const n=document.getElementById('livebar');if(n){n.textContent=t;n.hidden=!t}};
async function watch(){clearTimeout(timer);const l=JSON.parse(box.get(LAST)||'null');if(!l||!key)return show('');const v=await fetch('version.json?'+Date.now(),{cache:'no-store'}).then(r=>r.json()).catch(()=>({at:0}));
  if(v.at>=l.c){if(l.done&&Date.now()-l.done>6e4){box.set(LAST,null);return show('')}if(!l.done)box.set(LAST,JSON.stringify({...l,done:Date.now()}));show('Your changes are live.');timer=setTimeout(watch,61000);return}
  show(Date.now()-l.at<4e5?'Saved. The website is updating. This takes 1 to 2 minutes.':'Saved, but the website is taking longer than usual to update. Look again in a few minutes.');timer=setTimeout(watch,6000)}
const [owner,repo]=C.repo.split('/');
globalThis.KKLIVE={watch,repo,
 newKey:'https://github.com/settings/personal-access-tokens/new?'+new URLSearchParams({name:'Kisan Kafe website panel',description:'Lets the admin panel change the website',target_name:owner,expires_in:'365',contents:'write'}),
 in:()=>!!key,
 async start(){info=await fetch('admin-data.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>{throw new Error('The panel could not load. Check your internet and reload the page.')})},
 // Storing an unused scrap of text proves the key may write, before the panel opens
 async login(k){k=k.trim();if(!/^(github_pat_|ghp_)\w{20,}$/.test(k))throw new Error('This does not look like a website key. It starts with github_pat_.');await gh('POST','/git/blobs',{content:'Kisan Kafe',encoding:'utf-8'},k);key=k;box.set(KEY,k)},
 logout(){key=null;cur=null;clearTimeout(timer);box.set(KEY,null);box.set(LAST,null)},
 src:p=>fresh[p]||(p.startsWith('uploads/')?C.raw+'/'+C.repo+'/main/content/'+p:p),
 async api(u,b){const f=(b===undefined?GET:POST)[u];if(!f)throw new Error('This is not available in the live panel.');return await f(b)||{ok:1}}};
}
