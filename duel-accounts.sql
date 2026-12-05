create table playmat_private.duel_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  registered_at timestamptz not null default now()
);
alter table playmat_private.duel_accounts enable row level security;
revoke all on playmat_private.duel_accounts from public, anon, authenticated;
create index duel_accounts_registered_at on playmat_private.duel_accounts (registered_at);

create or replace function playmat_private.register_duel_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from playmat_private.duel_accounts
      where user_id = new.id and username = (new.raw_app_meta_data ->> 'duel_username')) then
    return new;
  end if;

  -- Serialize new duel registrations so bursts cannot bypass the hourly cap.
  perform pg_advisory_xact_lock(58063017);
  if (select count(*) from playmat_private.duel_accounts
      where registered_at > now() - interval '1 hour') >= 30 then
    raise exception 'Duel registration limit reached';
  end if;

  insert into playmat_private.duel_accounts (user_id, username)
  values (new.id, new.raw_app_meta_data ->> 'duel_username');
  return new;
end;
$$;
revoke all on function playmat_private.register_duel_account() from public, anon, authenticated;

-- Auth can write app metadata after the initial insert.
create or replace trigger playmat_register_duel_account
after insert or update of raw_app_meta_data on auth.users
for each row when ((new.raw_app_meta_data ->> 'duel_username') is not null)
execute function playmat_private.register_duel_account();

-- The edge function resolves sign-in identifiers without exposing recovery emails.
create function public.playmat_duel_account_email(account_username text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.email
  from playmat_private.duel_accounts a
  join auth.users u on u.id = a.user_id
  where a.username = account_username
$$;
revoke all on function public.playmat_duel_account_email(text) from public, anon, authenticated;
grant execute on function public.playmat_duel_account_email(text) to service_role;
