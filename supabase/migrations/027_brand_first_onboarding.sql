-- New accounts always begin in the brand workspace.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  display_name text := coalesce(nullif(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1), 'Brand');
begin
  insert into public.profiles(id, role, plan, profile_complete) values(new.id,'brand','free',false) on conflict(id) do nothing;
  insert into public.brand_profiles(id, name, slug) values(new.id,display_name,'brand-' || new.id) on conflict(id) do nothing;
  return new;
end;
$$;

create table if not exists public.influencer_memberships (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  activated_at timestamptz not null default now()
);
alter table public.influencer_memberships enable row level security;
revoke all on public.influencer_memberships from public, anon, authenticated;
grant select on public.influencer_memberships to authenticated;
drop policy if exists read_own_membership on public.influencer_memberships;
create policy read_own_membership on public.influencer_memberships for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.activate_influencer(display_name text, biography text, content_niche text, platform text, handle text, post_rate numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if not exists(select 1 from public.profiles where id = uid and role = 'brand' and profile_complete for update) then
    raise exception 'Complete your brand profile first.';
  end if;
  if exists(select 1 from public.influencer_memberships where user_id = uid) then return; end if;
  if nullif(trim(display_name),'') is null or nullif(trim(biography),'') is null or nullif(trim(content_niche),'') is null
    or platform is null or platform not in ('instagram','tiktok','youtube')
    or handle is null or handle !~ '^[[:alnum:]_.-]{1,64}$' or post_rate is null or post_rate <= 0 or post_rate::text in ('NaN','Infinity') then
    raise exception 'Add your name, bio, niche, social handle and a positive post rate.';
  end if;
  insert into public.creator_profiles(id,username,name,bio,niche,instagram,tiktok,youtube,rate_post)
    values(uid, 'creator-' || uid, trim(display_name),trim(biography),array[trim(content_niche)],
      case when platform='instagram' then handle end,case when platform='tiktok' then handle end,case when platform='youtube' then handle end,post_rate)
    on conflict(id) do update set name=excluded.name,bio=excluded.bio,niche=excluded.niche,
      instagram=coalesce(excluded.instagram,creator_profiles.instagram), tiktok=coalesce(excluded.tiktok,creator_profiles.tiktok),
      youtube=coalesce(excluded.youtube,creator_profiles.youtube),rate_post=excluded.rate_post;
  insert into public.influencer_memberships(user_id) values(uid);
end;
$$;
revoke all on function public.activate_influencer(text,text,text,text,text,numeric) from public, anon;
grant execute on function public.activate_influencer(text,text,text,text,text,numeric) to authenticated;
