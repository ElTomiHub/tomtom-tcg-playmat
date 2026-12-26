// Run with CHROME_PATH set to a local Chrome executable, from a stamped checkout.
// Serve the untouched app to an isolated loopback origin. Only set up a board
// before the move and inspect the exported blob. No engine hooks or scripted prompts.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {spawn,execFileSync}=require('node:child_process');
const {game,studyRunner}=require('./yami-stage9.cjs');
const root=path.join(__dirname,'..');
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const stamp=execFileSync('git',['log','-1','--format=%H','--','index.html'],{cwd:root,encoding:'utf8'}).trim();
async function fixtures(){
  const play=studyRunner(), out=[];
  for(const [deck,seed,stop,kind,from,to] of [
    ['P',823102626,4,'retreat','Tatsugiri','Dratini'],
    ['Z',823101111,17,'Switch','Alakazam ex','Kadabra'],
    ['P',823146258,9,'Bird Keeper','Dragonite ex','Dratini']
  ]) {
    const j=game('H',deck,seed,0,deck==='P'?'aggro':'control',deck==='P'?'control':'aggro');
    const {instance}=await play(j,{stop});
    out.push({g:instance.get(),seed,kind,from,to,stamp});
  }
  return out;
}
async function check(data){
  const {g,kind,to,from,stamp}=data;
  function ensure(ok,reason){if(!ok)throw Error(kind+' '+reason)}
  function visible(id){return $(id).getClientRects().length>0}
  async function waitFor(predicate,reason){
    for(let i=0;i<250;i++){
      if(predicate())return;
      await new Promise(r=>setTimeout(r,40));
    }
    throw Error(kind+' timeout '+reason+' '+$('localAiStatus').textContent+' '+game.log[0]?.message);
  }
  ensure(!window.__POKEMON_TCG_TEST__&&!engineTestHooks,'test hook present');
  game=g;
  game.log.forEach(e=>e.time=new Date(e.time));
  localAiEnabled=true;
  controlSide='you';
  const p=player('codex'), before=p.active, energy=before.energy.length, deck=p.deck.length;
  ensure(before.name===from && before.doomCurseUntilTurn===game.turnNumber,'mark');
  const id=p.bench.find(c=>c.name===to).id;
  setView('match');
  render();
  ensure(game.yamiDifficulty==='master' && game.turn==='codex','Master turn');
  const more=$('runCodexTurnBtn').closest('details');
  if(!more.open)more.querySelector('summary').click();
  if(visible('runCodexTurnBtn')&&!$('runCodexTurnBtn').disabled)$('runCodexTurnBtn').click();
  else ensure(localAiTimer!==null,'automatic move not scheduled');
  await waitFor(()=>player('codex').active?.id===id&&!matchCheckpointBusy()&&!visualTransitionBusy(),'marked exit');
  ensure(!activeBoardChoiceResolver&&!activeCardChoiceResolver,'pending choice');
  ensure(p.bench.some(c=>c.id===before.id&&!c.doomCurseUntilTurn),'mark not cleared');
  if(kind==='retreat')ensure(energy-before.energy.length===1,'Energy payment');
  else ensure(p.discard.some(c=>c.name===kind),'missing discard');
  if(kind==='Bird Keeper')ensure(deck-p.deck.length===3,'draw count');
  if(!visible('forfeitMatchBtn'))$('mobileToolsBtn').click();
  ensure(visible('forfeitMatchBtn')&&!$('forfeitMatchBtn').disabled,'forfeit control');
  $('forfeitMatchBtn').click();
  await waitFor(()=>$('playmatConfirmDialog').open,'forfeit dialog');
  $('playmatConfirmAccept').click();
  await waitFor(()=>game.phase==='finished'&&visible('downloadMatchRecordingBtn'),'export control');
  const original=URL.createObjectURL;
  let output;
  try {
    URL.createObjectURL=blob=>{if(blob.type==='application/json')output=blob;return original.call(URL,blob)};
    $('downloadMatchRecordingBtn').click();
  } finally {URL.createObjectURL=original}
  ensure(output,'missing exported blob');
  const record=JSON.parse(await output.text());
  ensure(record.kind==='pokemon-tcg-match-recording'&&record.commitHash===stamp,'stamp '+record.commitHash);
  ensure(record.yamiDifficulty==='master'&&record.steps[0].players.codex.active.card.name===from,'initial state');
  ensure(record.steps.some(s=>s.players.codex.active?.card.name===to),'missing recorded exit');
  return [kind,from,to,record.steps.length,record.commitHash];
}
async function runPage(data,width,height) {
  const log=document.querySelector('pre'), results=[];
  for(const state of data){
    try {
      const frame=document.createElement('iframe');
      frame.width=width;frame.height=height;
      const done=new Promise(r=>frame.onload=r);
      frame.src='/index.html?smoke='+state.seed;
      document.body.append(frame);
      await done;
      const w=frame.contentWindow;
      if(w.innerWidth!==width||w.innerHeight!==height)throw Error('wrong viewport');
      const script=w.document.createElement('script');
      script.src='/check.js';
      await new Promise(r=>{script.onload=r;w.document.head.append(script)});
      results.push(await w.runCheck(state));
      frame.remove();
    }catch(e){results.push(['FAIL',state.kind,String(e.stack)])}
    log.textContent='RUN '+JSON.stringify(results);
  }
  log.textContent=(results.every(r=>r[0]!=='FAIL')?'PASS ':'FAIL ')+JSON.stringify(results);
}
async function main(){
  const data=await fixtures();
  const server=http.createServer((req,res)=>{
    const route=new URL(req.url,'http://127.0.0.1').pathname;
    if(route==='/wide'||route==='/phone'){
      const dims=route==='/wide'?[1440,900]:[390,844];
      res.setHeader('Content-Type','text/html;charset=utf-8');
      return res.end('<!doctype html><pre>WAIT</pre><script>('+runPage.toString()+')('+JSON.stringify(data).replaceAll('<','\\u003c')+','+dims+')</script>');
    }
    if(route==='/check.js'){
      res.setHeader('Content-Type','application/javascript;charset=utf-8');
      return res.end('window.runCheck='+check.toString());
    }
    const file=path.resolve(root,'.'+route);
    if((route!=='/index.html'&&route!=='/playmat.css'&&!route.startsWith('/assets/'))||
       !file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
      res.writeHead(404);return res.end();
    }
    const type={'.html':'text/html;charset=utf-8','.js':'application/javascript;charset=utf-8','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg'};
    res.setHeader('Content-Type',type[path.extname(file)]||'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  if(process.argv.includes('--serve')){
    console.log('Desktop and phone review on http://127.0.0.1:'+server.address().port+'/{wide,phone}');
    return;
  }
  try{
    for(const page of ['wide','phone'])await new Promise((resolve,reject)=>{
      const profile=fs.mkdtempSync(path.join(os.tmpdir(),'yami-review-'));
      const proc=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check',
        '--disable-background-networking','--disable-sync','--disable-extensions','--mute-audio',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--window-size=1530,1020',
        '--user-data-dir='+profile,'--virtual-time-budget=60000','--dump-dom',
        'http://127.0.0.1:'+server.address().port+'/'+page],{windowsHide:true,timeout:90000});
      let stdout='',err='';
      proc.stdout.on('data',d=>stdout+=d);
      proc.stderr.on('data',d=>err+=d);
      proc.on('error',reject);
      proc.on('close',code=>{
        const msg=stdout.match(/<pre>([\s\S]*?)<\/pre>/)?.[1];
        console.log(page,code,msg?.slice(0,1600));
        if(code!==0||!msg?.startsWith('PASS')){console.log(err.slice(-450));process.exitCode=1}
        resolve();
      });
    });
  }finally{server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
