// All confidence intervals use opening-game clusters. Read the protocol
// before interpreting any breakdown by card, style, or action type.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {stats}=require('./yami-stage4-report.cjs');
const {games,file,pin,root,setup,extensions}=require('./yami-stage5-collect.cjs');
const {read}=require('./yami-3b-lab.cjs');
function summarize(rows){
  if(!rows.length)return {n:0,k:0,pass:false,label:'n/a'};
  const {n,k,a,b,m,lo,hi,gained,lost,label,reason}=stats(rows);
  return {n,k,a,b,m,lo,hi,gained,lost,label,reason,pass:lo!==null&&lo>0,
    misses:rows.reduce((n,r)=>n+(r.misses||0),0)};
}
const qualifies=x=>x.n>=20&&x.k>=8&&x.pass;
function gather(onlySetup=false){
  pin();
  const out=[],counts={},seen=new Set();
  const prefix=JSON.parse(fs.readFileSync(root+'prefix.json'));
  for(const [i,job] of games.entries()){
    const {panel,pair,style,seed:opening}=job;
    if(onlySetup&&['extension','candy'].includes(panel))continue;
    const batch=read(file('snap',i));assert.deepEqual(batch.job,job);
    assert(batch.snaps.length<1000&&!seen.has(opening));seen.add(opening);
    const count=counts[panel]??={games:0,decisions:0,attacks:0,ends:0,otherKO:0,capped:0,dragonair:0};
    count.games++;count.decisions+=batch.snaps.length;
    for(const key of Object.keys(batch.info))count[key]+=batch.info[key];
    for(const [j,s] of batch.snaps.entries()){
      const id=i*1000+j,r=read(file('ab',id));
      assert.equal(r.i,i);assert.equal(r.j,j);assert.equal(r.trace,batch.digest);
      assert.equal(r.seed,610000000+id*20);
      assert.equal(r.rows.length,s.observations.length);
      const p=s.game.players.codex;
      for(const [z,row] of r.rows.entries()){
        const {card,action,a,b,gain,loss,draw,reason,detail,target,repeated}=row;
        assert.equal(row.id,s.observations[z].id);assert.equal(card,s.observations[z].card);
        assert(row.legal&&reason!=='SELECTED');assert.equal(a,r.rows[0].a);
        assert.equal(b-a,gain-loss);assert(gain+loss<=20&&Math.min(a,b)>=0&&Math.max(a,b)<=20);
        const first=prefix[id+'/'+card];
        if(s.kind){
          assert(first);assert.equal(repeated,20);
          assert.equal(action,s.action);
        }else assert.equal(repeated,0);
        out.push({panel,opening,pair,style,deck:p.deckName,decision:id,firstSeed:r.seed,turn:s.game.turnNumber,
          step:s.count,active:p.active?.name,foe:s.game.players.you.active?.name,
          branch:s.kind==='attack'?(s.ko?'KO attack':'Other attack'):s.kind||panel,
          priority:s.kind?z+1:'',card,print:row.print,action,target,reason,detail,a,b,gain,loss,draw,
          repeated,misses:first?.misses,fromBench:first?.bench,trigger:r.plan?.trigger,
          natural:r.plan?.a?.value,candy:r.plan?.b?.value});
      }
    }
  }
  assert.equal(out.filter(r=>r.priority).length,Object.keys(prefix).length);
  return {out,counts};
}
function by(rows,col,keys=[...new Set(rows.map(x=>x[col]))]){
  return Object.fromEntries(keys.map(k=>[k,summarize(rows.filter(x=>x[col]===k))]));
}
function setupPanel(rows){
  const chosen=rows.filter(r=>r.priority===1);
  const first=chosen.filter((r,i)=>chosen.findIndex(x=>x.opening===r.opening)===i);
  return {primary:summarize(chosen),all:summarize(rows),firstOpening:summarize(first),
    byCard:by(rows,'card',setup),byDeck:by(chosen,'deck'),byStyle:by(chosen,'style'),byAction:by(chosen,'branch')};
}
function analyze(out){
  const panel=k=>out.filter(r=>r.panel===k);
  const discovery=setupPanel(panel('discovery')),validation=setupPanel(panel('validation'));
  const candy=panel('candy').filter(r=>r.trigger);
  const sensitivity=panel('extension').filter((r,i,rows)=>rows.findIndex(s=>s.opening===r.opening&&s.card===r.card&&s.turn===r.turn)===i);
  return {discovery,validation,adopt:qualifies(validation.primary),candy:summarize(candy),
    candyAll:summarize(panel('candy')),extensions:by(panel('extension'),'card',extensions),
    extensionFirstTurn:by(sensitivity,'card',extensions),draws:out.reduce((n,r)=>n+r.draw,0)};
}
function csv(rows){
  const cols=Object.keys(rows[0]);
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  return [cols.join(','),...rows.map(r=>cols.map(k=>quote(r[k])).join(','))].join('\n')+'\n';
}
function run(onlySetup=false){
  const {out,counts}=gather(onlySetup),summary=analyze(out);
  const result={counts,...summary};
  fs.writeFileSync(root+(onlySetup?'setup':'summary')+'.json',JSON.stringify(result,null,2));
  if(!onlySetup)fs.writeFileSync('docs/yami-stage-5-decisions.csv',csv(out));
  console.log(JSON.stringify({adopt:result.adopt,discovery:result.discovery.primary,
    validation:result.validation.primary,extensions:result.extensions,candy:result.candy}));
}
if(require.main===module)run(process.argv.includes('--setup'));
module.exports={summarize,qualifies,gather,setupPanel,analyze,csv};
