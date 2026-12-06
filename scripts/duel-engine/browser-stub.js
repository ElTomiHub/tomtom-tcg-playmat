
  // Browser services are intentionally absent in the authoritative match worker.
  const noop = () => {};
  const element = () => ({
    value:'',dataset:{},classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
    style:{setProperty:noop,removeProperty:noop},addEventListener:noop,removeEventListener:noop,
    setAttribute:noop,removeAttribute:noop,querySelector:()=>null,querySelectorAll:()=>[],
    getBoundingClientRect:()=>({width:0}),focus:noop,appendChild:noop
  });
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id,element());
      return elements.get(id);
    },
    querySelector:()=>null,querySelectorAll:()=>[],createElement:element,addEventListener:noop,
    body:element(),documentElement:element()
  };
  const localStorage = {getItem:()=>null,setItem:noop,removeItem:noop};
  const window = {__POKEMON_TCG_TEST__:true,addEventListener:noop,matchMedia:()=>({matches:true,addEventListener:noop})};
  const location = {hash:'',protocol:'https:'};
  const setTimeout = () => 0, clearTimeout = noop;
  const fetch = (url,options) => {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'api.tcgdex.net' || parsed.port || parsed.username || parsed.password) {
      return Promise.reject(new Error('This print is unavailable in the online card catalog.'));
    }
    return globalThis.fetch(parsed,{...options,redirect:'error',signal:AbortSignal.timeout(4000)});
  };
