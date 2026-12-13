// One opening seed is one independent cluster. Repeated decisions and their
// 20 matched continuations never increase the degrees of freedom.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {read}=require('./yami-3b-lab.cjs');
const {file,cards,games,root}=require('./yami-stage4-collect.cjs');
const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const pct=v=>(100*v).toFixed(1),signed=v=>(v>0?'+':'')+pct(v);
function group(rows,key){
  const m=new Map();
  for(const row of rows){const x=key(row);if(!m.has(x))m.set(x,[]);m.get(x).push(row);}
  return m;
}
// Student t using t = sqrt(df) tan(theta). The remaining density is
// proportional to cos(theta)^(df-1). Integrate by parts, then bisect.
function critical(df){
  assert(Number.isInteger(df)&&df>0);
  const area=theta=>{
    let a=theta,b=Math.sin(theta),power=Math.cos(theta);
    if(df===1)return a;
    for(let i=2;i<df;i++){
      [a,b]=[b,((i-1)*a+Math.sin(theta)*power)/i];
      power*=Math.cos(theta);
    }
    return b;
  };
  let l=0,h=Math.PI/2;const target=.95*area(h);
  for(let i=0;i<55;i++){const mid=(l+h)/2;if(area(mid)<target)l=mid;else h=mid;}
  return Math.sqrt(df)*Math.tan((l+h)/2);
}
function stats(rows){
  assert(rows.length);
  const n=rows.length,a=sum(rows,r=>r.a),b=sum(rows,r=>r.b),m=(b-a)/(20*n);
  const clusters=group(rows,r=>r.opening),k=clusters.size;
  const squares=sum([...clusters.values()],rs=>(sum(rs,r=>(r.b-r.a)/20)-m*rs.length)**2);
  const se=k>1?Math.sqrt(k/(k-1)*squares)/n:0;
  const width=se>1e-12?critical(k-1)*se:null;
  const lo=width===null?null:m-width,hi=width===null?null:m+width;
  const result=n<20||k<8?'Untestable':m<=0?'Justified hold':lo!==null&&lo>0?'Likely miss':'Inconclusive';
  const counts=[...group(rows,r=>r.reason)].map(([key,rs])=>[key,rs.length]).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  return {n,k,a,b,m,lo,hi,result,counts,reason:counts[0].join(' × '),
    gained:sum(rows,r=>r.gain),lost:sum(rows,r=>r.loss),
    label:signed(m)+(width===null?' [n/a]':' ['+pct(lo)+', '+pct(hi)+']')};
}
function table(header,rows){
  return [header,header.map(()=> '---'),...rows].map(r=>'| '+r.join(' | ')+' |').join('\n');
}
function gather(){
  const all=[],counts=new Map(cards.map(k=>[k,{selected:0,illegal:0,unused:0}]));
  let snaps=0;
  assert.equal(new Set(games.map(g=>g.seed)).size,games.length);
  for(const [i,job] of games.entries()){
    const batch=read(file('snap',i));assert.deepEqual(batch.job,job);
    for(const o of batch.observations){
      const count=counts.get(o.card);
      if(o.reason==='SELECTED')count.selected++;else if(o.legal)count.unused++;else count.illegal++;
    }
    for(const [j,s] of batch.snaps.entries()){
      const id=i*1000+j,row=read(file('ab',id));
      assert.equal(row.seed,400000000+id*20);assert.equal(row.trace,batch.digest);
      assert.equal(row.i,i);assert.equal(row.j,j);assert.equal(row.turn,s.game.turnNumber);
      assert.equal(row.count,s.count);assert.equal(row.deck,s.game.players.codex.deckName);
      assert.equal(row.result.length,s.observations.length);snaps++;
      for(const [z,o] of row.result.entries()){
        for(const key of ['card','id','print','reason','legal'])assert.equal(o[key],s.observations[z][key]);
        assert(o.reason!=='SELECTED'&&o.legal);assert(o.action&&o.target);
        assert.equal(o.a,row.result[0].a);assert.equal(o.b-o.a,o.gain-o.loss);
        assert(o.gain+o.loss<=20&&o.a>=0&&o.a<=20&&o.b>=0&&o.b<=20);
        if(o.card==='Super Rod')assert.notEqual(o.target,'resolver');
        all.push({opening:job.seed,pair:job.pair,style:job.style,deck:row.deck,turn:row.turn,step:row.count,
          decision:id,firstSeed:row.seed,...o});
      }
    }
  }
  for(const k of cards)assert.equal(counts.get(k).unused,all.filter(o=>o.card===k).length);
  return {all,counts,snaps};
}
function csv(rows){
  const columns='opening pair style deck turn step decision firstSeed card print reason detail action target a b gain loss draw random'.split(' ');
  const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"';
  return [columns.join(','),...rows.map(r=>columns.map(f=>quote(r[f])).join(','))].join('\n')+'\n';
}
function report(){
  const {all,counts,snaps}=gather();
  const primary=[],coverage=[],details=[],byCard={};
  for(const card of cards){
    const rows=all.filter(x=>x.card===card),s=stats(rows),count=counts.get(card);
    byCard[card]=s;
    const row=(key,x)=>[key,x.n,x.k,x.a,x.b,x.gained+'/'+x.lost,x.label,x.reason];
    primary.push([...row(card,s),s.result]);
    coverage.push([card,count.selected,count.unused,count.illegal,s.counts.map(p=>p.join(' × ')).join(', ')]);
    for(const [deck,rs] of group(rows,x=>x.deck))details.push(row(deck+' · '+card,stats(rs)));
  }
  const header=['Card','Spots','Games','A wins','B wins','Gains/losses','B − A, pp [95% CI]','Top reason'];
  const summary={snaps,cardDecisions:all.length,pairs:20*all.length,continuations:20*(snaps+all.length),
    draws:sum(all,r=>r.draw),noRandom:20*all.length-sum(all,r=>r.random),byCard,
    primary:table([...header,'Assessment'],primary),coverage:table(['Card','Chosen','Legal hold','Illegal','Non-play counts when legal'],coverage),
    details:table(header,details)};
  fs.writeFileSync(root+'summary.json',JSON.stringify(summary,null,2));
  fs.writeFileSync('docs/yami-stage-4-decisions.csv',csv(all));
  console.log(summary.primary);
  return summary;
}
if(require.main===module)report();
module.exports={stats,critical,report,gather,csv};
