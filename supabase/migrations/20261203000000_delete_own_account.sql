-- Lets a signed-in user permanently delete their own account (App Store requirement).
-- Deleting the auth user cascades to profiles, and from there to pantry_items,
-- friendships, share_listings and exchange_requests.
create function public.delete_own_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = caller;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
