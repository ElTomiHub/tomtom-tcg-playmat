// Implements docs/yami-stage-3c-protocol.md. No production flags or tuning.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {rows}=require('./yami-3c-study.cjs');
const {stats}=require('./yami-compare.cjs');
const root='stage3c/';
const decks={I:'Iono Fan',D:'4 Seasons Djin',P:'Peter Dragonite',H:'Hisui Legends',Z:'Psy Zoo'};
const engines=['s25','s3','s3c'];
const styles=['aggro','balanced','control'];
const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const groups=(rows,fn)=>{
  const out=new Map();
  for(const r of rows){const key=fn(r);if(!out.has(key))out.set(key,[]);out.get(key).push(r)}
  return out;
};
const pct=x=>(100*x).toFixed(1);
const signed=x=>(x>0?'+':'')+pct(x);
const critical=[null,null,12.7062,4.3027,3.1824,2.7764,2.5706,2.4469,2.3646,2.3060,2.2622,
  2.2281,2.2010,2.1788,2.1604,2.1448,2.1315,2.1199,2.1098,2.1009,2.093024];
function interval(rows,fn,delta=true){
  if(!rows.length)return {label:'—'};
  const n=rows.length,m=sum(rows,fn)/n,g=groups(rows,r=>r.seed),k=g.size;
  const se=k<2?0:Math.sqrt(k/(k-1)*sum([...g.values()],rs=>(sum(rs,fn)-m*rs.length)**2))/n;
  const t=critical[k]||(k===100?1.984217:null);
  const val=delta?signed(m):pct(m)+'%';
  if(!t||se<1e-10)return {m,k,label:val+' [n/a]'};
  const fmt=x=>pct(Math.max(delta?-1:0,Math.min(1,x)));
  return {m,k,lo:m-se*t,hi:m+se*t,label:val+' ['+fmt(m-se*t)+', '+fmt(m+se*t)+']'};
}
function table(header,rows){
  const row=r=>'| '+r.join(' | ')+' |';
  return [row(header),row(header.map(()=> '---')),...rows.map(row)].join('\n');
}

const win=(job,winner)=>{
  if(winner==='draw')return 0;
  const tiers=job.tiers;
  if(!tiers)return Number(job.pair[winner==='you'?0:1]==='I');
  const high=Object.values(tiers).includes('master')?'master':'competitor';
  return Number(tiers[winner==='you'?'human':'ai']===high);
};
function panel(name,keys=engines){
  const runs=Object.fromEntries(keys.map(key=>[key,rows(name,key)]));
  return runs[keys[0]].map(({job},i)=>{
    const {seed,pair,style,tiers}=job;
    const label=!tiers?'Iono':!Object.values(tiers).includes('master')?'C/Cas':
      Object.values(tiers).includes('casual')?'M/Cas':'M/C';
    const out={seed,deck:decks[pair[0]],style,label};
    for(const key of keys){
      const r=runs[key][i];assert.deepEqual(r.job,job);
      out[key]={win:win(job,r.winner),moves:r.moves,turns:r.turns,draw:r.winner==='draw'};
    }
    return out;
  });
}
const wins=(rs,k)=>sum(rs,r=>r[k].win);
const diff=(rs,k='s25')=>interval(rs,r=>r.s3c.win-r[k].win);
const count=(rs,k)=>sum(rs,r=>r[k].moves);
const sequence=(rs,fn)=>engines.map(k=>fn(rs,k)).join(' → ');
function whole(m,iono){
  const results=[],cells=[],switches=[],games=[],matchups=[];
  const comparisons=groups(m,r=>r.label);
  for(const [label,g] of comparisons){
    assert.equal(g.length,600);
    const dx=diff(g),passed=dx.hi>=0||g.every(r=>r.s3c.win===r.s25.win);
    results.push([label,sequence(g,wins),interval(g,r=>r.s3c.win,false).label,dx.label,diff(g,'s3').label,
      sequence(g,(rs,k)=>(sum(rs,r=>r[k].turns)/rs.length).toFixed(2)),sequence(g,count),passed?'Pass':'Fail']);
    for(const [deck,rs] of groups(g,r=>r.deck)){
      const styleRows=styles.map(s=>rs.filter(r=>r.style===s));
      for(const ss of styleRows)assert.equal(ss.length,40);
      cells.push([label,deck,...styleRows.map(ss=>sequence(ss,wins)),sequence(rs,wins),diff(rs).label]);
      switches.push([label,deck,...styleRows.map(ss=>sequence(ss,count)),sequence(rs,count)]);
    }
    for(const [style,s] of groups(g,r=>r.style))games.push([label,style,sequence(s,wins),interval(s,r=>r.s3c.win,false).label,diff(s).label]);
  }
  for(const [label,rs] of [...groups(iono,r=>r.style),['All',iono]]){
    matchups.push([label,rs.length,sequence(rs,wins),interval(rs,r=>r.s3c.win,false).label,diff(rs).label,diff(rs,'s3').label,sequence(rs,count)]);
  }
  return {main:table(['Pair','Wins / 600','3c % [95%]','Δ vs 2.5 pp [95%]','Δ vs 3 pp [95%]','Mean turns','Energy Switch','Screen'],results),
    deckStyle:table(['Pair','Deck','Aggro','Balanced','Control','All / 120','Δ vs 2.5 pp [95%]'],cells),
    switches:table(['Pair','Deck','Aggro','Balanced','Control','Total'],switches),
    styles:table(['Pair','Style','Wins / 200','3c % [95%]','Δ vs 2.5 pp [95%]'],games),
    iono:table(['Style','N','Iono wins','3c % [95%]','Δ vs 2.5 pp [95%]','Δ vs 3 pp [95%]','Energy Switch'],matchups),
    moves:sequence(m,count),draws:sequence(m,(rs,k)=>sum(rs,r=>+r[k].draw))};
}
function audit(){
  const a=panel('audit',['s3','s3b','s3c']),keys=['s3','s3b','s3c'];
  assert.equal(count(a,'s3'),267);assert.equal(count(a,'s3b'),175);
  return table(['Deck','3','3b','3c','Lost 3 plays recovered vs 3b','Extra above 3 per opening'],
    [...groups(a,r=>r.deck),['All',a]].map(([d,rs])=>{
      const missing=sum(rs,r=>Math.max(0,r.s3.moves-r.s3b.moves));
      const recovered=sum(rs,r=>Math.max(0,Math.min(r.s3.moves,r.s3c.moves)-r.s3b.moves));
      const extra=sum(rs,r=>Math.max(0,r.s3c.moves-r.s3.moves));
      return [d,...keys.map(k=>count(rs,k)),missing?recovered+'/'+missing:'—',extra];
    }));
}
function decisions(){
  const games=rows('decisions','s3c');
  const all=games.flatMap(({job,ab},i)=>ab.map((r,j)=>{
    assert.equal(r.i,i);assert.equal(r.j,j);
    assert.equal(r.firstSeed,300000000+i*20000+j*20);
    assert.equal(r.b-r.a,r.better-r.worse);
    const transfer=r.type.split('+').includes('transfer');
    assert(transfer||r.ko);assert(!['retreat+attack','bench','evolve'].includes(r.type));
    assert.notEqual(r.tier,'casual');
    return {...r,transfer,family:transfer?'Transfer':'KO only',seed:job.seed,deck:job.pair[0],style:job.style};
  }));
  const d=all.filter(r=>!r.same);
  const header=['Family or slice','N','Seeds','A wins','B wins','A %','B %','B − A pp [95%]','Test'];
  function stat(name,s,test=false){
    const f=interval(s,r=>(r.b-r.a)/20);
    const a=sum(s,r=>r.a),b=sum(s,r=>r.b);
    return [name,s.length,groups(s,r=>r.seed).size,a,b,s.length?pct(a/(s.length*20)):'—',s.length?pct(b/(s.length*20)):'—',
      f.label,test?(f.lo>0?'Pass':'Fail'):'—'];
  }
  const primary=[stat('Transfer',d.filter(r=>r.transfer),true),stat('KO only',d.filter(r=>!r.transfer),true),
    stat('Union',d,true),stat('Same action control',all.filter(r=>r.same))];
  const by=key=>[...groups(d,r=>r[key])].map(([k,rs])=>stat(k,rs));
  const csv=['i','j','seed','firstSeed','deck','style','tier','turn','step','pattern','type','transfer','ko','same','margin','a','b','better','worse','draws','random'];
  fs.writeFileSync('docs/yami-stage-3c-decisions.csv',[csv.join(','),...all.map(r=>csv.map(k=>r[k]).join(','))].join('\n')+'\n');
  return {primary:table(header,primary),detail:table(header,[stat('Transfer with KO',d.filter(r=>r.transfer&&r.ko)),
      stat('Transfer without KO',d.filter(r=>r.transfer&&!r.ko)),...by('type'),...by('deck'),...by('tier'),...by('style')]),
    facts:{games:games.filter(g=>g.ab.length).length,all:all.length,same:all.length-d.length,n:d.length,
      gains:sum(d,r=>r.better),losses:sum(d,r=>r.worse),draws:sum(all,r=>r.draws),fixed:all.filter(r=>!r.random).length}};
}
function parity(){
  const runs=['stage3/final',root+'master'].map(p=>stats(p));
  const ratio=r=>r?r.unused+'/'+r.drawn+' ('+pct(r.rate)+'%)':'—';
  const prints=[...new Set(runs.flatMap(r=>r.ranked.slice(0,20).map(x=>x.print)))];
  const rank=(r,p)=>{const n=r.ranked.findIndex(x=>x.print===p);return n>=0&&n<20?n+1:'—'};
  return {metrics:table(['Build','Games','Decisions','Mean turns','Energy Switch','Forced','Illegal','Resolution failures'],
      runs.map((r,i)=>[i?'3c':'3',r.games,r.decisions,(r.turns/r.games).toFixed(2),r.cards['Energy Switch'],r.forced,r.illegal,r.failures])),
    fixed:table(['First deck vs second','3 wins / 36','3c wins / 36'],Object.keys(runs[0].wins).map(k=>[decks[k[0]]+' vs '+decks[k[1]],...runs.map(s=>s.wins[k].w)])),
    cards:table(['Print','3 rank','3 unused','3c rank','3c unused'],prints.map(p=>[p,...runs.flatMap(s=>[rank(s,p),ratio(s.ranked.find(r=>r.print===p))])]))};
}
function report(){
  const output={...whole(panel('mirrors'),panel('iono')),audit:audit(),...decisions(),...parity()};
  fs.writeFileSync(root+'tables.json',JSON.stringify(output,null,2));
  return output;
}
if(require.main===module)console.log(report().facts);
module.exports={interval,report,whole,panel,decisions,audit};
