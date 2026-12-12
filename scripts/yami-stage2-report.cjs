// Rebuild Stage 2's measurement tables from parity-checked games and the controlled mirror study.
const assert=require('node:assert/strict');
const {jobs,file,read}=require('./yami-batch.cjs');
const {stats}=require('./yami-compare.cjs');
const {id,read:readRows}=require('./yami-study-batch.cjs');
const mirrors=require('./yami-casual-study.cjs');
const {catalog}=require('./yami-profiles.cjs');
const basics=new Set([...catalog.values()].filter(c=>c.meta.category==='Pokemon' &&
  (c.meta.stage?.toLowerCase()==='basic'||(!c.meta.stage&&!c.meta.evolveFrom))).map(c=>c.name));
const pct=(n,d)=>(100*n/d).toFixed(1)+'%';
const rate=(n,d)=>n+'/'+d+' ('+pct(n,d)+')';
const sum=a=>a.reduce((n,x)=>n+x,0),mean=a=>sum(a)/a.length;
function table(head,rows){
  for(const cells of [head,head.map(()=>'---'),...rows]){
    assert.equal(cells.length,head.length);
    console.log('| '+cells.join(' | ')+' |');
  }
  console.log();
}
function interval(groups,n,paired=false){
  assert.equal(groups.length,n);
  const avg=mean(groups),radius=(n===50?2.010:2.030)*Math.sqrt(sum(groups.map(v=>(v-avg)**2))/(n*(n-1)));
  return [avg-radius,avg+radius].map(v=>(v*100).toFixed(1)+(paired?'':'%')).join(' to ');
}
function change(a,b){
  assert.equal(a.length,b.length);
  const diff=b.map((v,i)=>v-a[i]);
  return (mean(diff)*100).toFixed(1)+' pp ('+interval(diff,a.length,true)+')';
}
function mirrorsReport(){
  const rows=readRows(mirrors.file);
  const byId=new Map(rows.map(g=>[id(g),g]));
  assert.equal(byId.size,rows.length);
  assert.equal(rows.length,3000);
  const builds=['raw','live','shared','stage2'];
  for(const b of builds)for(const j of mirrors.schedule(b)){
    const g=byId.get(id({...j,build:b}));
    assert.ok(g&&['you','codex','draw'].includes(g.winner)&&g.rollbacks===0&&g.turns>0);
  }
  function match(build,tier,other){
    const games=mirrors.schedule(build).filter(j=>[tier,other].every(t=>Object.values(j.tiers).includes(t)))
      .map(j=>byId.get(id({...j,build})));
    const groups=new Map(),win=g=>Number(({you:g.tiers.human,codex:g.tiers.ai})[g.winner]===tier);
    for(const g of games){
      const key=g.pair+g.seed;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(win(g));
    }
    const means=[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>{assert.equal(v.length,6);return mean(v)});
    const wins=sum(games.map(win)),draws=games.filter(g=>g.winner==='draw').length;
    return {means,wins,draws,resets:sum(games.map(g=>g.resets)),turns:mean(games.map(g=>g.turns)).toFixed(2),
      rate:rate(wins,300),ci:interval(means,50)};
  }
  const rowsByTier=[];
  for(const other of ['competitor','master']){
    let baseline;
    for(const b of builds.slice(0,3)){
      const m=match(b,'casual',other);
      baseline??=m;
      rowsByTier.push([other,b,m.rate,m.draws,m.resets,m.turns,m===baseline?'—':change(baseline.means,m.means)]);
    }
  }
  table(['Casual vs','Casual logic','Casual wins','Draws','Resets','Turns','Change vs raw, paired 95% CI'],rowsByTier);
  table(['First tier vs second','1b wins','1b 95% CI','Stage 2 wins','Stage 2 95% CI','Draws before / after','Turns before / after'],
    [['master','competitor'],['competitor','casual'],['master','casual']].map(([a,b])=>{
      const x=match('shared',a,b),y=match('stage2',a,b);
      return [a+' vs '+b,x.rate,x.ci,y.rate,y.ci,x.draws+' / '+y.draws,x.turns+' / '+y.turns];
    }));
}
function details(dir){
  const group=new Map(),supporters={Perrin:0,Arezu:0,Lillie:0},positive={Perrin:0,Arezu:0},next={...positive};
  const held={...positive},unranked={...positive};
  let empty=0,available=0,safety=0,setup=0,wins=0,ranked=0;
  for(const j of jobs()){
    const g=read(file(dir,j)),i=j.pair.indexOf('H'),seat=i===0?'human':'ai';
    if(i>=0){
      const w=Number(['you','codex'][i]===g.winner),key=j.pair+j.seed;
      if(!group.has(key))group.set(key,[]);
      group.get(key).push(w);
      wins+=w;
    }
    for(const t of g.turns)for(const s of t.steps){
      const {options,priority}=s.decisions;
      if(priority.startsWith('Bench safety'))safety++;
      if(priority.startsWith('Setup before prize'))setup++;
      if(s===t.steps.at(-1) && t!==g.turns.at(-1) && ['attack','end_turn'].includes(s.action.type) && !s.board.self.bench.length){
        empty++;
        if(options.some(x=>x.legal && x.kind==='pokemon' && basics.has(x.name)))available++;
      }
      if(i<0||seat!==t.seat)continue;
      const winner=options.find(x=>x.reason==='SELECTED'&&x.kind==='supporter');
      if(!winner)continue;
      if(winner.name in supporters)supporters[winner.name]++;
      if(!winner.name.startsWith("Lillie"))continue;
      supporters.Lillie++;
      if(winner.actualScore!==undefined)ranked++;
      const alt=options.filter(x=>x.legal&&x.kind==='supporter'&&x.name!==winner.name);
      const best=alt.filter(x=>x.actualScore>0).sort((a,b)=>b.actualScore-a.actualScore)[0];
      for(const name of Object.keys(next)){
        const target=alt.find(x=>x.name===name);
        if(!target)continue;
        held[name]++;
        if(target.actualScore===undefined)unranked[name]++;
        if(target.actualScore>0)positive[name]++;
        if(best?.name===name)next[name]++;
      }
    }
  }
  const means=[...group.values()].map(v=>{assert.equal(v.length,3);return mean(v)});
  return {empty,available,setup,safety,supporters,positive,next,held,unranked,wins,means,rankedCount:ranked};
}
function slotsReport(){
  const all=JSON.parse(require('node:fs').readFileSync('stage2/slots.json','utf8'));
  table(['Build','Usual wins','Alternative wins','Gains / losses','Paired change, 95% CI','Lillie / Perrin / Arezu before → alternative'],
    ['before','final'].map(build=>{
      const rows=all.filter(r=>r.build===build),groups=new Map();
      assert.equal(rows.length,108);
      assert.equal(new Set(rows.map(r=>r.index)).size,108);
      for(const r of rows){
        const key=r.pair+r.seed;
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(r);
      }
      const means=k=>[...groups.values()].map(gs=>{assert.equal(gs.length,3);return mean(gs.map(r=>r[k].win))});
      const wins=k=>rate(sum(rows.map(r=>r[k].win)),108);
      const counts=k=>[0,1,2].map(i=>sum(rows.map(r=>r[k].counts[i]))).join(' / ');
      return [build==='before'?'1b':'2',wins('base'),wins('swap'),rows.filter(r=>r.swap.win>r.base.win).length+' / '+
        rows.filter(r=>r.swap.win<r.base.win).length,change(means('base'),means('swap')),counts('base')+' → '+counts('swap')];
    }));
}
function masterReport(){
  const builds=['2A','1','1b','2'];
  const data=['stage2/control','study/old','stage2/before','stage2/final'].map((dir,i)=>{
    const x=stats(dir);
    assert.equal(x.games,216);
    return {...x,winsByPair:x.wins,...details(dir),label:builds[i]};
  });
  const [base,,before,after]=data;
  table(['Build','Hisui wins','Change vs 2A, paired 95% CI','Lillie plays / ranked','Perrin plays / unused','Arezu plays / unused'],
    data.map(x=>{
      const item=n=>{const a=x.ranked.find(o=>o.print.startsWith(n+' '));return x.supporters[n]+' / '+rate(a.unused,a.drawn)};
      return [x.label,rate(x.wins,108),x===base?'—':change(base.means,x.means),x.supporters.Lillie+' / '+x.rankedCount,item('Perrin'),item('Arezu')];
    }));
  table(['Build','Perrin legal / unranked / positive / next','Arezu legal / unranked / positive / next'],data.map(x=>
    [x.label,...['Perrin','Arezu'].map(n=>[x.held[n],x.unranked[n],x.positive[n],x.next[n]].join(' / '))]));
  table(['Build','Games','Turns','Mean turns','Decisions','Empty / Basic available','Safety / setup','Failure / illegal / cap'],
    [before,after].map(x=>[x.label,x.games,x.turns,(x.turns/x.games).toFixed(2),x.decisions,x.empty+' / '+x.available,
      x.safety+' / '+x.setup,[x.failures,x.illegal,x.forced].join(' / ')]));
  table(['First deck vs second',...builds,'2 vs 1b'],Object.entries({
    ZH:'Psy Zoo vs Hisui',HD:'Hisui vs Djin',IP:'Iono vs Peter',DI:'Djin vs Iono',PZ:'Peter vs Psy Zoo',HI:'Hisui vs Iono'
  }).map(([p,n])=>[n,...data.map(x=>rate(x.winsByPair[p].w,36)),((after.winsByPair[p].w-before.winsByPair[p].w)*100/36).toFixed(1)+' pp']));
  const names=new Set([before,after].flatMap(x=>x.ranked.slice(0,20).map(o=>o.print)));
  table(['Card and print','1b rank','1b unused','2 rank','2 unused'],[...names].map(n=>
    [n,...[before,after].flatMap(x=>{const k=x.ranked.findIndex(o=>o.print===n),o=x.ranked[k];return o?[k+1,rate(o.unused,o.drawn)]:['—','—']})]));
}
mirrorsReport();
masterReport();
slotsReport();
