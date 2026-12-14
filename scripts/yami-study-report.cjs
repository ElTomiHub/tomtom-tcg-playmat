// Generate matched tables from the fixed Stage 1b experiment. Run from the project root.
const assert=require('node:assert/strict');
const {read,jobs,id,comparisons}=require('./yami-study-batch.cjs');
const {stats}=require('./yami-compare.cjs');
const pct=(n,d=1)=>(100*n/d).toFixed(1)+'%';
const fmt=(w,n)=>w+'/'+n+' ('+pct(w,n)+')';
const sum=xs=>xs.reduce((s,x)=>s+x,0);
const avg=xs=>sum(xs)/xs.length;
function table(header,rows){
  const line=xs=>'| '+xs.join(' | ')+' |';
  console.log([line(header),line(header.map(()=>'---')),...rows.map(line)].join('\n')+'\n');
}
function load(group){
  const saved=read('study/'+group+'.jsonl'),lookup=new Map(saved.map(j=>[id(j),j]));
  const plan=jobs(group);
  assert.equal(lookup.size,saved.length);
  assert.equal(lookup.size,plan.length);
  return plan.map(j=>{
    const r=lookup.get(id(j));
    assert.ok(r && !r.rollbacks && ['you','codex','draw'].includes(r.winner),id(j));
    return r;
  });
}
const data=load('original').concat(load('revised'));
console.log(data.length+' scheduled games, '+data.filter(g=>g.seed===1).length+' extra trace checks.\n');
const seat=g=>g.winner==='you'?0:g.winner==='codex'?1:-1;
const wins=(gs,d)=>gs.filter(g=>g.pair[seat(g)]===d).length;
const pair=(build,p)=>data.filter(g=>g.build===build&&!g.tiers&&(g.pair===p||g.pair===p[1]+p[0]));
const plays=(gs,d,key)=>sum(gs.map(g=>g.counters[g.pair.indexOf(d)][key]||0));
const builds=['off','A','B','C','ABC','revised'];
table(['Build','Opponent','Iono wins, seeds 1–12','Iono wins, seeds 1–72','Mean turns','Iono / Judge / Ultra Ball plays by Iono Fan'],
  ['P','H'].flatMap(o=>builds.map(b=>{
    const gs=pair(b,'I'+o),first=gs.filter(g=>g.seed<=12);
    assert.equal(gs.length,216);
    return [b,o,fmt(wins(first,'I'),first.length),fmt(wins(gs,'I'),gs.length),avg(gs.map(g=>g.turns)).toFixed(2),
      ['Iono','Judge','Ultra Ball'].map(c=>plays(gs,'I',c)).join(' / ')];
  })));
// Pair by seed and style, then reduce the three styles to one observation per seed.
table(['Opponent','From → to','Wins gained','Wins lost','Net change (pp)','Paired 95% CI (pp)'],
  ['P','H'].flatMap(o=>[['off','B'],['ABC','revised']].map(([a,b])=>{
    const before=pair(a,'I'+o),after=pair(b,'I'+o);
    const deltas=before.map((g,i)=>{
      assert.equal(id({...g,build:b}),id(after[i]));
      return wins([after[i]],'I')-wins([g],'I');
    });
    const means=Array.from({length:72},(_,i)=>avg(deltas.slice(i*3,i*3+3)));
    return [o,a+' → '+b,deltas.filter(x=>x>0).length,deltas.filter(x=>x<0).length,(avg(deltas)*100).toFixed(1),interval(means,72,true)];
  })));
const levels=['t50','revised','t80','t100'];
table(['Threshold','Opponent','Games','Hisui wins','Hisui Ultra Ball','Hisui live / paid','Opponent wins','Opponent Ultra Ball','Opponent live / paid'],
  ['I','D','Z','all'].flatMap(o=>levels.map(b=>{
    const gs=[...(o==='all'?'IDZ':o)].flatMap(c=>pair(b,'H'+c));
    const side=own=>{
      const counts=gs.map(g=>g.counters[own?g.pair.indexOf('H'):1-g.pair.indexOf('H')]);
      const count=k=>sum(counts.map(c=>c[k]||0)),n=count('Ultra Ball');
      return [fmt(gs.filter(g=>seat(g)>=0&&(g.pair[seat(g)]==='H')===own).length,gs.length),n,count('live')+' / '+2*n];
    };
    return [b==='revised'?66:b.slice(1),o,gs.length,...side(true),...side(false)];
  })));
function interval(values,expected=50,diff=false){
  const n=values.length,mean=avg(values);
  assert.equal(n,expected);
  const radius=(expected===50?2.010:1.994)* Math.sqrt(sum(values.map(v=>(v-mean)**2))/(n*(n-1)));
  return [mean-radius,mean+radius].map(v=>diff?(100*v).toFixed(1):pct(v)).join(' to ');
}
function mirror(b,a,c){
  const groups=new Map(),points=[],draws=[];
  for(const g of data){
    if(g.build!==b||!g.tiers||![a,c].every(t=>Object.values(g.tiers).includes(t)))continue;
    const key=g.pair+g.seed;
    if(!groups.has(key))groups.set(key,[]);
    const win=Number([g.tiers.human,g.tiers.ai][seat(g)]===a);
    groups.get(key).push(win);
    points.push(win);
    if(seat(g)<0)draws.push(id(g));
  }
  assert.equal(points.length,300);
  const means=[...groups.values()].map(v=>{assert.equal(v.length,6);return avg(v)});
  return {means,wins:sum(points),draws,formatted:[fmt(sum(points),300),draws.length,interval(means)]};
}
table(['Higher vs lower','Phase 2A wins','Draws','95% CI','Revised wins','Draws','95% CI','Paired difference 95% CI (pp)'],
  comparisons.map(([a,b])=>{
    const x=mirror('off',a,b),y=mirror('revised',a,b);
    return [a+' vs '+b,...x.formatted,...y.formatted,interval(y.means.map((v,i)=>v-x.means[i]),50,true)];
  }));
// Verify the reduced study runner against each full audit where schedules overlap.
const batch=require('./yami-batch.cjs');
for(const [b,dir] of [['ABC','study/old'],['revised','study/after']]){
  for(const key of ['IP','HI',...(b==='revised'?['ZH','HD']:[])]){
    for(const game of pair(b,key).filter(g=>g.seed<=12)){
      const verified=batch.read(batch.file(dir,game));
      assert.equal(verified.winner,game.winner,id(game));
      assert.equal(verified.turns.length,game.turns,id(game));
    }
  }
}
const results=['study/old','study/after'].map(dir=>stats(dir));
for(const r of results)console.log(r.games+' games, '+r.turns+' turns, '+(r.turns/r.games).toFixed(2)+' mean, '+r.failures+' failures, '+r.forced+' cutoffs, '+r.illegal+' illegal.\n');
table(['First deck vs second','Stage 1 wins','Stage 1b wins'],['ZH','HD','IP','DI','PZ','HI'].map(p=>[p,...results.map((r,i)=>{
  const subset=pair(i?'revised':'ABC',p).filter(g=>g.seed<=12);
  if(subset.length)assert.equal(wins(subset,p[0]),r.wins[p].w);
  return fmt(r.wins[p].w,r.wins[p].n);
})]));
const prints=new Set(results.flatMap(r=>r.ranked.slice(0,20).map(c=>c.print)));
table(['Print','Before rank','Unused / drawn','After rank','Unused / drawn'],[...prints].map(p=>[p,...results.flatMap(r=>{
  const i=r.ranked.findIndex(c=>c.print===p),s=r.ranked[i];
  return s?[i+1,fmt(s.unused,s.drawn)]:['—','—'];
})]));
