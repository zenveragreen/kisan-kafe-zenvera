// Keeps this computer and the live website together. The website is built by GitHub from content/site.json in the
// repository (see .github/workflows/site.yml); the live admin panel changes the same file.
//   pull:    brings changes made in the live panel to this computer
//   publish: the "Publish website" button; pulls first, then sends this computer's changes. Also: node publish.js
// Works only on this computer, with the GitHub sign-in that Git already has here. It keeps its own small Git folder
// in data/site.git, so the project's own Git files are not touched.
const fs=require('fs'),path=require('path'),os=require('os'),{execFile}=require('child_process'),{kv,DIR}=require('./db'),D=require('./site-data');
// zenveragreen-bot@ is the name the GitHub sign-in is saved under on this computer (the account's old username)
const REMOTE=process.env.PUBLISH_REMOTE||'https://zenveragreen-bot@github.com/zenveragreen/kisan-kafe-zenvera.git',SITE=(process.env.PUBLISH_URL||'https://zenveragreen.github.io/kisan-kafe-zenvera').replace(/\/$/,'')+'/',GD=path.join(DIR,'site.git'),UP=path.join(DIR,'uploads');
const EVERY=+process.env.PUBLISH_EVERY||5000,FILE='content/site.json';
let job={state:'idle'},line=Promise.resolve(),pulled=0;
const git=(args,{env,ms=6e4,raw}={})=>new Promise((ok,no)=>execFile('git',['--git-dir',GD,'-c','core.autocrlf=false','-c','core.safecrlf=false','-c','user.name=Kisan Kafe','-c','user.email=zenveragreen@users.noreply.github.com',...args],{cwd:__dirname,env:{...process.env,GIT_TERMINAL_PROMPT:'0',...env},timeout:ms,windowsHide:true,maxBuffer:3e7,encoding:'buffer'},(e,out,err)=>e?no(Object.assign(e,{err:String(err)})):ok(raw?out:String(out).trim())));
const why=e=>{const t=e.err||'';
  if(e.code==='ENOENT')return 'Git is not installed on this computer.';
  if(/could not resolve|failed to connect|unable to access|timed out|connection/i.test(t)&&!/40[13]/.test(t))return 'Could not reach GitHub. Check your internet and press Publish again.';
  if(/authentication|could not read|40[13]|denied|permission/i.test(t))return 'GitHub did not accept the sign-in saved on this computer. Sign in to GitHub again, then press Publish.';
  if(e.killed)return 'GitHub took too long to answer. Press Publish again.';
  return 'Publishing did not work. The live website has not changed. Please try again.'};
// One Git job at a time
const queue=f=>{const r=line.then(f);line=r.catch(()=>{});return r};
async function pullNow(){
  if(!fs.existsSync(path.join(GD,'HEAD')))await git(['init','-q','--bare',GD]);
  await git(['fetch','-q','--depth','1',REMOTE,'+refs/heads/main:refs/heads/live']);
  const have=new Set((await git(['ls-tree','-r','--name-only','live','content/'])).split('\n'));if(!have.has(FILE))return {have,theirs:null};
  const theirs=D.parse(String(await git(['show','live:'+FILE],{raw:true})));
  for(const f of D.uploads(theirs))if(have.has('content/uploads/'+f)&&!fs.existsSync(path.join(UP,f)))fs.writeFileSync(path.join(UP,f),await git(['show','live:content/uploads/'+f],{raw:true}));
  // A store that has never been synced takes over what is live
  const mine=D.exportData(),all=D.merge(kv.get('synced')||mine,mine,theirs);
  if(!D.same(all,mine))D.importData(all);
  kv.set('synced',theirs);return {have,theirs}}
async function send(){
  const index=path.join(os.tmpdir(),'kk-index-'+process.pid),env={GIT_INDEX_FILE:index},tmp=index+'.json';
  try{for(let i=0;;i++){
    const {have,theirs}=await pullNow(),mine=D.exportData(),photos=D.uploads(mine).filter(f=>!have.has('content/uploads/'+f)&&fs.existsSync(path.join(UP,f)));
    if(D.same(mine,theirs)&&!photos.length)return 0;
    fs.rmSync(index,{force:true});await git(['read-tree','live'],{env});
    const add=async(file,name)=>git(['update-index','--add','--cacheinfo','100644,'+await git(['hash-object','-w','--no-filters',file])+','+name],{env});
    fs.writeFileSync(tmp,D.text(mine));await add(tmp,FILE);for(const f of photos)await add(path.join(UP,f),'content/uploads/'+f);
    const c=await git(['commit-tree',await git(['write-tree'],{env}),'-p','live','-m','Update the website from the admin panel']);
    try{await git(['push','-q',REMOTE,c+':refs/heads/main'])}catch(e){if(i<2&&/rejected|fetch first|non-fast-forward/.test(e.err))continue;throw e} // the live panel saved in between
    kv.set('synced',mine);return +await git(['show','-s','--format=%ct',c])}
  }finally{fs.rmSync(index,{force:true});fs.rmSync(tmp,{force:true})}}
async function work(){
  try{
    const at=await queue(send);kv.set('pub',{at:at?Date.now():kv.get('pub')?.at||Date.now()});
    if(!at){job={state:'done',text:'The live website already has your latest changes.'};return}
    job.step='Waiting for GitHub to update the website';
    for(const end=Date.now()+EVERY*72;Date.now()<end;){
      try{const r=await fetch(SITE+'version.json?'+Date.now(),{signal:AbortSignal.timeout(1e4)});if(r.ok&&(await r.json()).at>=at){job={state:'done',text:'Your changes are live.'};return}}catch{}
      await new Promise(r=>setTimeout(r,EVERY))}
    job={state:'done',text:'Your changes are on GitHub. The live website is taking longer than usual to show them. Look again in a few minutes.'};
  }catch(e){console.error('Publish:',e.err||e.message);job={state:'failed',text:why(e)}}}
const status=()=>({...job,url:SITE,at:kv.get('pub')?.at||0,changed:!D.same(D.exportData(),kv.get('synced')||null)});
const start=()=>{if(job.state!=='busy'){job={state:'busy',step:'Sending to GitHub'};work()}return status()};
// In the background, at most once a minute. Without internet nothing happens.
const pull=()=>{if(Date.now()-pulled<6e4||job.state==='busy')return;pulled=Date.now();return queue(pullNow).catch(e=>console.error('Live changes not checked:',(e.err||e.message).split('\n')[0]))};
module.exports={start,status,pull};
if(require.main===module){start();const t=setInterval(()=>{if(job.state!=='busy'){clearInterval(t);console.log(job.text);process.exitCode=job.state==='done'?0:1}},200)}
