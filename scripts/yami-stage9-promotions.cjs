// node scripts/yami-stage9-promotions.cjs [worker count] > paired.json
// One cluster = a new seed with two opposite seats. The only treatment
// difference is the non-Hisui defender's marked override.
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const assert=require('node:assert/strict');
const {game,styles,studyRunner}=require('./yami-stage9.cjs');
const decks='DIPZ', jobs=[];
for (let n=0;n<126;n++) for (let d=0;d<4;d++) {
  jobs.push([0,1].map(s=>game('H',decks[d],926100000+101*(4*n+d),s,styles[n%3],styles[Math.floor(n/3)%3])));
}
const sum=xs=>xs.reduce((a,b)=>a+b,0);
function report(clusters) {
  const rows=clusters.flat(), n=clusters.length;
  const change=r=>r.b.score-r.a.score;
  const delta=sum(rows.map(change))/rows.length;
  const variance=sum(clusters.map(pair=>(sum(pair.map(change))/2-delta)**2))/(n*(n-1));
  const margin=(n===504?1.9647:1.9792)*Math.sqrt(variance);
  const total=key=>sum(rows.map(r=>r.a[key]+r.b[key]));
  return {pairedGames:rows.length,clusters:n,A:sum(rows.map(r=>r.a.score)),B:sum(rows.map(r=>r.b.score)),
    gains:rows.filter(r=>change(r)>0).length,losses:rows.filter(r=>change(r)<0).length,
    delta,ci95:[delta-margin,delta+margin],draws:total('draw'),promotions:total('count'),
    multiple:total('multiple'),nonFirst:total('other'),forced:total('forced'),rollbacks:total('rollbacks')};
}
if (isMainThread) {
  const clusters=[],pool=Array.from({length:Math.min(12,Math.max(1,Number(process.argv[2]||4)))},()=>new Worker(__filename));
  let next=0,finished=0;
  for(const w of pool) {
    function send() {
      if(next===jobs.length) return w.terminate();
      w.postMessage({id:next, pair:jobs[next++]});
    }
    w.on('message',({id,result})=>{
      clusters[id]=result;
      if (++finished===jobs.length) {
        const summary=report(clusters), byDeck={};
        for (const d of decks) byDeck[d]=report(clusters.filter(c=>c[0].deck===d));
        console.error({summary,byDeck});
        console.log(JSON.stringify({summary,byDeck,clusters}));
      } else if (finished%50===0) console.error(finished,'clusters');
      send();
    });
    send();
  }
} else {
  const play=studyRunner();
  parentPort.on('message',async ({id,pair})=>{
    const result=[];
    for(const j of pair) {
      const run=async enabled=>{
        const r=await play(enabled?j:{...j,defender:-1},{realPromotions:true});
        return {score:r.win<0?0.5:Number(r.win===j.defender),draw:Number(r.win<0),signature:r.signature,
          exits:r.exits.length,forced:r.forced,rollbacks:r.rollbacks.length,count:r.promotions.length,
          multiple:r.promotions.filter(p=>p[1]>1).length,other:sum(r.promotions.map(p=>p[2]))};
      };
      const a=await run(false), b=await run(true);
      if (!b.exits) assert.equal(b.signature,a.signature);
      result.push({...j,deck:j.pair[j.defender],a,b});
    }
    parentPort.postMessage({id,result});
  });
}
