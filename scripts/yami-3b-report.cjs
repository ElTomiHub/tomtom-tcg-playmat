// Format the Stage 3b comparisons. Group observations that share an opening
// seed, including different decks, swapped seats and repeated decisions.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {root,id,read,originals}=require('./yami-3b-lab.cjs');
const {features,settings,schedule}=require('./yami-3b-study.cjs');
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
  if(!rows.length)return '—';
  const n=rows.length,m=sum(rows,fn)/n,g=groups(rows,r=>r.seed),k=g.size;
  const se=k<2?0:Math.sqrt(k/(k-1)*sum([...g.values()],rs=>(sum(rs,fn)-m*rs.length)**2))/n;
  const t=critical[k]||(k===100?1.984217:null);
  const val=delta?signed(m):pct(m)+'%';
  if(!t||se<1e-10)return val+' [n/a]';
  const fmt=x=>pct(Math.max(delta?-1:0,Math.min(1,x)));
  return val+' ['+fmt(m-se*t)+', '+fmt(m+se*t)+']';
}
function table(header,rows){
  const row=r=>'| '+r.join(' | ')+' |';
  return [row(header),row(header.map(()=> '---')),...rows.map(row)].join('\n');
}
const band=r=>r.margin<20?'(0, 20)':r.margin<40?'[20, 40)':r.margin<80?'[40, 80)':'80+';
const eligible=r=>!r.same && r.margin>=40 && (r.pattern!=='energy'||!r.special||r.ko);
const won=rs=>sum(rs,r=>r.b-r.a)>0 && sum(rs,r=>r.c-r.a)>0;
function decisions(partial=false){
  const jobs=originals(),out=[];
  for(const [i,job] of jobs.entries()){
    if(partial&&!fs.existsSync(id('ab',i)))continue;
    const ab=read(id('ab',i));
    const literal=partial&&!fs.existsSync(id('lines',i))?[]:read(id('lines',i));
    if(!partial)assert.equal(ab.length,literal.length);
    for(const [j,r] of ab.entries()){
      const c=literal[j];
      if(c){assert.equal(c.i,i);assert.equal(c.j,j);}
      assert.equal(r.i,i);assert.equal(r.j,j);
      assert.equal(r.b-r.a,r.better-r.worse);
      assert.equal(r.firstSeed,100000000+i*20000+j*20);
      out.push({...r,...c,seed:job.seed,deck:job.pair[0]});
    }
  }
  if(!partial)assert.equal(out.length,2209);
  return out;
}
function decisionTables(d){
  const changed=d.filter(r=>!r.same),valid=d.filter(eligible);
  const header=['Subset','Decisions','Seeds','A %','B %','C %','B − A pp [95%]','C − A pp [95%]'];
  function stat(key,rs){
    const rate=x=>pct(sum(rs,r=>r[x])/(rs.length*20));
    return [key,rs.length,groups(rs,r=>r.seed).size,rate('a'),rate('b'),rate('c'),interval(rs,r=>(r.b-r.a)/20),interval(rs,r=>(r.c-r.a)/20)];
  }
  const by=(rs,fn)=>[...groups(rs,fn)].sort(([a],[b])=>a.localeCompare(b)).map(([k,g])=>stat(k,g));
  const types=rs=>by(rs,r=>r.type);
  const selected=[...groups(valid,r=>r.type)].filter(([,rs])=>won(rs)).map(([k])=>k);
  const accepted=valid.filter(r=>selected.includes(r.type));
  return {selected,overview:table(header,[stat('All',d),stat('Same first action',d.filter(r=>r.same)),
    stat('Changed first action',changed),...by(changed,r=>r.tier),...by(changed,r=>r.pattern),
    ...by(changed,band),stat('Iono / Peter non-KO Energy',changed.filter(r=>r.special && !r.ko && r.pattern==='energy')),
    stat('After guard and margin',valid),stat('Retained types',accepted)]),
    types:table(header,types(changed)),eligible:table([...header,'Retain'],types(valid).map(row=>[...row,selected.includes(row[0])?'Yes':'No'])),
    counts:{same:d.length-changed.length,accepted:accepted.length,invalid:sum(d,r=>r.invalid),reused:d.filter(r=>r.reused).length,
      zero:d.filter(r=>!r.random).length,random:sum(d,r=>r.random),draws:sum(d,r=>r.draws),
      better:sum(d,r=>r.better),worse:sum(d,r=>r.worse),covered:new Set(d.map(r=>r.i)).size}};
}
const decks={I:'Iono Fan',D:'4 Seasons Djin',P:'Peter Dragonite',H:'Hisui Legends',Z:'Psy Zoo'};
const readJob=(group,key)=>JSON.parse(fs.readFileSync(root+group+'/'+key+'.json','utf8'));
function paired(group,key){
  const jobs=schedule(group),isDeck=group==='sweep'||group==='regression';
  const a=isDeck?readJob('sweep','open-0'):readJob(group,'baseline'),b=readJob(group,key);
  assert.equal(jobs.length,a.length);assert.equal(a.length,b.length);
  return jobs.map(({pair,style,seed,tiers},i)=>{
    const players=isDeck?[...pair]:[tiers.human,tiers.ai];
    const high=isDeck?'I':players.includes('master')?'master':'competitor';
    const win=x=>Number(x.winner!=='draw' && players[x.winner==='you'?0:1]===high);
    for(const r of [a[i],b[i]]){assert(['draw','codex','you'].includes(r.winner));assert.equal(r.rollbacks,0);}
    const label=isDeck?'Iono':high==='competitor'?'C/Cas':players.includes('casual')?'M/Cas':'M/C';
    return {label,style,seed,deck:decks[pair[0]],a:a[i],b:b[i],x:win(a[i]),y:win(b[i])};
  });
}
const wins=rs=>sum(rs,r=>r.y);
const effect=rs=>interval(rs,r=>r.y-r.x);
function sweepTable(final=true){
  const lines=[];
  for(const k of [...settings,...final?['candidate']:[]]){
    const rs=paired(k==='candidate'?'regression':'sweep',k);
    const old=rs.slice(0,36),fresh=rs.slice(36);
    assert.equal(fresh.length,600);
    lines.push([k,wins(old)+'/36',effect(old),wins(fresh)+'/600',interval(fresh,r=>r.y,false),
      effect(fresh),sum(fresh,r=>r.b.interventions)]);
  }
  return table(['Rule','Original','Δ pp [95%]','Fresh','Iono % [95%]','Δ pp [95%]','Plans'],lines);
}
function ablations(){
  return table(['Competitor change','M/C','M % [95%]','Δ pp [95%]','C/Cas','C % [95%]','Δ pp [95%]'],
    features.map(k=>[k,...[...groups(paired('tiers',k),r=>r.label).values()].flatMap(rs=>{
      assert.equal(rs.length,600);return [wins(rs),interval(rs,r=>r.y,false),effect(rs)];
    })]));
}
function mirrors(){
  const rows=paired('final','candidate');
  const main=[],detail=[];
  for(const [k,rs] of groups(rows,r=>r.label)){
    assert.equal(rs.length,600);
    const total=(side,key)=>sum(rs,r=>r[side][key]);
    const change=f=>f('a')+' → '+f('b');
    const stats=s=>[s.length,sum(s,r=>r.x),wins(s),interval(s,r=>r.y,false),effect(s)];
    main.push([k,...stats(rs),change(x=>(total(x,'turns')/600).toFixed(2)),
      change(x=>total(x,'moves')),change(x=>total(x,'interventions'))]);
    for(const by of ['deck','style'])for(const [name,s] of groups(rs,r=>r[by]))detail.push([k,name,...stats(s)]);
  }
  const shared=['N','Stage 3 W','3b W','3b % [95%]','Δ pp [95%]'];
  return {main:table(['Pair',...shared,'Turns','Energy Switch','Plans'],main),
    detail:table(['Pair','Slice',...shared],detail),draws:rows.filter(r=>r.b.winner==='draw').length};
}
function diagnostics(){
  const {stats}=require('./yami-compare.cjs');
  const {jobs,file,read}=require('./yami-batch.cjs');
  const before='stage3/final',after=root+'master';
  const a=stats(before),b=stats(after);
  const x=jobs().map(j=>{
    const g=read(file(before,j)),h=read(file(after,j));
    const key=Object.keys(a.wins).find(k=>k===j.pair||k===j.pair[1]+j.pair[0]);
    const value=r=>Number(j.pair[r.winner==='you'?0:1]===key[0]);
    return {key,seed:j.seed,x:value(g),y:value(h)};
  });
  const ratio=r=>r?r.unused+'/'+r.drawn+' ('+pct(r.rate)+'%)':'—';
  const profiles=[...new Set([...a.ranked.slice(0,20),...b.ranked.slice(0,20)].map(r=>r.print))];
  const rank=(s,k)=>{const i=s.ranked.findIndex(r=>r.print===k);return i>=0&&i<20?i+1:'—'};
  return {pairs:table(['First deck vs second','Stage 3','3b','Δ pp [95%]'],
    [...groups(x,r=>r.key)].map(([k,rs])=>[decks[k[0]]+' vs '+decks[k[1]],a.wins[k].w+'/36',b.wins[k].w+'/36',effect(rs)])),
    cards:table(['Print','Old #','Old unused','3b #','3b unused'],profiles.map(k=>[k,rank(a,k),ratio(a.ranked.find(r=>r.print===k)),rank(b,k),ratio(b.ranked.find(r=>r.print===k))])),
    metrics:table(['Engine','Games','Mean turns','Decisions','Energy Switch','Forced','Illegal','Resolution flags'],
      [a,b].map((r,i)=>[i?'3b':'Stage 3',r.games,(r.turns/r.games).toFixed(2),r.decisions,r.cards['Energy Switch'],r.forced,r.illegal,r.failures]))};
}
function exportDecisions(rows,selected){
  // One row per decision, no private game or hand data. Include counts of
  // wins gained/lost on paired trials, not just their net difference.
  const cols=['i','j','seed','deck','tier','turn','step','pattern','type','margin','special','ko','same',
    'firstSeed','a','b','c','better','worse','draws','random','followed','reused','invalid','eligible','retained'];
  const lines=[cols.join(',')];
  for(const row of rows){
    const r={...row,reused:!!row.reused,eligible:eligible(row),retained:eligible(row)&&selected.includes(row.type)};
    const values=cols.map(k=>String(r[k]));
    assert.ok(values.every(x=>x!=='undefined'&&!/[,"\n\r]/.test(x)));
    lines.push(values.join(','));
  }
  fs.writeFileSync('docs/yami-stage-3b-decisions.csv',lines.join('\n')+'\n');
}
function all(){
  const d=decisions(),report=decisionTables(d);
  const chosen=fs.readFileSync('index.html','utf8').match(/const aiSupportedLines=new Set\(\[([^\]]*)\]/)[1];
  const expected=[...chosen.matchAll(/'([^']+)'/g)].map(m=>m[1]);
  assert.deepEqual(expected.sort(),report.selected.slice().sort());
  assert(fs.readFileSync('index.html','utf8').includes('const aiPlanMinimumMargin=40;'));
  const data={...report,ablation:ablations(),sweep:sweepTable(),...mirrors(),...diagnostics()};
  fs.writeFileSync(root+'tables.json',JSON.stringify(data,null,2));
  exportDecisions(d,report.selected);
  return data;
}
if(require.main===module)console.log(all().counts);
module.exports={exportDecisions,interval,decisionTables,decisions,ablations,sweepTable,mirrors,diagnostics,all};
