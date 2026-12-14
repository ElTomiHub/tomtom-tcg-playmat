// Offline only. Run in a clean checkout after reading docs/yami-stage-3c-protocol.md.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {isMainThread,parentPort,workerData}=require('node:worker_threads');
const {fast,sub,compare,read,save,digest,pool}=require('./yami-3b-lab.cjs');
const {run}=require('./yami-study.cjs');
const {describe}=require('./yami-playtest.cjs');
const {jobs}=require('./yami-study-batch.cjs');
const root='stage3c/';
const builds={
  s25:['stage3/stage25.html','844ba956705e05e8dc381036b5ca8da303fd5995'],
  s3:['stage3b/original/index.html','069828419b5653a6309cdbb3e455f1d5738d1aec'],
  s3b:[root+'original/index.html','586e9a0c34b4c5f77c14bde16b04c463e3032552'],
  s3c:['index.html']
};
function schedule(panel){
  if(panel==='iono'){
    const rows=[];
    for(let seed=631201;seed<=631300;seed++)for(const style of ['aggro','balanced','control'])
      for(const pair of ['HI','IH'])rows.push({seed,style,pair});
    return rows;
  }
  const start={decisions:630700,mirrors:630800,audit:480800}[panel];
  assert(start);
  return jobs('original').filter(j=>j.tiers).flatMap(({seed,build,...j})=>
    [start+seed,start+10+seed].map(seed=>({...j,seed})));
}
function loadBuild(key){
  const [path,expected]=builds[key];
  const raw=fs.readFileSync(path,'utf8').replace(/\r?\n/g,'\r\n');
  const blob=createHash('sha1').update('blob '+Buffer.byteLength(raw)+'\0').update(raw).digest('hex');
  if(expected)assert.equal(blob,expected);else assert.ok(raw.includes('aiNarrowLine('));
  return {blob,html:raw.replace(/\r/g,'')};
}
const file=(panel,key,i)=>root+panel+'-'+key+'/'+i+'.gz';
function prepare(key,capture){
  const {blob,html}=loadBuild(key);
  const plain=fast(html);
  if(!capture)return {blob,plain};
  assert.equal(key,'s3c');
  let code=sub(html,'return aiPlanTurn(a,profile,history) || a;',
    'const move=aiPlanTurn(a,profile,history);return globalThis.lab.capture(a,move);');
  code=sub(code,'const floor=baseline.value;','const floor=baseline.value;globalThis.lab.floor=floor;');
  code=sub(code,'best={...first,pattern,line,value,','best={...first,pattern,line,value,studyKO:result.ko,');
  return {blob,plain,observed:fast(code)};
}
async function play(cfg,job,i){
  const r=await run(cfg.plain(),job);
  const row={blob:cfg.blob,job,winner:r.winner,turns:r.turns,trace:digest(r.trace),rollbacks:r.rollbacks,
    moves:r.actions.filter(a=>a[2]==='Energy Switch').length};
  if(cfg.observed){
    const lab={mode:'collect',list:[],describe};
    const measured=await run(cfg.observed(lab),job);
    assert.equal(digest(measured.trace),row.trace);
    assert.equal(measured.winner,r.winner);
    row.ab=await compare(cfg.observed,job,i,20,lab.list,300000000);
    for(const x of row.ab){
      assert.ok(x.margin>0 && x.type!=='retreat+attack' && x.pattern!=='search');
      assert.ok(x.type.includes('transfer')||x.ko);
      assert.equal(x.better-x.worse,x.b-x.a);
      assert.equal(x.firstSeed,300000000+i*20000+x.j*20);
      if(x.same)assert.equal(x.a,x.b);
    }
  }
  return row;
}
function rows(panel,key){
  const {blob}=loadBuild(key);
  return schedule(panel).map((job,i)=>{
    const row=read(file(panel,key,i));
    assert.deepEqual(row.job,job);assert.equal(row.blob,blob);assert.equal(row.rollbacks,0);
    assert(['you','codex','draw'].includes(row.winner));
    return row;
  });
}
async function batch(panel,key,n){
  const mode=panel+'-'+key;
  fs.mkdirSync(root+mode,{recursive:true});
  const list=schedule(panel).map((_,i)=>i).filter(i=>!fs.existsSync(file(panel,key,i)));
  await pool(mode,list,n,{script:__filename});
  const all=rows(panel,key);
  console.log(mode,all.length,'games',all.reduce((s,r)=>s+(r.ab?.length||0),0),'decisions');
}
if(require.main===module){
  if(isMainThread){
    const [group='games',workers='6']=process.argv.slice(2);
    (async()=>{
      const panels={controls:[['mirrors','s25'],['mirrors','s3'],['iono','s25'],['iono','s3']],
        decisions:[['decisions','s3c']],games:[['mirrors','s3c'],['iono','s3c'],['audit','s3c']],
        historical:[['audit','s3'],['audit','s3b']]};
      assert(panels[group]);
      for(const [panel,key] of panels[group])await batch(panel,key,Number(workers));
    })().catch(e=>{console.error(e);process.exit(1)});
  }else{
    const [panel,key]=workerData.mode.split('-'),cfg=prepare(key,panel==='decisions'),list=schedule(panel);
    parentPort.on('message',async i=>{
      try{
        const row=await play(cfg,list[i],i);
        save(file(panel,key,i),row);parentPort.postMessage(row.ab?.length||0);
      }catch(e){parentPort.postMessage({i,error:e.stack});}
    });
  }
}
module.exports={schedule,rows,prepare,play,loadBuild};
