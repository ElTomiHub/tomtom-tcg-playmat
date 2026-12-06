import { DuelError,handleDuel } from './match.mjs';

const headers = {
  'Access-Control-Allow-Origin':'*',
  'Access-Control-Allow-Headers':'authorization, apikey, content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Cache-Control':'no-store'
};
const result = (status,body) => Response.json(body,{status,headers});
const project = Deno.env.get('SUPABASE_URL');
const publicKey = Deno.env.get('SUPABASE_ANON_KEY');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

Deno.serve(async request => {
  if (request.method==='OPTIONS') return new Response(null,{status:204,headers});
  if (request.method!=='POST') return result(405,{message:'Use POST for duel requests.'});
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return result(401,{message:'Sign in to play online.'});
  if (!project || !publicKey || !serviceKey) return result(503,{message:'Online matches are temporarily unavailable.'});

  try {
    const userRequest = await fetch(project+'/auth/v1/user',{headers:{apikey:publicKey,Authorization:auth}});
    if (!userRequest.ok) return result(userRequest.status>=500 ? 503 : 401,{message:'Sign in again to play online.'});
    const user = await userRequest.json();
    if (!user.id || user.is_anonymous) return result(401,{message:'Sign in with your duel account.'});
    const body = await request.text();
    if (body.length>24000) return result(413,{message:'The request is too large.'});
    let input;
    try { input = JSON.parse(body); }
    catch { return result(400,{message:'Invalid duel request.'}); }
    if (!input || typeof input!=='object') return result(400,{message:'Invalid duel request.'});


    async function rpc(name,args) {
      const response = await fetch(project+'/rest/v1/rpc/'+name,{
        method:'POST',
        headers:{'Content-Type':'application/json',apikey:serviceKey,Authorization:'Bearer '+serviceKey},
        body:JSON.stringify({...args,actor:user.id})
      });
      if (!response.ok) throw new Error('Duel storage call failed ('+response.status+').');
      return response.json();
    }
    const view = await handleDuel(input,{
      load:(room)=>rpc('playmat_duel_match_load',{room_code:room}),
      save:(room,revision,first,unflipped,state)=>rpc('playmat_duel_match_save',{
        room_code:room,expected_revision:revision,expected_first:first,require_unflipped:unflipped,next_state:state
      })
    });
    return result(200,view);
  } catch (error) {
    if (error instanceof DuelError) return result(error.status,{message:error.message});
    if (error instanceof Error && error.duel) return result(422,{message:error.message});
    console.error('Duel request failed:',error instanceof Error ? error.name : 'unknown');
    return result(503,{message:'Could not complete the duel request. Try again.'});
  }
});
