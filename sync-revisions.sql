-- Run once in the same Supabase project after library-sync.sql, progress-sync.sql and collection-sync.sql.
-- Lets a device ask whether anything changed before downloading a full copy.
create or replace function public.playmat_sync_revisions()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare result jsonb;
begin
  select jsonb_build_object('library',revision,'progress',progress_revision,'collection',collection_revision)
    into result from playmat_private.library where owner_id = (select auth.uid());
  if not found then raise insufficient_privilege using message = 'Library owner required'; end if;
  return result;
end;
$$;

revoke all on function public.playmat_sync_revisions() from public, anon;
grant execute on function public.playmat_sync_revisions() to authenticated;
