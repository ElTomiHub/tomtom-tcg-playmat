// Exercise two alternate lines in independent restored VMs. Never feed a choice back to Yami.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {restore}=require('./yami-replay.cjs');

async function verify(record,index,attacker){
  const {ev,g}=restore(record,index);
  const p=g.players.codex, bench=name=>p.bench.find(c=>c.name===name);
  const target=attacker==='Tornadus'?p.active:bench('Enamorus');
  const source=attacker==='Tornadus'?bench('Landorus'):p.active;
  assert.equal(target.name,attacker);
  assert.equal(p.energyAttachedThisTurn,false);
  assert.equal(ev("sideAttackOptions('codex').length"),0);
  const start=g.log.length;
  function select(name){
    const card=p.hand.find(c=>c.name===name);
    assert.ok(card,name);
    ev("selected={side:'codex',zone:'hand',id:"+JSON.stringify(card.id)+"}");
  }
  select('Fighting Energy');
  await ev('attachSelected('+JSON.stringify(target.id)+')');
  assert.equal(p.energyAttachedThisTurn,true);
  select('Energy Switch');
  await ev('playTrainerSelected('+JSON.stringify({sourceId:source.id,energyId:source.energy[0].id,destinationId:target.id})+')');
  assert.equal(source.energy.length,0);
  if(attacker==='Enamorus'){
    select('Switch');
    await ev('playTrainerSelected('+JSON.stringify(target.id)+')');
  }
  assert.equal(p.active.id,target.id);
  const attack=ev("sideAttackOptions('codex')[0]");
  assert.ok(attack);
  await ev("useAttack('codex',"+attack.index+",[],false,"+JSON.stringify(target.id)+")");
  const messages=g.log.slice(0,g.log.length-start).reverse().map(x=>x.message);
  assert.ok(messages.some(m=>m.includes('used '+attack.attack.name)));
  return messages;
}
if(require.main===module){
  const record=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  Promise.all(['Tornadus','Enamorus'].map(name=>verify(record,Number(process.argv[3]||96),name)))
    .then(logs=>console.log(JSON.stringify(logs,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={verify};