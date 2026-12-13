// Check the file extracted from the preview zip against the exact engine build.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const {createBrowserStub}=require('../tests/integration-harness.cjs');
const {build}=require('./yami-3c-preview.cjs');
async function verify(path,expected){
  const html=fs.readFileSync(path,'utf8');
  assert.ok(html===build(expected),'Extracted preview does not match the stamped bundle');
  const {context}=createBrowserStub(),ev=s=>vm.runInContext(s,context);
  for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))ev(code);
  assert.equal(ev('registeredDecks.filter(d=>deckReadiness(d).canStart).length'),5);
  const status=ev("$('setupSubtitle').textContent");
  assert.ok(status.includes('Yami 3d · '+expected.slice(0,7)+' · Build verified'));
  await ev("handleStartAction({first:'you'})");
  const record=ev('matchRecording.record');
  assert.equal(record.commitHash,expected);assert.equal(record.buildLabel,'Yami 3d');
  assert.equal(record.aiFlags.planner,true);
  console.log(status,record.commitHash);
}
if(require.main===module)verify(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={verify};
