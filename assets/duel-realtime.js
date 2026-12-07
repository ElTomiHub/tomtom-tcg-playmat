'use strict';

// One private topic using Supabase's JSON Realtime protocol. Only the revision crosses the socket.
function watchDuelRoom({projectUrl,publishableKey,room,readSession,onRevision,onStatus,Socket=globalThis.WebSocket}) {
  const endpoint = new URL('/realtime/v1/websocket',projectUrl);
  endpoint.protocol = 'wss:';
  endpoint.searchParams.set('apikey',publishableKey);
  endpoint.searchParams.set('vsn','1.0.0');
  const topic = 'realtime:playmat-duel:'+room.toLowerCase(), joinRef = '1';
  let socket, deadline, heartbeat, heartbeatRef, joined = false, lastAttempt = -Infinity, ref = 1, session;

  function disconnect() {
    if (!socket) return;
    const previous = socket;
    socket = null;
    clearTimeout(deadline);
    clearInterval(heartbeat);
    heartbeatRef = null;
    if (previous.readyState < 2) previous.close();
    if (joined) {
      joined = false;
      onStatus(false);
    }
  }

  function send(event,payload,channel=topic,id=String(++ref)) {
    if (socket?.readyState!==1) return;
    socket.send(JSON.stringify({topic:channel,event,payload,ref:id,join_ref:channel===topic?joinRef:null}));
  }

  function sync() {
    if (!Socket) return;
    const latest = readSession();
    if (!latest?.access_token) { disconnect(); return; }
    if (socket && session.userId!==latest.userId) disconnect();
    if (socket) {
      if (joined && session.access_token!==latest.access_token) {
        send('access_token',{access_token:latest.access_token});
        session = latest;
      }
      return;
    }
    if (Date.now()-lastAttempt<3000) return;
    lastAttempt = Date.now();
    try { socket = new Socket(endpoint.href); }
    catch { return; }
    const current = socket;
    session = latest;
    deadline = setTimeout(()=>{ if (socket===current) disconnect(); },5000);
    const end = ()=>{ if (socket===current) disconnect(); };
    current.addEventListener('close',end);
    current.addEventListener('error',end);
    current.addEventListener('open',()=>{
      if (socket===current) send('phx_join',{config:{private:true,broadcast:{ack:false,self:false},presence:{enabled:false}},
        access_token:session.access_token},topic,joinRef);
    });
    current.addEventListener('message',({data})=>{
      if (socket!==current || typeof data!=='string') return;
      let frame;
      try { frame = JSON.parse(data); } catch { return; }
      if (frame?.topic==='phoenix' && frame.event==='phx_reply' && frame.ref===heartbeatRef) {
        heartbeatRef = null;
        return;
      }
      if (frame?.topic!==topic) return;
      if (frame.event==='phx_error' || frame.event==='phx_close') { disconnect(); return; }
      if (!joined && frame.event==='phx_reply' && frame.ref===joinRef) {
        if (frame.payload?.status!=='ok') { disconnect(); return; }
        clearTimeout(deadline);
        joined = true;
        heartbeat = setInterval(()=>{
          if (heartbeatRef) { disconnect(); return; }
          heartbeatRef = String(++ref);
          send('heartbeat',{},'phoenix',heartbeatRef);
        },18000);
        onStatus(true);
      } else if (joined && frame.event==='broadcast' && frame.payload?.event==='revision') {
        const revision = frame.payload.payload?.revision;
        if (Number.isSafeInteger(revision) && revision>0) onRevision(revision);
      }
    });
  }

  return { sync, close:disconnect };
}
if (typeof module!=='undefined' && module.exports) module.exports = { watchDuelRoom };
