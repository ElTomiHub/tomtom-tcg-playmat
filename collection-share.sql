-- Run once in the Playmat Supabase SQL Editor. Sharing stays off until the owner requests a link.
begin;
alter table playmat_private.library add column if not exists collection_share_key uuid;
-- Never expand the scope of an existing two-section link.
alter table playmat_private.library add column if not exists collection_full_share_key uuid;

create or replace function public.playmat_collection_share_link()
returns uuid language plpgsql security definer set search_path = '' as $$
declare link_key uuid;
begin
  update playmat_private.library
  set collection_share_key = coalesce(collection_share_key, gen_random_uuid())
  where owner_id = (select auth.uid()) and collection_payload is not null
  returning collection_share_key into link_key;
  if link_key is null then raise exception 'Sync the collection before sharing'; end if;
  return link_key;
end;
$$;

create or replace function playmat_private.collection_full_share_link()
returns uuid language plpgsql security definer set search_path = '' as $$
declare link_key uuid;
begin
  update playmat_private.library
  set collection_full_share_key = coalesce(collection_full_share_key, gen_random_uuid())
  where owner_id = (select auth.uid()) and collection_payload is not null
  returning collection_full_share_key into link_key;
  if link_key is null then raise exception 'Sync the collection before sharing'; end if;
  return link_key;
end;
$$;
revoke all on function playmat_private.collection_full_share_link() from public, anon, authenticated;
grant execute on function playmat_private.collection_full_share_link() to authenticated;

create or replace function public.playmat_collection_full_share_link()
returns uuid language sql security invoker set search_path = ''
return playmat_private.collection_full_share_link();
revoke all on function public.playmat_collection_full_share_link() from public, anon, authenticated;
grant execute on function public.playmat_collection_full_share_link() to authenticated;

create or replace function playmat_private.collection_view(link_key uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'cards', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', c->'id', 'pokemonKey', c->'pokemonKey', 'pokemonId', c->'pokemonId',
      'name', c->'name', 'set', c->'set', 'number', c->'number', 'variant', c->'variant',
      'image', c->'image', 'featured', c->'featured') order by n), '[]')
      from jsonb_array_elements(collection_payload->'cards') with ordinality as cards(c,n)),
    'binder', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', c->'id', 'name', c->'name', 'set', c->'set', 'number', c->'number',
      'variant', c->'variant', 'image', c->'image') order by n), '[]')
      from jsonb_array_elements(collection_payload->'binder') with ordinality as binder(c,n)),
    'preferences', (select coalesce(jsonb_agg(case when p->>'id' = 'binder:special-order'
      then jsonb_build_object('id',p->'id','order',p->'order')
      else jsonb_build_object('id',p->'id','cardId',p->'cardId') end), '[]')
      from jsonb_array_elements(collection_payload->'preferences') p
      where p->>'id' like 'featured:%' or p->>'id' = 'binder:special-order'))
    || case when collection_full_share_key = link_key then jsonb_build_object(
      'wanted', (select coalesce(jsonb_agg(jsonb_build_object(
        'name', w->'name', 'set', w->'set', 'number', w->'number', 'image', w->'image',
        'pokemonId', w->'pokemonId', 'variant', w->'variant', 'quantity', w->'quantity',
        'cardType', w->'cardType', 'category', w->'category') order by n), '[]')
        from jsonb_array_elements(collection_payload->'preferences') with ordinality as wanted(w,n)
        where w->>'id' like 'wanted:%' and coalesce(w->>'removed','false') = 'false'))
      else '{}'::jsonb end
  from playmat_private.library where collection_share_key = link_key or collection_full_share_key = link_key;
$$;
revoke all on function playmat_private.collection_view(uuid) from public, anon, authenticated;
grant execute on function playmat_private.collection_view(uuid) to anon, authenticated;

create or replace function public.playmat_collection_view(link_key uuid)
returns jsonb language sql stable security invoker set search_path = ''
return playmat_private.collection_view(link_key);
revoke all on function public.playmat_collection_share_link() from public, anon, authenticated;
grant execute on function public.playmat_collection_share_link() to authenticated;
revoke all on function public.playmat_collection_view(uuid) from public, anon, authenticated;
grant execute on function public.playmat_collection_view(uuid) to anon, authenticated;
-- The shared page shows the collection first and the owner's embedded photos afterwards.
-- Same link keys and same public fields as playmat_collection_view.
create or replace function public.playmat_collection_gallery(link_key uuid, photos boolean default false)
returns jsonb language sql stable set search_path to ''
begin atomic
  select case
    when v.c is null then null
    when photos then (
      select coalesce(jsonb_object_agg(x.item->>'id', x.item->'image'),'{}'::jsonb)
      from (select jsonb_array_elements(v.c->'cards') as item union all select jsonb_array_elements(v.c->'binder')) x
      where x.item->>'image' like 'data:%')
    else v.c || jsonb_build_object(
      'cards',(select coalesce(jsonb_agg(case when i->>'image' like 'data:%' then i || '{"image":"photo"}'::jsonb else i end order by n),'[]'::jsonb)
        from jsonb_array_elements(v.c->'cards') with ordinality a(i,n)),
      'binder',(select coalesce(jsonb_agg(case when i->>'image' like 'data:%' then i || '{"image":"photo"}'::jsonb else i end order by n),'[]'::jsonb)
        from jsonb_array_elements(v.c->'binder') with ordinality b(i,n)))
    end
  from (select playmat_private.collection_view(link_key) as c) v;
end;
revoke all on function public.playmat_collection_gallery(uuid, boolean) from public;
grant execute on function public.playmat_collection_gallery(uuid, boolean) to anon, authenticated;
commit;
