// One paired whole-game regression. No decision tuning in this stage.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {isMainThread,parentPort,workerData}=require('node:worker_threads');
const {createHash}=require('node:crypto');
const {fast,read,save,pool}=require('./yami-3b-lab.cjs');
const {play,schedule}=require('./yami-3c-study.cjs');
const list=schedule('mirrors').map(j=>({...j,seed:j.seed-630800+741100}));
const root='stage3d/';
function build(tag){
  const html=fs.readFileSync(tag==='3c'?root+'original/index.html':'index.html','utf8').replace(/\r?\n/g,'\r\n');
  const blob=createHash('sha1').update('blob '+Buffer.byteLength(html)+'\0').update(html).digest('hex');
  if(tag==='3c')assert.equal(blob,'316b79112dc41a3b5e8e190fed5c23e72edfed23');
  else assert.ok(html.includes('Yami 3d'));
  return {blob,plain:fast(html.replace(/\r/g,''))};
}
const path=(tag,i)=>root+tag+'/'+i+'.gz';
function report(){
  const {interval}=require('./yami-3c-report.cjs');
  const [c,d]=['3c','3d'].map(tag=>{
    const {blob}=build(tag);
    return list.map((j,i)=>{
      const r=read(path(tag,i));assert.equal(r.blob,blob);assert.equal(r.rollbacks,0);assert.deepEqual(r.job,j);
      const k=i>=600&&i<1200?'competitor':'master';
      return {...r,win:Number(r.winner!=='draw'&&j.tiers[r.winner==='you'?'human':'ai']===k)};
    });
  });
  const paired=list.map((j,i)=>({seed:j.seed,c:c[i],d:d[i]}));
  return ['M/C','C/Cas','M/Cas'].map((pair,i)=>{
    const a=paired.slice(i*600,i*600+600),total=(k,f)=>a.reduce((n,r)=>n+r[k][f],0);
    const delta=interval(a,r=>r.d.win-r.c.win);
    return [pair,total('c','win'),total('d','win'),interval(a,r=>r.d.win,false).label,delta.label,
      ['c','d'].map(k=>(total(k,'turns')/600).toFixed(2)).join(' → '),
      ['c','d'].map(k=>total(k,'moves')).join(' → '),delta.hi<0?'Fail':'Pass'];
  });
}
if(require.main===module){
  if(isMainThread){
    const tag=process.argv[2];
    if(tag==='report')console.log(JSON.stringify(report()));
    else{
      assert(['3c','3d'].includes(tag));fs.mkdirSync(root+tag,{recursive:true});
      pool(tag,list.map((_,i)=>i).filter(i=>!fs.existsSync(path(tag,i))),Number(process.argv[3]||5),{script:__filename})
        .catch(e=>{console.error(e);process.exit(1)});
    }
  }else{
    const key=workerData.mode,cfg=build(key);
    parentPort.on('message',async i=>{
      try{save(path(key,i),await play(cfg,list[i],i));parentPort.postMessage(1);}
      catch(e){parentPort.postMessage({i,error:e.stack})}
    });
  }
}
module.exports={build,report,list};