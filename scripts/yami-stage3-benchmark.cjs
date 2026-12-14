// Measure the production inline script without the fast study matcher's optimizations.
// Build the offline page with Node. Open stage3/benchmark.html or pass a Chrome binary.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {createBrowserStub}=require('../tests/integration-harness.cjs');
const {fixture}=require('./yami-profiles.cjs');
const examples=fs.readFileSync('tests/yami-stage3.test.cjs','utf8');
const positions=new Function('require',examples.split("test('Dec 10")[0]+
  'return {djin,hisui};')(name=>name.startsWith('node:')?require(name):name.includes('integration')?require('../tests/integration-harness.cjs'):{fixture});
function cases(){
  const out=[];
  for(const tier of ['master','competitor']){
    const x=positions.djin(tier),h=positions.hisui();
    function save(label,{g},type,name){
      g.yamiDifficulty=tier;
      out.push({label,tier,g:structuredClone(g),type,name});
    }
    save('Djin 96',x,'end_turn');
    x.p.hand=x.cards('Switch','Fighting Energy','Energy Switch','Psychic Energy','Lightning Energy');
    x.p.bench.push(x.card('Thundurus',0,['Lightning Energy']),x.card('Tornadus',0,['Psychic Energy']));
    save('Full field',x,'end_turn');
    h.p.hand=h.cards('Evolution Incense','Ultra Ball','Switch');
    h.p.deck=h.cards('Hisuian Arcanine','Hisuian Zoroark','Hisuian Overqwil','Reversal Energy');
    save('Search',h,'trainer','Evolution Incense');
    h.p.hand=h.cards("Boss's Command");
    h.p.supporterPlayedThisTurn=false;h.p.active=h.card('Hisuian Arcanine');
    h.foe.active.damage=0;h.foe.bench[0].damage=110;
    save('Gust',h,'attack');
  }
  return out;
}
function measure(prepare,samples,n){
  const tasks=samples.map(s=>({...s,run:prepare(stub().context,s)}));
  const stats={};
  for(let i=-3;i<n;i++)for(const x of tasks){
    const t=performance.now(),a=x.run(),ms=performance.now()-t;
    const r=stats[x.tier]??={count:0,sum:0,max:0,cold:0,lines:{}};
    r.lines[x.label]=a?.line||null;
    if(i<0){r.cold=Math.max(r.cold,ms);continue;}
    if(ms>r.max){r.max=ms;r.worst=x.label;}
    r.count++;r.sum+=ms;
  }
  for(const r of Object.values(stats))r.mean=r.sum/r.count;
  return stats;
}
const src=fs.readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const script="const {window,document,localStorage,navigator,URL,setTimeout,clearTimeout,requestAnimationFrame,fetch}=env;\n"+
  src+"\ngame=sample.g;localAiEnabled=true;controlSide='codex';"+
  "const base={type:sample.type,card:player('codex').hand.find(c=>c.name===sample.name)};"+
  "const profile=aiPlanProfile(sample.tier);return ()=>aiPlanTurn(base,profile,null);";
const body="const stub="+createBrowserStub.toString().replace('vm.createContext','Object')+
  ";const prepare=new Function('env','sample','globalThis',"+JSON.stringify(script)+");"+
  "return ("+measure.toString()+")((env,s)=>prepare(env,s,env),"+JSON.stringify(cases())+",Number(loops));";
const file=path.resolve('stage3','benchmark.html');
const loops=Number(process.argv[3]||30);
const page='<!doctype html><meta charset="utf-8"><pre id="result"></pre><script>try{document.querySelector("pre").textContent=JSON.stringify((function(loops){'+
  body.replace(/<\/script/gi,'<\\/script')+'})('+loops+'))}catch(e){document.querySelector("pre").textContent=e.stack}</script>';
fs.writeFileSync(file,page);
console.log(process.version,JSON.stringify(new Function('loops',body)(loops)));
if(process.argv[2] && process.argv[2]!=='node'){
  const r=spawnSync(process.argv[2],['--headless=new','--disable-background-networking','--disable-extensions',
    '--disable-gpu','--no-first-run','--no-default-browser-check',
    '--user-data-dir='+fs.mkdtempSync(path.join(require('node:os').tmpdir(),'yami-bench-')),'--dump-dom',pathToFileURL(file).href],
    {windowsHide:true,timeout:120000,maxBuffer:16000000,encoding:'utf8'});
  if(r.error)throw r.error;
  const result=r.stdout?.match(/<pre id="result">([\s\S]*?)<\/pre>/)?.[1];
  if(!result||!result.startsWith('{'))throw Error(result||r.status+' '+r.stderr.slice(-600));
  console.log(path.basename(process.argv[2]),result);
}
