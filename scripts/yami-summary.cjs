const {jobs,file,read}=require('./yami-batch.cjs');
const {profiles,phase2a}=require('./yami-profiles.cjs');
const reasons=['ILLEGAL','NOT_GENERATED','NO_RULE','GATED','SCORED_LOW','OUTRANKED','RESOLUTION_FAILED','SELECTED'];
function tally(obj,name){obj[name]=(obj[name]||0)+1;}
function row(obj,name){return obj[name]??={};}
function top(counts){return Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]?.[0]||'—';}
function summary(dir,count){
  const perDeck={},perCard={},perDeckCard={},unused={},flags={},wins={},styles={};
  let games=0,turns=0,steps=0,scored=0,reminders=0;
  for(const j of jobs(count)){
    const g=read(file(dir,j));
    if(!g.verified||g.error||!g.winner)throw Error('Unverified or incomplete '+file(dir,j));
    const seats={human:g.pair[0],ai:g.pair[1]};
    games++;turns+=g.turns.length;tally(wins,g.winner==='you'?seats.human:seats.ai);tally(styles,g.style);
    for(const seat of ['human','ai']){
      const deck=(g.legacy?phase2a:profiles)[seats[seat]].name;
      const seen=new Map(),played=new Set(),history=new Map();
      const p=seat==='ai'?g.opening.self:g.opening.foe;
      for(const c of [...p.hand,...p.pokemon])seen.set(c.id,c.print);
      for(const c of p.pokemon)played.add(c.id);
      for(const t of g.turns){
        const last=new Map(),used=new Set();
        for(const [i,s] of t.steps.entries()){
          for(const c of s.draws)if((seat===t.seat)===(c.side==='codex'))seen.set(c.id,c.print);
          if(seat!==t.seat)continue;
          steps++;if(s.delta!=null)scored++;
          for(const id of s.enteredPlay)played.add(id);
          if(s.leftHand)played.add(s.action.card);
          for(const x of s.decisions.options){
            if(x.hiddenByReminder)reminders++;
            const name=x.print+(['field','ability','attack'].includes(x.kind)?' / '+x.name:'');
            for(const target of [row(perDeck,deck),row(perCard,name),row(row(perDeckCard,deck),name)])tally(target,x.reason);
            if(!['ability','attack','field'].includes(x.kind)){
              const hist=history.get(x.id)||{};tally(hist,x.reason);history.set(x.id,hist);
            }
            if(!['Energy Switch','Pokémon Catcher','Pokemon Catcher','Sky Transport'].includes(x.name))continue;
            const f=row(flags,x.name.replace('Pokemon','Pokémon'));
            tally(f.all??={},x.reason);
            if(!x.legal)continue;
            const k=x.id+' '+x.name;
            if(x.reason==='SELECTED')used.add(k);
            last.set(k,{x,i:i+1,s});
          }
        }
        for(const [k,{x,i,s}] of last)if(!used.has(k)){
          const f=flags[x.name.replace('Pokemon','Pokémon')];
          tally(f.last??={},x.reason);
          tally(f.detail??={},x.detail);
          const sample=row(f.examples??={},x.reason);
          if(Object.keys(sample).length<8&&!sample[j.pair+j.seed])
            sample[j.pair+j.seed]={...j,turn:t.turn,i,deck,priority:s.decisions.priority,x,board:s.board};
        }
      }
      for(const [id,print] of seen){
        const o=unused[print]??={drawn:0,unused:0,reasons:{}};
        o.drawn++;
        if(!played.has(id)){
          o.unused++;
          for(const [code,n] of Object.entries(history.get(id)||{}))o.reasons[code]=(o.reasons[code]||0)+n;
        }
      }
    }
  }
  const ranked=Object.entries(unused).map(([print,o])=>({print,...o,rate:o.unused/o.drawn,dominant:top(o.reasons)}))
    .sort((a,b)=>b.rate-a.rate||b.drawn-a.drawn||a.print.localeCompare(b.print));
  return {games,turns,steps,scored,styles,wins,reminders,ranked,flags,perDeck,perCard,perDeckCard};
}
function table(rows){
  return ['| Print or deck | '+reasons.join(' | ')+' |','| --- |'+' ---: |'.repeat(reasons.length),
    ...Object.entries(rows).sort(([a],[b])=>a.localeCompare(b)).map(([name,r])=>'| '+name+' | '+reasons.map(k=>r[k]||0).join(' | ')+' |')].join('\n');
}
function tables(r){
  return ['## Decision counts by deck',table(r.perDeck),'## Top 20 drawn but unused prints',
    ['| Print | Drawn | Unused | Rate | Leading reason |','| --- | ---: | ---: | ---: | --- |',
      ...r.ranked.slice(0,20).map(x=>'| '+[x.print,x.drawn,x.unused,(100*x.rate).toFixed(1)+'%',x.dominant].join(' | ')+' |')].join('\n'),
    '## Decision counts by print and action',table(r.perCard)].join('\n\n');
}
if(require.main===module){
  const result=summary(process.argv[2]||'yami-batch',Number(process.argv[3]||12));
  console.log(process.argv.includes('--markdown')?tables(result):JSON.stringify(result,null,2));
}
module.exports={summary,tables};
