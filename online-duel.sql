create table playmat_private.duel_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  guest_id uuid references auth.users(id) on delete cascade,
  host_name text not null check (char_length(host_name) between 1 and 32),
  guest_name text check (char_length(guest_name) between 1 and 32),
  host_face text check (host_face in ('heads','tails')),
  guest_face text check (guest_face in ('heads','tails')),
  coin_result text check (coin_result in ('heads','tails')),
  first_seat text check (first_seat in ('host','guest')),
  closed boolean not null default false,
  expires_at timestamptz not null default (now() + interval '1 day'),
  check (guest_id is distinct from host_id),
  check ((guest_id is null) = (guest_name is null)),
  check (guest_face is null or (host_face is not null and host_face <> guest_face)),
  check ((coin_result is null) = (guest_face is null)),
  check (first_seat is null or coin_result is not null)
);
alter table playmat_private.duel_rooms enable row level security;
revoke all on playmat_private.duel_rooms from public, anon, authenticated;

create function public.playmat_duel_room(operation text, room_code uuid default null, input text default null)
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
      update playmat_private.duel_rooms set closed = true where id = room.id returning * into room;
    elsif operation = 'pick_face' and not room.closed then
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
    'first',room.first_seat,'closed',room.closed);
end;
$$;
revoke all on function public.playmat_duel_room(text,uuid,text) from public, anon, authenticated;
grant execute on function public.playmat_duel_room(text,uuid,text) to authenticated;
