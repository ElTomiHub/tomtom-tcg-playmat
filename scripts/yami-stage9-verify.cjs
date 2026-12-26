// Usage: node scripts/yami-stage9-verify.cjs path/to/unpacked/evidence [--sample]
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {game,studyRunner,names}=require('./yami-stage9.cjs');
// The two published CSVs quote every field and contain no embedded newlines.
function csv(dir,file) {
  const [header,...rows]=fs.readFileSync(path.join(dir,file+'.csv'),'utf8').trim().split(/\r?\n/);
  const fields=line=>line.slice(1,-1).split('","').map(x=>x.replaceAll('""','"'));
  const keys=fields(header);
  return rows.map(row=>{
    const values=fields(row);
    assert.equal(keys.length,values.length);
    return Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
  });
}
function evidence(dir) {
  const key=row=>row.seed+'-'+row.defender_seat;
  const triggers=Object.groupBy(csv(dir,'triggers').filter(t=>t.arm==='B'),key);
  const list=csv(dir,'validation').map(r=>{
    const code=Object.keys(names).find(k=>names[k]===r.defender);
    assert(code);
    const j=game('H',code,+r.seed,Number(r.defender_seat==='you'),r.hisui_style,r.defender_style);
    const rows=triggers[key(r)]||[];
    const exits=rows.filter(t=>t.fired==='true').map(t=>[+t.turn,t.candidate,t.target,+t.retreat_payment]);
    assert.equal(rows.length,+r.marks_B);
    assert.equal(exits.length,+r.overrides);
    return {...j,signature:r.signature_B,loss:+r.defender_change===-1,exits,marks:rows.map(t=>[+t.turn,t.active])};
  });
  assert.equal(list.length,3024);
  assert.equal(list.filter(j=>j.loss).length,49);
  return list;
}
function verify(j,result) {
  const id=j.seed+'/'+j.pair;
  assert.equal(result.signature,j.signature,id);
  assert.deepEqual(result.exits.map(e=>e.slice(0,4)),j.exits,id);
  assert.deepEqual(result.marks.map(e=>e.slice(0,2)),j.marks,id);
  assert.deepEqual(result.rollbacks,[],id);
  assert.equal(result.forced,0,id);
}
function sample(all) {
  const others=all.filter(j=>!j.loss);
  return all.filter(j=>j.loss).concat(Array.from({length:151},(_,i)=>others[Math.floor(i*others.length/151)]));
}
async function run() {
  const all=evidence(process.argv[2]), subset=process.argv.includes('--sample');
  const list=subset?sample(all):all, play=studyRunner(undefined,!subset);
  let count=0;
  for(const j of list) {
    verify(j,await play(j));
    count+=j.exits.length;
  }
  console.log('Verified',list.length,'games including 49 adverse reversals and',count,'overrides.');
}
if (require.main===module) run().catch(err=>{console.error(err);process.exitCode=1});
module.exports={evidence,verify,sample};
