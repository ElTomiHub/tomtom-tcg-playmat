// Produce a self-contained local playtest. The same inline engine runs in
// index.html. Only the surrounding shell, fixture bundle and network access differ.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {fixture,profiles}=require('./yami-profiles.cjs');
const rd=path=>fs.readFileSync(path,'utf8');
function build(expected){
  assert.match(expected,/^[a-f0-9]{40}$/,'Supply the full index.html commit');
  const order=[...'HDIZP'];
  const decks=order.map(k=>profiles[k]);
  // The interactive catalog creates print:<set>:<number> placeholders first.
  // Replace those IDs even when the historical fixture used a verified: ID.
  const cards=[...new Map(order.flatMap(k=>fixture(k+k).cards).map(c=>{
    const id='print:'+String(c.setCode).toUpperCase()+':'+String(c.cardNumber).toUpperCase();
    return [id,{...c,id}];
  })).values()];
  const data=JSON.stringify({schemaVersion:1,decks,cards}).replace(/</g,'\\u003c');
  const emblem='data:image/png;base64,'+fs.readFileSync('assets/hub-emblem-192.png').toString('base64');
  const stamp=rd('assets/hub-build.js');
  assert.equal(stamp.replace(/\r/g,''),require('./stamp-hub-build.cjs').stamp(expected),'Stale Hub build stamp');
  assert.ok(rd('index.html').includes("const YAMI_BUILD_LABEL = 'Yami 3d';"),'Unexpected build label');
  const css=rd('playmat.css').replaceAll('logo.png',emblem);
  let html=rd('index.html').replace(/<script src="[^"]+"><\/script>/g,'')
    .replace(/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>/g,'')
    .replace(/<link rel="stylesheet"[^>]*>/,()=>`<style>${css}
      .menu-online-actions,#librarySyncPanel,#reportProblemBtn{display:none!important}
      #setupSubtitle{color:#f3c75c}
    </style>`).replaceAll('src="logo.png"','src="'+emblem+'"');
  const header=`<meta http-equiv="Content-Security-Policy" content="connect-src 'none'; form-action 'none'; frame-src 'none'; object-src 'none'">
    <script>
      ${stamp}
      globalThis.PLAYMAT_STARTER_LIBRARY=${data};
      // Local images are optional. Use the immutable build for cosmetic assets.
      document.addEventListener('error',event=>{
        const img=event.target,src=img.getAttribute?.('src');
        if(img.tagName==='IMG' && /^assets\\/[a-z0-9_./-]+$/i.test(src) && !src.includes('..'))
          img.src='https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/'+window.TCG_HUB_COMMIT+'/'+src;
      },true);
    </script>`;
  html=html.replace('<meta charset="utf-8">',x=>x+'\n'+header);
  const start=`<script>
    const frozenCommit='${expected}';
    if(window.TCG_HUB_COMMIT!==frozenCommit || YAMI_BUILD_LABEL!=='Yami 3d' ||
       $('yamiBuildLabel').textContent!=='Yami 3d · '+frozenCommit.slice(0,7)){
      document.body.textContent='Build mismatch. Download a fresh Yami 3d preview.';
      throw Error('Preview stamp mismatch');
    }
    openStartGame({suggestedMatchup:{you:${JSON.stringify(profiles.H.id)},codex:${JSON.stringify(profiles.D.id)},difficulty:'master'}});
    $('setupSubtitle').textContent='TCG Hub v2.5 · '+$('yamiBuildLabel').textContent+' · Build verified · Local preview · Five decks · Sync off';
  </script>`;
  assert(!html.includes('<script src='));
  return html.replace('</body>',()=>start+'\n</body>');
}
if(require.main===module){
  const [out='Yami-3d.html',commit]=process.argv.slice(2);
  const expected=commit||require('node:child_process').execFileSync('git',['log','-1','--format=%H','--','index.html'],{encoding:'utf8'}).trim();
  fs.writeFileSync(out,build(expected));
}
module.exports={build};
