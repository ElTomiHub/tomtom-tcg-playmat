// Compare two sets of paired, parity-verified runs. Always keep the original Phase 2A
// fixtures separate from the saved deck snapshot so list edits cannot look like AI gains.
const {jobs,duels,file,read}=require('./yami-batch.cjs');
const {summary}=require('./yami-summary.cjs');
const pairs=['ZH','HD','IP','DI','PZ','HI'];
function stats(dir,mixed=false){
  const wins={},rates={},ultra={},cards={},loose={},out={games:0,turns:0,decisions:0,failures:0,forced:0,illegal:0};
  function add(group,key,won){
    const r=group[key]??={n:0,w:0};
    r.n++;r.w+=Number(won);
  }
  for(const j of mixed?duels():jobs()){
    const g=read(file(dir,j));
    if(!g.verified||g.error||!g.winner||g.seed!==j.seed||g.style!==j.style||g.pair!==j.pair||
      JSON.stringify(g.tiers)!==JSON.stringify(j.tiers))throw Error('Unverified or mismatched game '+file(dir,j));
    const winner=g.winner==='you'?0:1;
    const pair=pairs.find(k=>k===g.pair||k===g.pair[1]+g.pair[0]);
    add(wins,pair,g.pair[winner]===pair[0]);
    if(mixed){
      const tiers=[j.tiers.human,j.tiers.ai];
      tiers.forEach((tier,i)=>add(rates,tier,i===winner));
      const match=['master','competitor','casual'].filter(t=>tiers.includes(t));
      add(rates,match.join('/'),tiers[winner]===match[0]);
    }
    out.games++;out.turns+=g.turns.length;
    for(const t of g.turns)for(const s of t.steps){
      const deck=j.pair[t.seat==='human'?0:1];
      out.decisions++;
      if(s.action.type==='forced_end')out.forced++;
      for(const x of s.decisions.options){
        if(x.reason==='RESOLUTION_FAILED')out.failures++;
        if(x.reason==='SELECTED'&&!x.legal)out.illegal++;
        if(x.reason==='SELECTED')cards[x.name]=(cards[x.name]||0)+1;
        if(x.name!=='Ultra Ball')continue;
        const z=ultra[deck]??={played:0,gated:0,short:0,below100:0};
        if(x.reason==='SELECTED'){
          z.played++;
          if(x.searchMax<100)z.below100++;
        }
        if(x.reason==='GATED'){
          z.gated++;
          if(s.board.self.bench.length<=1){
            z.short++;
            if(deck==='H')loose[x.searchMax]=(loose[x.searchMax]||0)+1;
          }
        }
      }
    }
  }
  const ranked=mixed?[]:summary(dir,12).ranked;
  return {...out,wins,rates,ultra,loose,cards,ranked};
}
const pct=(n,d)=>(n*100/d).toFixed(1)+'%';
const format=r=>r.w+'/'+r.n+' ('+pct(r.w,r.n)+')';
function row(list){return '| '+list.join(' | ')+' |';}
function comparison(before,after){
  const lines=[];
  for(const key of ['actual','legacy','tiers']){
    const a=before[key],b=after[key];
    lines.push(row([key,a.games,a.turns,b.turns,(a.turns/a.games).toFixed(2),(b.turns/b.games).toFixed(2),
      ((b.turns-a.turns)/a.games).toFixed(2),a.failures,b.failures]));
  }
  lines.push('','### Master win rates for the first deck in each pair','',
    row(['Pair','Synced before','Synced after','Phase 2A lists before','Phase 2A lists after']),row(Array(5).fill('---')));
  for(const pair of pairs)lines.push(row([pair,...['actual','legacy'].flatMap(k=>[before,after].map(r=>format(r[k].wins[pair])))]));
  lines.push('','### Head-to-head results on synced lists','',
    row(['Tier or matchup','Before','After']),row(Array(3).fill('---')));
  for(const name of ['master','competitor','casual','master/competitor','competitor/casual','master/casual'])
    lines.push(row([name,...[before,after].map(r=>format(r.tiers.rates[name]))]));
  for(const k of ['actual','legacy']){
    const a=before[k].ranked,b=after[k].ranked;
    const prints=new Set([...a.slice(0,20),...b.slice(0,20)].map(x=>x.print));
    lines.push('','### '+(k==='actual'?'Synced decks':'Phase 2A lists')+' • top 20 before and after','',
      row(['Print','Rank before','Unused / drawn before','Rank after','Unused / drawn after']),row(Array(5).fill('---')));
    for(const print of prints)lines.push(row([print,...[a,b].flatMap(list=>{
      const i=list.findIndex(x=>x.print===print),r=list[i];
      return r?[i+1,r.unused+'/'+r.drawn+' ('+pct(r.unused,r.drawn)+')']:['—','—'];
    })]));
  }
  return lines.join('\n');
}
if(require.main===module){
  const fs=require('node:fs');
  if(process.argv[2]==='compare'){
    const [a,b]=process.argv.slice(3).map(p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'')));
    console.log(comparison(a,b));
  }else{
    const [actual,legacy,tiers]=process.argv.slice(2);
    console.log(JSON.stringify({actual:stats(actual),legacy:stats(legacy),tiers:stats(tiers,true)},null,2));
  }
}
module.exports={stats,comparison};
