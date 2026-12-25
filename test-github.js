// Plays GitHub for the checks: a throwaway repository, the parts of the GitHub API the live panel uses, and the build that GitHub runs.
const {execFileSync}=require('child_process'),fs=require('fs'),path=require('path');
module.exports=(dir,port)=>{
  const GD=path.join(dir,'gh.git'),TOKEN='github_pat_'+'x'.repeat(30),git=(...a)=>gitIn(undefined,...a),gitIn=(input,...a)=>execFileSync('git',['--git-dir',GD,'-c','user.name=t','-c','user.email=t@example.com',...a],{input,maxBuffer:3e7,stdio:['pipe','pipe','ignore']}),str=(...a)=>String(git(...a)).trim();
  fs.mkdirSync(dir,{recursive:true});execFileSync('git',['init','-q','--bare',GD]);
  const commit=(msg,put)=>{const env=process.env.GIT_INDEX_FILE;process.env.GIT_INDEX_FILE=path.join(dir,'index');try{fs.rmSync(process.env.GIT_INDEX_FILE,{force:true});let parent=[];try{parent=['-p',str('rev-parse','--verify','main')];git('read-tree','main')}catch{git('read-tree','--empty')}
    for(const [f,b] of Object.entries(put))git('update-index','--add','--cacheinfo','100644,'+String(gitIn(b,'hash-object','-w','--stdin')).trim()+','+f);const c=str('commit-tree',str('write-tree'),...parent,'-m',msg);git('update-ref','refs/heads/main',c);return c}finally{if(env)process.env.GIT_INDEX_FILE=env;else delete process.env.GIT_INDEX_FILE}};
  commit('start',{'readme.txt':'x'});
  let built='',fail=0;const site=path.join(dir,'site');
  // The workflow: export the repository's content folder and build from it. [skip ci] commits are left out
  const build=()=>{const c=str('log','-1','--format=%H','--invert-grep','--fixed-strings','--grep=[skip ci]','main');if(c===built)return;built=c;const w=path.join(dir,'content');fs.rmSync(w,{recursive:true,force:true});fs.mkdirSync(path.join(w,'uploads'),{recursive:true});
    const files=str('ls-tree','-r','--name-only',c,'content/').split('\n').filter(Boolean);if(!files.includes('content/site.json'))return;for(const f of files)fs.writeFileSync(path.join(dir,f),git('show',c+':'+f));
    execFileSync(process.execPath,['build-github.js'],{cwd:__dirname,env:{...process.env,DATA_DIR:'',SITE_DATA:w,SITE_OUT:site,SITE_URL:`http://localhost:${port}/site`,PUBLISHING:'1',BUILT_AT:str('log','-1','--format=%ct',c),PANEL_API:`http://localhost:${port}/api`,PANEL_RAW:`http://localhost:${port}/raw`},stdio:['ignore','ignore','inherit']})};
  const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png'};
  // Answers a request and says so; false means it was for someone else
  const handle=(q,s,body)=>{const u=new URL(q.url,'http://x'),p=u.pathname,send=(c,o)=>{s.writeHead(c,{'Content-Type':'application/json'});s.end(JSON.stringify(o));return true};
    if(p.startsWith('/site/')){build();const f=path.join(site,p==='/site/'?'index.html':p.slice(6));if(!fs.existsSync(f)){s.writeHead(404);s.end();return true}s.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'text/plain'});s.end(fs.readFileSync(f));return true}
    const raw=/^\/raw\/zenveragreen\/kisan-kafe-zenvera\/main\/(.+)$/.exec(p);if(raw){s.end(git('show','main:'+raw[1]));return true}
    const a=/^\/api\/repos\/zenveragreen\/kisan-kafe-zenvera\/(.+)$/.exec(p);if(!a)return false;
    const au=q.headers.authorization;if(au!=='Bearer '+TOKEN)return send(au==='Bearer github_pat_'+'r'.repeat(30)?403:401,{message:'no'});
    if(a[1]==='git/blobs')return send(201,{sha:String(gitIn(JSON.parse(body).content,'hash-object','-w','--stdin')).trim()});
    const f=a[1].replace('contents/','');let sha;try{sha=str('rev-parse','--verify','main:'+f)}catch{}
    if(q.method==='GET')return sha?send(200,{sha,content:git('show','main:'+f).toString('base64').replace(/(.{60})/g,'$1\n')}):send(404,{});
    const b=JSON.parse(body);if(sha&&b.sha!==sha)return send(409,{});if(fail){fail--;commit('someone else',{'other.txt':String(Math.random())});return send(409,{})}
    const c=commit(b.message,{[f]:Buffer.from(b.content,'base64')});return send(sha?200:201,{content:{sha:str('rev-parse','main:'+f)},commit:{sha:c,committer:{date:new Date(1000*str('log','-1','--format=%ct',c)).toISOString()}}})};
  return {GD,TOKEN,str,commit,handle,file:f=>str('show','main:'+f),json:()=>JSON.parse(str('show','main:content/site.json')),failNext:n=>{fail=n}}};
