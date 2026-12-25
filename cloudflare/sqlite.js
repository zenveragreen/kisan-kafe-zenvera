// Stands in for node:sqlite on Cloudflare
const all=(s,a)=>KK.sql.exec(s,...a).toArray();
exports.DatabaseSync=class{exec(s){s=s.replace(/PRAGMA [^;]*;/g,'').trim();if(s)KK.sql.exec(s)}transaction(f){return KK.tx(f)}
  prepare(s){return {get:(...a)=>all(s,a)[0],all:(...a)=>all(s,a),run:(...a)=>{all(s,a)}}}};
