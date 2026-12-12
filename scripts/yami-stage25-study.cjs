// Offline experiment. Never loaded by the Hub. Run from the repository root.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {createHash}=require('node:crypto');
const {compile,run}=require('./yami-study.cjs');
const {jobs,read,file}=require('./yami-batch.cjs');
const {jobs:studyJobs}=require('./yami-study-batch.cjs');
const root='stage25',first=252601;
const mirrors=studyJobs('original').filter(j=>j.tiers).map(({build,seed,...j})=>({...j,seed:first+seed-1}));
function source(group){
  const raw=fs.readFileSync(group==='gated'?'index.html':root+'/stage2.html','utf8').replace(/\r?\n/g,'\r\n');
  const blob=createHash('sha1').update('blob '+Buffer.byteLength(raw)+'\0').update(raw).digest('hex');
  if(group!=='gated')assert.equal(blob,'b1e4050bcc91e1a79d3c7b4fe3fe0fdb13bdb6f1');
  return {html:raw.replace(/\r/g,''),blob};
}
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function replaceOnce(src,a,b){
  assert.equal(src.split(a).length,2,a);
  return src.replace(a,()=>b);
}
function safetyEvents(g){
  const events=[];
  for(const t of g.turns)for(const [i,s] of t.steps.entries()){
    if(!s.decisions.priority.startsWith('Bench safety'))continue;
    const {self,foe}=s.board;
    const event={turn:t.turn,step:i+1,seat:t.seat,near:self.bench.length===1,
      prizes:self.prizes,enemy:foe.prizes,kind:s.action.type};
    if(event.kind==='supporter'){
      const choices=s.decisions.options.filter(x=>x.legal&&x.kind==='supporter');
      const chosen=choices.find(x=>x.reason==='SELECTED');
      assert.ok(chosen && choices.every(x=>Number.isFinite(x.estimate)));
      const ranked=choices.filter(x=>x.name!==chosen.name).sort((a,b)=>b.estimate-a.estimate);
      event.alternatives=ranked.filter((x,i)=>ranked.findIndex(c=>c.name===x.name)===i)
        .map(x=>({name:x.name,score:x.estimate,id:x.id}));
      const other=ranked[0];
      Object.assign(event,{name:chosen.name,score:chosen.estimate,other:other?.name,otherScore:other?.estimate});
      if(other && other.estimate>0 && other.estimate>chosen.estimate)event.substitute=other.id;
    }
    events.push(event);
  }
  return events;
}
function prepareSafety(html){
  // Switch off both priority and emergency search targeting. All other Stage 2 code stays on.
  const off=compile(null,replaceOnce(html,'function aiNeedsBench(p) {','function aiNeedsBench(p) { return false;'));
  // Replay each flagged slot independently, keeping the original action prefix.
  const swap=compile(null,replaceOnce(html,'if(safety)return safety;',`
    const test=globalThis.slot;
    if(test && game.turnNumber===test.turn && localAiActionCount===test.step){
      if(safety?.type!=='supporter'||safety.card.name!==test.name)throw Error('Slot mismatch');
      const card=hand.find(c=>c.id===test.substitute);
      if(!card || !canPlayTrainerEffect(card,'codex') || aiSupporterScore(card)!==test.otherScore)
        throw Error('Alternative mismatch');
      test.used=true;
      return {type:'supporter',card};
    }
    if(safety)return safety;`));
  return {off,swap};
}
async function safety(job,base,extra){
  const g=read(file('stage2/final',job)),events=safetyEvents(g);
  assert.ok(g.verified&&!g.error);
  assert.equal(g.winner,base.winner);
  assert.equal(g.turns.length,base.turns);
  const disabled=await run(extra.off,job);
  for(const event of events)for(const alt of event.alternatives||[]){
    const slot={...event,otherScore:alt.score,substitute:alt.id};
    const trial=await run((...args)=>{args.at(-1).slot=slot;return extra.swap(...args)},job);
    assert.ok(slot.used);
    const k=base.trace.findIndex(t=>t[1]===event.turn)+event.step-1;
    assert.equal(base.trace[k][0],event.seat);
    assert.equal(base.trace[k][2].type,'supporter');
    assert.deepEqual(base.trace.slice(0,k),trial.trace.slice(0,k));
    assert.equal(trial.trace[k][2].card,alt.id);
    assert.ok(!trial.trace[k][3].includes(alt.id));
    alt.winner=trial.winner;
    alt.turns=trial.turns;
  }
  return {events,disabledTurns:disabled.turns,disabledWinner:disabled.winner};
}
async function worker(){
  const {group,i,n}=workerData,{html,blob}=source(group),factory=compile(null,html);
  const extra=group==='safety'?prepareSafety(html):null,rows=[];
  const plan=group==='safety'?jobs():mirrors;
  for(let index=i;index<plan.length;index+=n){
    const job=plan[index],r=await run(factory,job);
    const parity=job.seed===(group==='safety'?1:first);
    if(parity){
      const plain=await run(factory,job,false);
      assert.deepEqual(r.trace,plain.trace);
      assert.equal(plain.winner,r.winner);
    }
    const metrics=extra?await safety(job,r,extra):{};
    rows.push({...job,index,blob,parity,winner:r.winner,turns:r.turns,trace:hash(r.trace),
      rollbacks:r.rollbacks,forced:r.trace.filter(t=>t[2].type==='forced_end').length,...metrics});
  }
  parentPort.postMessage(rows);
  parentPort.close();
}
async function batch(group,n){
  assert.ok(['safety','baseline','gated'].includes(group));
  assert.ok(Number.isInteger(n)&&n>0&&n<=32);
  const chunks=await Promise.all(Array.from({length:n},(_,i)=>new Promise((resolve,reject)=>{
    const w=new Worker(__filename,{workerData:{i,n,group}});
    w.on('error',reject);
    w.on('message',resolve);
    w.on('exit',code=>{if(code)reject(Error('Worker exited '+code))});
  })));
  const rows=chunks.flat().sort((a,b)=>a.index-b.index);
  assert.equal(rows.length,group==='safety'?216:900);
  assert.ok(rows.every((r,i)=>r.index===i&&!r.rollbacks));
  fs.writeFileSync(root+'/'+group+'.json',JSON.stringify(rows));
  console.log(group,rows.length,'games,',rows.filter(r=>r.parity).length,'extra parity checks');
}
if(require.main===module){
  (isMainThread?batch(process.argv[2],Number(process.argv[3]||4)):worker()).catch(err=>{console.error(err);process.exit(1)});
}
module.exports={mirrors,first,source,safetyEvents};
