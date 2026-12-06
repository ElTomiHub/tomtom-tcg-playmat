create table playmat_private.duel_matches (
  room_id uuid primary key references playmat_private.duel_rooms(id) on delete cascade,
  revision integer not null check (revision > 0),
  state jsonb not null check (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 1048576)
);
alter table playmat_private.duel_matches enable row level security;
revoke all on playmat_private.duel_matches from public, anon, authenticated;

create function public.playmat_duel_match_load(room_code uuid, actor uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('seat',case when r.host_id = actor then 'host' else 'guest' end,
    'host',r.host_name,'guest',r.guest_name,'hostFace',r.host_face,'result',r.coin_result,
    'first',r.first_seat,'closed',r.closed,'revision',coalesce(m.revision,0),'state',m.state)
  from playmat_private.duel_rooms r
  left join playmat_private.duel_matches m on m.room_id = r.id
  where r.id = room_code and r.expires_at > now() and actor in (r.host_id,r.guest_id)
$$;

create function public.playmat_duel_match_save(room_code uuid, actor uuid, expected_revision integer,
    expected_first text, require_unflipped boolean, next_state jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_revision integer;
begin
  perform 1 from playmat_private.duel_rooms
  where id = room_code and expires_at > now() and not closed
    and actor in (host_id,guest_id) and first_seat is not distinct from expected_first
    and (not require_unflipped or host_face is null)
  for update;
  if not found then return null; end if;

  select revision into current_revision from playmat_private.duel_matches where room_id = room_code;
  if coalesce(current_revision,0) <> expected_revision then return null; end if;
  insert into playmat_private.duel_matches (room_id,revision,state)
    values (room_code,expected_revision+1,next_state)
  on conflict (room_id) do update set revision = excluded.revision, state = excluded.state;
  return expected_revision+1;
end;
$$;

revoke all on function public.playmat_duel_match_load(uuid,uuid), public.playmat_duel_match_save(uuid,uuid,integer,text,boolean,jsonb) from public, anon, authenticated;
grant execute on function public.playmat_duel_match_load(uuid,uuid), public.playmat_duel_match_save(uuid,uuid,integer,text,boolean,jsonb) to service_role;

create or replace function public.playmat_duel_room(operation text, room_code uuid default null, input text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  room playmat_private.duel_rooms%rowtype;
  seat text;
  winner text;
  match playmat_private.duel_matches%rowtype;
begin
  if actor is null then raise insufficient_privilege using message = 'Sign in to use online rooms.'; end if;
  if operation = 'create' then
    if input is null or char_length(trim(input)) not between 1 and 32 then
      raise invalid_parameter_value using message = 'Use a display name of 1 to 32 characters.';
    end if;
    insert into playmat_private.duel_rooms (host_id,host_name) values (actor,trim(input)) returning * into room;
    seat := 'host';
  else
    select * into room from playmat_private.duel_rooms
      where id = room_code and expires_at > now() for update;
    if not found then raise insufficient_privilege using message = 'This room is unavailable or has expired.'; end if;
    select * into match from playmat_private.duel_matches where room_id = room.id;
    seat := case when room.host_id = actor then 'host' when room.guest_id = actor then 'guest' end;

    if operation = 'join' and seat is null then
      if room.closed or room.guest_id is not null then
        raise insufficient_privilege using message = 'This room is unavailable or full.';
      end if;
      if input is null or char_length(trim(input)) not between 1 and 32 then
        raise invalid_parameter_value using message = 'Use a display name of 1 to 32 characters.';
      end if;
      update playmat_private.duel_rooms set guest_id = actor, guest_name = trim(input)
        where id = room.id returning * into room;
      seat := 'guest';
    elsif seat is null then
      raise insufficient_privilege using message = 'This room is unavailable.';
    elsif operation = 'close' then
      if (match.state #>> '{game,phase}') in ('setup','play') then
        raise invalid_parameter_value using message = 'Concede the active match before closing the room.';
      end if;
      update playmat_private.duel_rooms set closed = true where id = room.id returning * into room;
    elsif operation = 'pick_face' and not room.closed then
      if not coalesce((match.state -> 'decks') ?& array['host','guest'],false) then
        raise invalid_parameter_value using message = 'Both players must lock in a deck before the coin flip.';
      end if;
      if room.guest_id is null or input is null or input not in ('heads','tails') then
        raise invalid_parameter_value using message = 'Wait for both players and choose a coin side.';
      end if;
      if seat = 'host' and room.host_face is null then
        update playmat_private.duel_rooms set host_face = input where id = room.id returning * into room;
      elsif seat = 'guest' and room.host_face is not null and room.guest_face is null and input <> room.host_face then
        update playmat_private.duel_rooms set guest_face = input,
          coin_result = case when right(gen_random_uuid()::text,1) in ('0','2','4','6','8','a','c','e') then 'heads' else 'tails' end
          where id = room.id returning * into room;
      else
        raise invalid_parameter_value using message = 'This coin choice is no longer available.';
      end if;
    elsif operation = 'pick_first' and not room.closed then
      if not coalesce((match.state -> 'decks') ?& array['host','guest'],false) then
        raise invalid_parameter_value using message = 'Both players must lock in a deck before choosing who starts.';
      end if;
      winner := case when room.coin_result = room.host_face then 'host' when room.coin_result = room.guest_face then 'guest' end;
      if winner is distinct from seat or room.first_seat is not null or input is null or input not in ('host','guest') then
        raise insufficient_privilege using message = 'Only the coin winner can choose who starts.';
      end if;
      update playmat_private.duel_rooms set first_seat = input where id = room.id returning * into room;
    elsif operation is null or operation not in ('read','join') then
      raise invalid_parameter_value using message = 'This room action is unavailable.';
    end if;
  end if;

  return jsonb_build_object('code',room.id,'seat',seat,'host',room.host_name,'guest',room.guest_name,
    'hostFace',room.host_face,'guestFace',room.guest_face,'result',room.coin_result,
    'winner',case when room.coin_result = room.host_face then 'host' when room.coin_result = room.guest_face then 'guest' end,
    'first',room.first_seat,'closed',room.closed,
    'hostReady',coalesce((match.state -> 'decks') ? 'host',false),
    'guestReady',coalesce((match.state -> 'decks') ? 'guest',false),
    'matchRevision',coalesce(match.revision,0));
end;
$$;
revoke all on function public.playmat_duel_room(text,uuid,text) from public, anon, authenticated;
grant execute on function public.playmat_duel_room(text,uuid,text) to authenticated;
