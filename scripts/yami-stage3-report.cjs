// node scripts/yami-stage3-report.cjs > stage3/tables.md
const fs=require('node:fs'),assert=require('node:assert/strict');
const {mirrors,variants,prepare}=require('./yami-stage3-study.cjs');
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
const load=name=>JSON.parse(fs.readFileSync('stage3/results/'+name+'.json','utf8'));
const output=[];
function table(title,head,rows){
  if(title)output.push('### '+title,'');
  for(const row of [head,head.map(()=>'---'),...rows]){
    assert.equal(row.length,head.length);
    output.push('| '+row.join(' | ')+' |');
  }
  output.push('');
}

const runs={};
for(const name of variants){
  const {blob,games}=load(name);
  assert.equal(blob,prepare(name).blob);
  assert.equal(games.length,1800);
  games.forEach(({pair,style,seed,tiers,winner,rollbacks,turns},i)=>{
    assert.deepEqual({pair,style,seed,tiers},mirrors[i]);
    assert.ok(['you','codex','draw'].includes(winner) && turns>0 && !rollbacks);
  });
  runs[name]=games;
}
const {before,full}=runs;
const moves=(rows,tier)=>sum(rows.map(r=>r.moves.filter(t=>!tier||tier===t).length));
const count=(rows,k)=>sum(rows.flatMap(r=>Object.values(r.timing).map(x=>x[k])));
const has=(r,a,b)=>[a,b].every(t=>Object.values(r.tiers).includes(t));
const win=(r,t)=>({you:r.tiers.human,codex:r.tiers.ai})[r.winner]===t?1:0;
const wins=(rows,t)=>sum(rows.map(r=>win(r,t)));
const turns=rows=>mean(rows.map(r=>r.turns)).toFixed(2);
const title=s=>s[0].toUpperCase()+s.slice(1);
const describe=([a,b])=>title(a)+' vs '+title(b);
const delta=(a,b)=>((a>b?'+':'')+(a-b));
function interval(rows,t,groupByDeck=false){
  const groups=new Map();
  for(const r of rows){
    const id=(groupByDeck?r.pair:'')+r.seed;
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(win(r,t));
  }
  const values=[...groups.values()].map(xs=>{assert.equal(xs.length,rows.length/groups.size);return mean(xs)});
  const n=values.length,m=mean(values);
  assert.ok([20,100].includes(n));
  const error=Math.sqrt(sum(values.map(v=>(v-m)**2))/(n*(n-1)));
  const margin=error?(n===20?2.093024:1.984217)*error:Math.sqrt(Math.log(40)/(2*n));
  return [m-margin,m+margin].map(v=>pct(Math.min(1,Math.max(0,v)),1)).join('–')+(error?'':' †');
}
function line(label,a,b,filter=()=>true){
  const select=r=>has(r,a,b)&&filter(r);
  const x=before.filter(select),y=full.filter(select);
  return [label,fmt(wins(x,a),x.length),interval(x,a),fmt(wins(y,a),y.length),interval(y,a),
    x.filter(r=>r.winner==='draw').length+' / '+y.filter(r=>r.winner==='draw').length,turns(x)+' / '+turns(y)];
}
const cols=['Pair','2.5 wins','95% CI','Stage 3 wins','95% CI','Draws 2.5 / 3','Turns 2.5 / 3'];
table('Seat-swapped mirrors',cols,tiers.map(t=>line(describe(t),...t)));
table('Check using the previous deck and seed clusters',['Pair','2.5 CI','Stage 3 CI'],tiers.map(([a,b])=>
  [describe([a,b]),...[before,full].map(rs=>interval(rs.filter(r=>has(r,a,b)),a,true))]));
for(const [a,b] of tiers)table(describe([a,b]),['Group',...cols.slice(1)],[
  ...Object.entries(decks).map(([key,name])=>line(name,a,b,r=>r.pair[0]===key)),
  ...styles.map(s=>line(title(s),a,b,r=>r.style===s))
]);
table('Stage 3 by deck and style',['Deck','Style',...tiers.map(describe)],Object.entries(decks).flatMap(([key,name])=>
  styles.map(s=>[name,title(s),...tiers.map(([a,b])=>{
    const rows=full.filter(r=>has(r,a,b)&&r.pair[0]===key&&r.style===s);
    assert.equal(rows.length,40);return fmt(wins(rows,a),40)+' · '+interval(rows,a);
  })])));
table('Energy Switch selections',['Tier','2.5','Stage 3','Change'],['master','competitor','casual',null].map(t=>{
  const x=moves(before,t),y=moves(full,t);return [t?title(t):'Total',x,y,delta(y,x)];
}));
const patterns=['energy','search','gust'];
table('Pattern ablation',['Removed','Selected steps','Replayed','Unchanged checks','Changed traces','Energy Switch',...tiers.map(describe)],
  patterns.map(k=>{
    const rows=runs['no-'+k];
    return [title(k),count(full,k),rows.filter(r=>!r.reused).length,rows.filter(r=>r.rechecked).length,
      rows.filter((r,i)=>r.digest!==full[i].digest).length,moves(rows),...tiers.map(([a,b])=>{
        const scores=[full,rows].map(rs=>wins(rs.filter(r=>has(r,a,b)),a));
        return fmt(scores[1],600)+' · '+delta(...scores);
      })];
  }));
table('Planner calls during the Node study',['Tier','Calls','Mean ms','Max ms','Energy','Search','Gust'],['master','competitor'].map(t=>{
  const x=full.map(r=>r.timing[t]).filter(Boolean),n=sum(x.map(s=>s.count));
  return [title(t),n,(sum(x.map(s=>s.sum))/n).toFixed(3),Math.max(...x.map(s=>s.max)).toFixed(2),...patterns.map(k=>sum(x.map(s=>s[k])))];
}));
const a=stats('stage3/before'),b=stats('stage3/final');
table('Master regression batch',['Build','Games','Turns/game','Decisions','Failed resolutions','Illegal','Forced stops','Energy Switch'],
  [a,b].map((r,i)=>[i?'3':'2.5',r.games,(r.turns/r.games).toFixed(2),r.decisions,r.failures,r.illegal,r.forced,r.cards['Energy Switch']||0]));
table('Master matchups',['First deck vs second','2.5 wins','Stage 3 wins','Net wins'],pairs.map(k=>
  [matchName(k),fmt(a.wins[k].w,a.wins[k].n),fmt(b.wins[k].w,b.wins[k].n),delta(b.wins[k].w,a.wins[k].w)]));
const prints=new Set([a,b].flatMap(r=>r.ranked.slice(0,20).map(o=>o.print)));
table('Drawn but unused',['Print','2.5 rank','Unused / seen','Stage 3 rank','Unused / seen'],[...prints].map(print=>
  [print,...[a,b].flatMap(r=>{
    const i=r.ranked.findIndex(o=>o.print===print),c=r.ranked[i];return c?[i+1,fmt(c.unused,c.drawn)]:['—','—'];
  })]));
console.log(output.join('\n'));
