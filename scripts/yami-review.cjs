// Plain text for a reviewer without access to GitHub's rendered diff.
// Run from repo root after committing the engine. Read docs and stamp from
// the working tree so the following documentation commit can include this file.
const fs=require('node:fs'),{execFileSync}=require('node:child_process');
function packet(base,engine,report,changelog,patch){
  const entry=changelog.split(/^## /m)[1];
  if(!entry || !patch.includes('diff --git a/index.html'))throw Error('Missing changelog or engine diff');
  return ['Tomtom TCG Hub • Yami review', 'Baseline '+base, 'Engine '+engine,
    '', 'UPDATED CHANGELOG', '## '+entry.trim(), '', 'REPORT', report.trim(), '',
    'CODE CHANGES', 'Unified diff of the engine, scripts, tests and recording stamp. Documentation is above.', '',
    patch.trimEnd(),''].join('\n');
}
if(require.main===module){
  const [baseline,report,revision='HEAD',out='docs/yami-review-latest.txt']=process.argv.slice(2);
  if(!baseline||!report)throw Error('Usage: node scripts/yami-review.cjs BASE docs/report.md [ENGINE] [output.txt]');
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024});
  const rev=ref=>git('rev-parse','--verify','--end-of-options',ref+'^{commit}').trim();
  const base=rev(baseline),engine=rev(revision);
  const diff=(...args)=>git('diff','--no-color','--no-ext-diff',...args);
  const patch=diff(base,engine,'--','index.html','scripts','tests')+
    diff(base,'--','assets/hub-build.js');
  fs.writeFileSync(out,packet(base,engine,fs.readFileSync(report,'utf8'),
    fs.readFileSync('docs/yami-phase-2b.md','utf8'),patch));
}
module.exports={packet};
