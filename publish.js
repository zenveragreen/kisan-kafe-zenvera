// The "Publish website" button: builds the information-only website and puts it on GitHub Pages.
// Works only on this computer, with the GitHub sign-in that Git already has here. Also: node publish.js
// It keeps its own small Git folder in data/site.git, so the project's own Git files are not touched.
const fs=require('fs'),path=require('path'),os=require('os'),{execFile}=require('child_process'),{kv,DIR}=require('./db');
// zenveragreen-bot@ is the name the GitHub sign-in is saved under on this computer (the account's old username)
const REMOTE=process.env.PUBLISH_REMOTE||'https://zenveragreen-bot@github.com/zenveragreen/kisan-kafe-zenvera.git',SITE=(process.env.PUBLISH_URL||'https://zenveragreen.github.io/kisan-kafe-zenvera').replace(/\/$/,'')+'/',GD=path.join(DIR,'site.git');
const EVERY=+process.env.PUBLISH_EVERY||5000;
let job={state:'idle'};
class Say extends Error{}
const run=(cmd,args,{env,ms=6e4}={})=>new Promise((ok,no)=>execFile(cmd,args,{cwd:__dirname,env:{...process.env,...env},timeout:ms,windowsHide:true,maxBuffer:1e7},(e,out,err)=>e?no(Object.assign(e,{err:String(err)})):ok(out.trim())));
const git=(args,o={})=>run('git',['--git-dir',GD,'-c','core.autocrlf=false','-c','core.safecrlf=false','-c','user.name=Kisan Kafe','-c','user.email=zenveragreen@users.noreply.github.com',...args],{...o,env:{GIT_TERMINAL_PROMPT:'0',...o.env}});
const why=e=>{const t=e.err||'';
  if(e instanceof Say)return e.message;
  if(e.code==='ENOENT')return 'Git is not installed on this computer.';
  if(/could not resolve|failed to connect|unable to access|timed out|connection/i.test(t)&&!/40[13]/.test(t))return 'Could not reach GitHub. Check your internet and press Publish again.';
  if(/authentication|could not read|40[13]|denied|permission/i.test(t))return 'GitHub did not accept the sign-in saved on this computer. Sign in to GitHub again, then press Publish.';
  if(e.killed)return 'GitHub took too long to answer. Press Publish again.';
  return 'Publishing did not work. The live website has not changed. Please try again.'};
async function work(){
  const ver=kv.get('ver',0),out=fs.mkdtempSync(path.join(os.tmpdir(),'kk-site-')),index=path.join(out+'.index');
  try{
    job.step='Making the pages';
    await run(process.execPath,['build-github.js'],{env:{DATA_DIR:DIR,SITE_URL:SITE.slice(0,-1),SITE_OUT:out,PUBLISHING:'1'}}).catch(e=>{console.error(e.err);const m=/^PROBLEM (.+)$/m.exec(e.err||'');throw new Say(m?m[1]:'The pages could not be made. The live website has not changed.')});
    job.step='Sending to GitHub';
    if(!fs.existsSync(path.join(GD,'HEAD')))await git(['init','-q','--bare',GD]);
    await git(['fetch','-q','--depth','1',REMOTE,'+refs/heads/gh-pages:refs/heads/live']);
    const env={GIT_INDEX_FILE:index};
    await git(['--work-tree',out,'add','-A','-f',out],{env});
    const tree=await git(['write-tree'],{env}),files=(await git(['diff','--name-status','--no-renames','live',tree])).split('\n').filter(Boolean).map(l=>l.split('\t'));
    if(!files.length){kv.set('pub',{ver,at:kv.get('pub')?.at||Date.now()});job={state:'done',text:'The live website already has your latest changes.'};return}
    const c=await git(['commit-tree',tree,'-p','live','-m','Update the website from the admin panel']);
    await git(['push','-q',REMOTE,c+':refs/heads/gh-pages']);
    kv.set('pub',{ver,at:Date.now()});
    job.step='Waiting for GitHub to show it';
    const f=files.find(f=>f[0]!=='D')||files[0],want=f[0]==='D'?null:fs.readFileSync(path.join(out,f[1]));
    for(const end=Date.now()+EVERY*60;Date.now()<end;){
      try{const r=await fetch(SITE+f[1]+'?v='+Date.now(),{signal:AbortSignal.timeout(1e4)});if(want?r.ok&&Buffer.from(await r.arrayBuffer()).equals(want):r.status===404){job={state:'done',text:'Your changes are live.'};return}}catch{}
      await new Promise(r=>setTimeout(r,EVERY))}
    job={state:'done',text:'Your changes are on GitHub. The live website is taking longer than usual to show them. Look again in a few minutes.'};
  }catch(e){if(!(e instanceof Say))console.error('Publish:',e.err||e.message);job={state:'failed',text:why(e)}}
  finally{fs.rmSync(out,{recursive:true,force:true});fs.rmSync(index,{force:true})}}
const status=()=>{const p=kv.get('pub');return {...job,url:SITE,at:p?.at||0,changed:!p||p.ver!==kv.get('ver',0)}};
const start=()=>{if(job.state!=='busy'){job={state:'busy',step:'Making the pages'};work()}return status()};
module.exports={start,status};
if(require.main===module){start();const t=setInterval(()=>{const s=status();if(s.state!=='busy'){clearInterval(t);console.log(s.text);process.exitCode=s.state==='done'?0:1}},200)}
