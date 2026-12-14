// Recalculate Stage 2.5 results from the pinned Stage 2 and current offline runs.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {mirrors,source,safetyEvents}=require('./yami-stage25-study.cjs');
const {jobs,file,read}=require('./yami-batch.cjs');
const {stats}=require('./yami-compare.cjs');
const decks={H:'Hisui Legends',D:'4 Seasons Djin',I:'Iono Fan',P:'Peter Dragonite',Z:'Psy Zoo'};
const pairs=['ZH','HD','IP','DI','PZ','HI'];
const matchName=k=>decks[k[0]]+' vs '+decks[k[1]];
const tiers=[['master','competitor'],['competitor','casual'],['master','casual']];
const styles=['aggro','balanced','control'];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const mean=xs=>sum(xs)/xs.length;
const pct=(x,n)=>(100*x/n).toFixed(1)+'%';
const fmt=(w,n)=>w+'/'+n+' ('+pct(w,n)+')';
const load=name=>JSON.parse(fs.readFileSync('stage25/'+name+'.json','utf8'));
const output=[];
function table(title,head,rows){
  if(title)output.push('### '+title,'');
  for(const row of [head,head.map(()=>'---'),...rows]){
    assert.equal(row.length,head.length);
    output.push('| '+row.join(' | ')+' |');
  }
  output.push('');
}
// Keep all style observations and both seats from an opening in the same cluster.
function bounds(values){
  const n=values.length,average=mean(values);
  const t={10:2.262157,50:2.009575,72:1.993943}[n];
  assert.ok(t);
  const margin=t*Math.sqrt(sum(values.map(x=>(x-average)**2))/(n*(n-1)));
  return [average-margin,average+margin];
}
function range(xs){
  // A Student interval collapses when all ten swapped pairs split. Use a
  // distribution-free bound on independent cluster means in [0,1] in that case.
  const flat=xs.every(v=>v===xs[0]),radius=Math.sqrt(Math.log(40)/(2*xs.length));
  const limits=flat?[xs[0]-radius,xs[0]+radius]:bounds(xs);
  return limits.map(x=>pct(Math.max(0,Math.min(1,x)),1)).join('–')+(flat?' †':'');
}
const title=s=>s[0].toUpperCase()+s.slice(1);
function cluster(rows,value){
  const groups=new Map();
  for(const r of rows){
    const k=r.pair+r.seed;
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(value(r));
  }
  return [...groups.values()].map(xs=>{assert.equal(xs.length,rows.length/groups.size);return mean(xs)});
}
function mirrorReport(){
  const before=load('baseline'),after=load('gated');
  for(const [group,rows] of [['baseline',before],['gated',after]]){
    assert.equal(rows.length,900);
    const {blob}=source(group);
    rows.forEach((r,i)=>{
      const {tiers,pair,seed,style}=r;
      assert.deepEqual({tiers,pair,seed,style},mirrors[i]);
      assert.equal(r.index,i);
      assert.ok(['you','codex','draw'].includes(r.winner) && r.turns>0 && !r.rollbacks && r.blob===blob);
    });
    assert.equal(rows.filter(r=>r.parity).length,90);
  }
  const byMatch=tiers.map(([a,b])=>{
    const rows=before.filter(r=>[a,b].every(t=>Object.values(r.tiers).includes(t)));
    assert.equal(rows.length,300);
    const win=r=>Number(({you:r.tiers.human,codex:r.tiers.ai})[r.winner]===a);
    const summary=(label,x)=>{
      const y=x.map(r=>after[r.index]);
      const line=games=>[fmt(sum(games.map(win)),games.length),range(cluster(games,win))];
      const draws=games=>games.filter(r=>r.winner==='draw').length;
      const turns=games=>mean(games.map(r=>r.turns)).toFixed(2);
      return [label,...line(x),...line(y),draws(x)+' / '+draws(y),turns(x)+' / '+turns(y)];
    };
    return {a,b,rows,win,summary,name:title(a)+' vs '+title(b)};
  });
  const cols=['Group','Stage 2 wins','95% CI','Stage 2.5 wins','95% CI','Draws 2 / 2.5','Turns 2 / 2.5'];
  table('Pooled mirrors',cols,byMatch.map(({name,rows,summary})=>summary(name,rows)));
  table('Across both opponents',['Tier','Stage 2 wins','Stage 2.5 wins'],['master','competitor','casual'].map(t=>{
    const wins=rows=>fmt(rows.filter(g=>({you:g.tiers.human,codex:g.tiers.ai})[g.winner]===t).length,600);
    return [title(t),wins(before),wins(after)];
  }));
  table('Matched changes',['First tier vs second','Changed traces','Gained wins','Lost wins','Paired change in pp','95% CI in pp'],byMatch.map(({name,rows,win})=>{
    const diff=r=>win(after[r.index])-win(r),changes=cluster(rows,diff);
    return [name,rows.filter(r=>r.trace!==after[r.index].trace).length,rows.filter(r=>diff(r)>0).length,rows.filter(r=>diff(r)<0).length,
      (mean(changes)*100).toFixed(1),bounds(changes).map(x=>(100*x).toFixed(1)).join(' to ')];
  }));
  for(const {name,rows,summary} of byMatch){
    table(name+' by deck and style',cols,[
      ...Object.entries(decks).map(([key,deck])=>summary(deck,rows.filter(r=>r.pair===key+key))),
      ...styles.map(s=>summary(title(s),rows.filter(r=>r.style===s)))]);
  }
  for(const {name,rows,summary} of byMatch){
    table(name+' by deck within each style',cols,Object.entries(decks).flatMap(([key,deck])=>styles.map(s=>
      summary(deck+' · '+title(s),rows.filter(r=>r.style===s&&r.pair===key+key)))));
  }
  output.push('Mirror action caps in Stage 2 and Stage 2.5 were '+sum(before.map(r=>r.forced))+' and '+sum(after.map(r=>r.forced))+'.','');
}
function safetyReport(){
  const games=load('safety'),plan=jobs(),base=source('safety').blob,events=[];
  const totals={ahead:0,tied:0,behind:0};
  const status=(own,foe)=>own<foe?'ahead':own===foe?'tied':'behind';
  assert.equal(games.length,216);
  for(const [i,r] of games.entries()){
    const g=read(file('stage2/final',plan[i]));
    assert.ok(g.verified&&r.blob===base&&!r.rollbacks&&r.index===i&&r.turns===g.turns.length&&r.winner===g.winner);
    assert.deepEqual(plan[i],{pair:r.pair,seed:r.seed,style:r.style});
    assert.equal(safetyEvents(g).length,r.events.length);
    for(const t of g.turns)for(const {board:{self,foe}} of t.steps)totals[status(self.prizes,foe.prizes)]++;
    for(const e of r.events){
      const seat=e.seat==='human'?'you':'codex';
      const alts=e.alternatives||[];
      const diff=a=>Number(a.winner===seat)-Number(r.winner===seat);
      const better=alts.length>0 && alts[0].score>0 && alts[0].score>e.score;
      events.push({...e,lead:status(e.prizes,e.enemy),id:i+'-'+e.turn,alts:alts.length,better,
        gain:better&&diff(alts[0])>0,loss:better&&diff(alts[0])<0,possible:alts.some(a=>diff(a)>0),
        risk:alts.some(a=>diff(a)<0)});
    }
  }
  const lengthDiff=r=>r.turns-r.disabledTurns;
  const main=cluster(games,lengthDiff);
  output.push('Mean extra turns with safety on were '+mean(main).toFixed(3)+' with a paired 95% interval of '+bounds(main).map(n=>n.toFixed(2)).join(' to ')+'.','');
  table('Bench protection in the Stage 2 engine',['First deck vs second','Mean turns off','Mean turns on','Longer / shorter','Changed winners','Safety actions','Ahead','Supporters'],
    [...pairs,'All'].map(k=>{
      const g=games.filter(r=>k==='All'||r.pair===k||r.pair===k[1]+k[0]);
      const e=g.flatMap(r=>r.events);
      return [k==='All'?k:matchName(k),mean(g.map(r=>r.disabledTurns)).toFixed(2),mean(g.map(r=>r.turns)).toFixed(2),
        g.filter(r=>lengthDiff(r)>0).length+' / '+g.filter(r=>lengthDiff(r)<0).length,g.filter(r=>r.winner!==r.disabledWinner).length,
        e.length,e.filter(r=>r.prizes<r.enemy).length,e.filter(r=>r.kind==='supporter').length];
    }));
  const labels=['ahead','tied','behind','all'];
  table('Prize position at the decision',['Prizes','Safety / all decisions','Empty / one backup','Distinct turns','Supporters','Other legal Supporter','Higher positive score'],
    labels.map(k=>{
      const es=events.filter(r=>k==='all'||r.lead===k);
      const count=prop=>es.filter(r=>r[prop]).length;
      return [k,fmt(es.length,k==='all'?sum(Object.values(totals)):totals[k]),(es.length-count('near'))+' / '+count('near'),new Set(es.map(r=>r.id)).size,
        es.filter(e=>e.kind==='supporter').length,count('alts'),count('better')];
    }));
  table('Single-decision substitutions',['Prizes','Other plays tried','Highest scored gains / losses / same','Any winning replacement','Any losing replacement'],
    labels.map(k=>{
      const es=events.filter(r=>k==='all'||r.lead===k);
      const count=prop=>es.filter(r=>r[prop]).length;
      return [k,sum(es.map(e=>e.alts)),count('gain')+' / '+count('loss')+' / '+(count('better')-count('gain')-count('loss')),count('possible'),count('risk')];
    }));
}
function masterReport(){
  const dirs=['stage2/final','stage25/master'],[a,b]=dirs.map(d=>stats(d));
  const same=jobs().filter(j=>JSON.stringify(read(file(dirs[0],j)))===JSON.stringify(read(file(dirs[1],j)))).length;
  output.push(same+' of 216 full Master game records matched.','');
  table('Master regression',['Build','Turns','Mean turns','Decisions','Failures','Illegal','Action caps'],[a,b].map((x,i)=>
    [i?'2.5':'2',x.turns,(x.turns/x.games).toFixed(2),x.decisions,x.failures,x.illegal,x.forced]));
  table('Master win rates for the first deck',['Pair','Stage 2','Stage 2.5'],pairs.map(k=>[matchName(k),...[a,b].map(x=>fmt(x.wins[k].w,x.wins[k].n))]));
  const names=new Set([a,b].flatMap(x=>x.ranked.slice(0,20).map(o=>o.print)));
  table('Drawn but unused in the Master batch',['Print','Stage 2 rank','Unused / seen','Stage 2.5 rank','Unused / seen'],[...names].map(n=>[n,...[a,b].flatMap(x=>{
    const i=x.ranked.findIndex(o=>o.print===n),o=x.ranked[i];return o?[i+1,fmt(o.unused,o.drawn)]:['—','—'];
  })]));
}
const parts={safety:safetyReport,mirrors:mirrorReport,master:masterReport};
for(const [key,render] of Object.entries(parts))if(!process.argv[2]||process.argv[2]===key)render();
console.log(output.join('\n'));
