// Stands in for fs on Cloudflare: website files come from the public folder, uploaded photos live in the database
const table=()=>KK.sql.exec('CREATE TABLE IF NOT EXISTS files(n TEXT PRIMARY KEY,d BLOB NOT NULL)');
const name=p=>p.replace(/\\/g,'/').split('/').pop();
exports.mkdirSync=()=>table();
exports.readFileSync=()=>KK.roof;
exports.writeFileSync=(p,d)=>{KK.sql.exec('INSERT OR REPLACE INTO files VALUES(?,?)',name(p),new Uint8Array(d).buffer)};
exports.readFile=async(p,f)=>{let d;try{p=p.replace(/\\/g,'/');if(p.includes('/uploads/')){const r=KK.sql.exec('SELECT d FROM files WHERE n=?',name(p)).toArray()[0];if(!r)throw Error('missing');d=Buffer.from(r.d)}
  else{const r=await KK.assets.fetch('https://x/'+p.split('/public/')[1]);if(!r.ok)throw Error('missing');d=Buffer.from(await r.arrayBuffer())}}catch(e){return f(e)}f(null,d)};
