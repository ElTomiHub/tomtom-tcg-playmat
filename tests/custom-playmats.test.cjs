const assert = require('node:assert/strict');
const {test} = require('node:test');
const {createEngineRunner,loadFixture} = require('./integration-harness.cjs');
const fixture=loadFixture(),key='codexPokemonPlaymat.playmats.v1',matchKey='codexPokemonPlaymat.unfinishedMatch.v1';
const photo={id:'playmat-test',name:'Test arena',width:1,height:1,image:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j3ZkAAAAASUVORK5CYII='};
function runner(){const r=createEngineRunner(fixture,51);r.api.setup(fixture,r.random,r.choose,()=>true);r.api.setLocalAi(false);return r;}
test('saved images survive backup/restore and old backups without images still restore',()=>{
  const r=runner();const backup=r.api.backup(),fresh=runner();backup.data.playmats=[photo];fresh.api.restoreBackup(backup);
  assert.deepEqual(JSON.parse(JSON.stringify(fresh.api.backup().data.playmats)),[photo]);
  const legacy=structuredClone(backup);delete legacy.data.playmats;fresh.api.restoreBackup(legacy);
  assert.equal(JSON.stringify(fresh.api.backup().data.playmats),'[]');
});

for(const [label,change] of [
  ['remote URL',p=>p.image='https://example.com/image.jpg'],
  ['SVG',p=>p.image='data:image/svg+xml;base64,PHN2Zy8+'],
  ['invalid image header',p=>p.image='data:image/png;base64,YQ=='],
  ['unsafe ID',p=>p.id='bad" onclick="alert(1)'],
  ['invalid size',p=>p.width=90000],
  ['missing name',p=>p.name=''],
  ['oversized image',p=>p.image='data:image/jpeg;base64,/9j/'+ 'A'.repeat(512*1024)]
])test('invalid '+label+' is rejected before library writes or a checkpoint can be applied',()=>{
  const r=runner();const bad=structuredClone(photo);change(bad);const before=JSON.stringify(r.api.backup().data);
  const backup=r.api.backup();backup.data.playmats=[bad];assert.throws(()=>r.api.restoreBackup(backup),/Playmat images/);assert.equal(JSON.stringify(r.api.backup().data),before);
  r.api.saveMatch();const checkpoint=JSON.parse(r.context.localStorage.getItem(matchKey));checkpoint.game.playmat=bad;assert.throws(()=>r.api.validateMatch(checkpoint),/saved game/);
});

test('a match saved with artwork resumes on the standard battlefield',()=>{
  const r=runner();
  assert.equal(r.api.state().playmat,undefined);
  r.api.saveMatch();
  const checkpoint=JSON.parse(r.context.localStorage.getItem(matchKey));
  checkpoint.game.playmat=photo;
  r.context.localStorage.setItem(matchKey,JSON.stringify(checkpoint));
  assert.equal(r.api.resumeMatch(),true);
  assert.equal(r.document.getElementById('matchField').dataset.customPlaymat,undefined);
});
