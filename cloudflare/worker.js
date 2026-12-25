// Runs the same store on Cloudflare's free plan. One Durable Object is the single server; its SQLite holds everything.
import {DurableObject} from 'cloudflare:workers';
import roof from '../roof.txt';
export default {fetch:(req,env)=>env.STORE.get(env.STORE.idFromName('main')).fetch(req)};
export class Store extends DurableObject{
  app(req){if(!this.core){globalThis.KK={sql:this.ctx.storage.sql,tx:f=>this.ctx.storage.transactionSync(f),assets:this.env.ASSETS,roof};
    Object.assign(process.env,{TRUST_PROXY:'1',SITE_URL:this.env.SITE_URL||new URL(req.url).origin,SETUP_CODE:this.env.SETUP_CODE||''});if(this.env.RZP_BASE)process.env.RZP_BASE=this.env.RZP_BASE;
    this.core={handle:require('../server.js').app,sweep:require('../orders.js').sweep,q:require('../db.js').q};
    // Forgot the password: give RESET_PASSWORD a new value in Cloudflare; each value works once
    const {kv,q}=require('../db.js'),again=this.env.RESET_PASSWORD;if(again&&kv.get('reset')!==again){kv.set('reset',again);kv.del('pass');q('DELETE FROM sessions').run()}}return this.core}
  async fetch(req){const {handle}=this.app(req),url=new URL(req.url),h=Object.fromEntries(req.headers);
    h.host=url.host;h['x-forwarded-for']=h['cf-connecting-ip']||'';h['x-forwarded-proto']=url.protocol.slice(0,-1);
    const data=['GET','HEAD'].includes(req.method)?null:Buffer.from(await req.arrayBuffer()),on={};
    const r={method:req.method,url:url.pathname+url.search,headers:h,socket:{remoteAddress:h['x-forwarded-for']},destroy(){},on(e,f){on[e]=f;if(e==='end')queueMicrotask(()=>{if(data?.length)on.data?.(data);f()});return r}};
    const out=await new Promise((ok,no)=>{const H=new Headers;let code=200;const res={headersSent:false,setHeader(k,v){H.set(k,v)},writeHead(c,x={}){code=c;for(const k in x)H.set(k,x[k]);res.headersSent=true;return res},end(b){ok(new Response(req.method==='HEAD'||[204,304].includes(code)?null:b??null,{status:code,headers:H}))}};handle(r,res).catch(no)});
    if(url.pathname==='/api/order'&&await this.ctx.storage.getAlarm()===null)await this.ctx.storage.setAlarm(Date.now()+31*6e4);
    return out}
  // Unpaid online orders give their stock back
  async alarm(){const {sweep,q}=this.app(new Request('https://zenveragreen.in'));await sweep();if(q("SELECT 1 FROM orders WHERE status='unpaid' LIMIT 1").get())await this.ctx.storage.setAlarm(Date.now()+10*6e4)}
}
