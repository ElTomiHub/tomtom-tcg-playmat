// Plain text for a reviewer without access to GitHub's rendered diff.
// Run from repo root after committing the engine. Read docs and stamp from
// the working tree so the following documentation commit can include this file.
const fs=require('node:fs'),{execFileSync}=require('node:child_process');
function packet(base,engine,report,changelog,patch){
  const entry=changelog.split(/^## /m)[1];
  if(!entry || !/^diff --git a\/(?:index\.html |scripts\/|tests\/|assets\/hub-build\.js )/m.test(patch))
    throw Error('Missing changelog or code diff');
  return ['Tomtom TCG Hub • Yami review', 'Baseline '+base, 'Engine '+engine,
    '', 'UPDATED CHANGELOG', '## '+entry.trim(), '', 'REPORT', report.trim(), '',
    'CODE CHANGES', patch.includes('diff --git a/index.html') ?
      'Unified diff of the engine and related files. Documentation is above.' :
      'The engine is unchanged. The diff covers the offline tools, tests and any stamp changes.', '',
    patch.trimEnd(),''].join('\n');
}
function writeReview(base,engine,report,changelog,patch,out){
  const content=fs.readFileSync(report,'utf8');
  const data=packet(base,engine,content,changelog,patch);
  // Raw text is readable by reviewers without access to GitHub's HTML view.
  if(/\.md$/i.test(report))fs.writeFileSync(report.replace(/\.md$/i,'.txt'),content);
  fs.writeFileSync(out,data);
}
if(require.main===module){
  const [baseline,report,revision='HEAD',out='docs/yami-review-latest.txt']=process.argv.slice(2);
  if(!baseline||!report)throw Error('Usage: node scripts/yami-review.cjs BASE docs/report.md [ENGINE] [output.txt]');
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024});
  const rev=ref=>git('rev-parse','--verify','--end-of-options',ref+'^{commit}').trim();
  const base=rev(baseline),code=rev(revision);
  const engine=git('log','-1','--format=%H',code,'--','index.html');
  const diff=(...args)=>git('diff','--no-color','--no-ext-diff',...args);
  const patch=diff(base,code,'--','index.html','scripts','tests')+
    diff(base,'--','assets/hub-build.js');
  writeReview(base,engine,report,fs.readFileSync('docs/yami-phase-2b.md','utf8'),patch,out);
}
module.exports={packet,writeReview};
