// Private inputs in order HI HP DI DH. Only aggregate results leave the machine.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {source,sub,instance}=require('./yami-3b-lab.cjs');
const {restore}=require('./yami-replay.cjs'),{instrument}=require('./yami-audit.cjs');
const {factory,rollout}=require('./yami-stage4-trials.cjs');
const {observer}=require('./yami-playtest.cjs');
const {seededRandom}=require('../tests/integration-harness.cjs');
const {name}=require('./yami-stage4-collect.cjs');
const scope={
  HI:['Clavel','Ultra Ball','Electric Generator',"Iono's Voltorb"],
  HP:['Mega Dragonite ex','Rare Candy','Tatsugiri','Pokémon Catcher'],DI:[],DH:[]
};
// Zero-based pre-action positions. Use the replay after each undone move.
const positions={
  HI:{69:'Levincia',77:'Thunderous Bolt',91:'Electrical Streamer',96:'Chain Bolt',105:'Chain Bolt',
    112:'Electrical Streamer',113:'Thunderous Bolt'},
  HP:{15:'Nemona',36:'Evolutionary Guidance',45:'Lightning Energy',54:'Lucky Ice Pop',64:'Dragonair',
    75:'Wing Attack',84:'Water Energy',95:'Water Energy',104:'Water Energy',113:'Tatsugiri',123:'Outrage'},
  DI:{100:'Energy Switch',101:'Chain Bolt'},DH:{120:'Leftovers'}
};
const label=a=>a.card?.name||a.abilityName||a.name||a.type;
function inspect(r,ev,wanted){
  const audit=instrument(r),q=audit.before(ev('('+observer.toString()+')()').observe());
  const act=r.api.aiAction(),result=audit.after(q,act,null);
  const hand=r.api.state().players.codex.hand;
  return {move:label(act),priority:result.priority,cards:hand.filter(c=>wanted.includes(name(c))).map(c=>{
    const entry=result.options.find(x=>x.id===c.id);
    return {card:name(c),id:c.id,reason:entry.reason,legal:entry.legal,detail:entry.detail};
  })};
}
function sample(game,known,seed){
  const g=structuredClone(game),rand=seededRandom(seed);
  for(const side of ['you','codex']){
    const p=g.players[side],fixed=p.prizes.slice(0,known[side]);
    const pool=[...p.deck,...p.prizes.slice(fixed.length)];
    for(let j=pool.length-1;j>0;j--){const k=Math.floor(rand()*(j+1));[pool[j],pool[k]]=[pool[k],pool[j]];}
    p.deck=pool.splice(0,p.deck.length);p.prizes=fixed.concat(pool);
  }
  return g;
}
async function analyze(make,pair,record,index,first,seq){
  const seed=550000000+seq*100, {r,g,ev,s,warnings}=restore(record,index,seed,pair);
  assert(!warnings.some(x=>x.startsWith('Outside profile')));
  assert(record.steps[index+1].messages.some(m=>m.includes(first)),pair+' #'+index+' recorded action');
  const earlier=record.steps.slice(0,index).filter(x=>x.turnNumber===s.turnNumber&&x.turn==='codex');
  if(earlier.concat(s).some(x=>x.messages.some(m=>m.includes('Yami used Levincia'))))g.stadiumUsage.codex=s.turnNumber;
  const known=Object.fromEntries(['you','codex'].map(side=>[side,warnings.filter(x=>x.startsWith(side+' prize inferred')).length]));
  const observed=inspect(r,ev,scope[pair]);
  const bog=g.stadium?.card.name==='Gapejaw Bog'&&pair==='HI';
  const out={pair,index,turn:g.turnNumber,first,seed,stadium:g.stadium?.card.name,known,...observed,arms:[]};
  if(bog){
    const stadium=g.stadium;
    try{g.stadium=null;out.withoutBog=label(r.api.aiAction());}finally{g.stadium=stadium;}
  }
  const job={seed,pair,style:record.yamiStyle};
  const unused=observed.cards.filter(x=>x.legal&&x.card!==first);
  if(!unused.length)return out;
  // Match the recorded first move even when a reconstructed planner would
  // select a different setup action. Both arms resume ordinary 3d afterwards.
  const h=instance(make,job);
  for(const silent of bog?[false,true]:[false]){
    const rows=unused.map(x=>({card:x.card,id:x.id,wins:0,gain:0,loss:0,damage:0}));
    const panel={silent,a:0,selectors:{},rows};
    for(let n=0;n<20;n++){
      const round=seed+n,game=sample(g,known,round);
      if(silent)game.stadium.silent=true;
      const snap={game,history:null,count:earlier.length+1};
      h.lab.recorded=(move,p)=>{
        panel.selectors[label(move)]=(panel.selectors[label(move)]||0)+1;
        if(first==='Electrical Streamer'){
          const target=index===91?p.bench.find(c=>c.name==="Iono's Voltorb"):p.active;
          return {type:'ability',pokemon:p.active,abilityName:first,targetId:target.id};
        }
        assert.equal(label(move),first,pair+' #'+index);
        return move;
      };
      const a=await rollout(h,snap,round+40);
      assert.equal(a.action,first);
      assert(a.log.length>0);
      panel.a+=a.won;
      for(const row of rows){
        const b=await rollout(h,snap,round+40,row);
        row.wins+=b.won;row.gain+=+(b.won>a.won);row.loss+=+(b.won<a.won);
        row.damage+=b.log.filter(x=>x.includes('Gapejaw Bog placed')).length;
        if(!n)row.target=b.target;
      }
    }
    out.arms.push(panel);
  }
  return out;
}
async function run(input){
  const html=sub(source('index.html'),"&& bog?.type==='damage_hand_bench'","&& !game.stadium?.silent && bog?.type==='damage_hand_bench'");
  const make=factory(html);
  fs.mkdirSync('stage4',{recursive:true});
  const results=[];
  for(const [i,pair] of Object.keys(positions).entries()){
    const record=JSON.parse(fs.readFileSync(input[i],'utf8').replace(/^\uFEFF/,''));
    assert.equal(record.buildLabel,'Yami 3c');assert.equal(record.commitHash.slice(0,7),'ae24725');
    assert.equal(record.yamiDifficulty,'master');
    for(const [key,move] of Object.entries(positions[pair])){
      const index=Number(key),seq=results.length,file='stage4/record-'+pair+index+'.json';
      const item=await analyze(make,pair,record,index,move,seq);
      console.log(pair,index,item.move,item.arms.length);
      fs.writeFileSync(file,JSON.stringify(item));results.push(item);
    }
  }
  fs.writeFileSync('stage4/recordings.json',JSON.stringify(results,null,2));
}
if(require.main===module)run(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1});
module.exports={positions,sample,analyze};
