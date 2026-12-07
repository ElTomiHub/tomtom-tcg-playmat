-- Notify room members that a new revision is available. Match state stays behind its existing authenticated endpoint.
create function playmat_private.duel_receives_revision(room_topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from playmat_private.duel_rooms
    where id = case when room_topic ~ '^playmat-duel:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then substr(room_topic,14)::uuid end
      and (select auth.uid()) in (host_id,guest_id)
      and expires_at > now() and not closed
  );
$$;

revoke all on function playmat_private.duel_receives_revision(text) from public, anon;
grant execute on function playmat_private.duel_receives_revision(text) to authenticated;

create policy "Duel room members receive revision broadcasts"
on realtime.messages for select to authenticated
using (extension = 'broadcast' and (select playmat_private.duel_receives_revision(realtime.topic())));

create function playmat_private.duel_broadcast_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send(jsonb_build_object('revision',new.revision),'revision','playmat-duel:' || new.room_id::text,true);
  return new;
exception when others then
  -- A notification outage must not roll back a committed move.
  raise warning 'Duel revision broadcast failed (%)', sqlstate;
  return new;
end;
$$;

revoke all on function playmat_private.duel_broadcast_revision() from public, anon, authenticated;

create trigger playmat_duel_revision
after insert or update of revision on playmat_private.duel_matches
for each row execute function playmat_private.duel_broadcast_revision();
