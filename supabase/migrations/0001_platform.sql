-- Πλατφόρμα επαγγελματιών kataskevastis.gr
-- Αρχές:
--   * Ο browser δεν γράφει ποτέ απευθείας σε πίνακες (εκτός από τις φωτογραφίες). Όλα περνούν από functions.
--   * ΑΦΜ, τηλέφωνο και αιτιολογίες μένουν στο pro_private, που δεν το βλέπει το κοινό.
--   * Αιτήματα πελατών γράφονται μόνο από τον server (secret key) και τα βλέπουν μόνο όσοι τα έλαβαν.

create table public.specialties (
  slug text primary key,
  label text not null,
  group_label text not null
);

create table public.areas (
  slug text primary key,
  label text not null,
  group_label text not null
);

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.pros (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 120),
  about text not null check (char_length(about) between 30 and 1500),
  years_experience smallint check (years_experience between 0 and 70),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  created_at timestamptz not null default now()
);

create table public.pro_private (
  pro_id uuid primary key references public.pros (id) on delete cascade,
  afm text not null,
  phone text not null check (phone ~ '^\+?[0-9]{10,14}$'),
  status_reason text,
  needs_review boolean not null default true,
  terms_version text not null,
  terms_accepted_at timestamptz not null default now(),
  last_matched_at timestamptz
);
create unique index pro_private_afm on public.pro_private (afm);

create table public.pro_specialties (
  pro_id uuid references public.pros (id) on delete cascade,
  specialty text references public.specialties (slug),
  primary key (pro_id, specialty)
);
create index on public.pro_specialties (specialty);

create table public.pro_areas (
  pro_id uuid references public.pros (id) on delete cascade,
  area text references public.areas (slug),
  primary key (pro_id, area)
);
create index on public.pro_areas (area);

create table public.pro_photos (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.pros (id) on delete cascade,
  path text not null unique,
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  check (split_part(path, '/', 1) = pro_id::text)
);
create index on public.pro_photos (pro_id);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  specialty text not null references public.specialties (slug),
  area text not null references public.areas (slug),
  city text not null default '' check (char_length(city) <= 80),
  description text not null check (char_length(description) between 20 and 2000),
  timing text not null check (timing in ('amesa', 'mina', 'trimino', 'arg')),
  budget text not null default '' check (char_length(budget) <= 60),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) <= 160 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text not null check (phone ~ '^\+?[0-9]{10,14}$'),
  status text not null default 'unconfirmed' check (status in ('unconfirmed', 'sent', 'unmatched')),
  confirm_hash text unique,
  preferred_pro uuid references public.pros (id) on delete set null,
  consent_version text not null,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);
create index on public.requests (created_at);

create table public.request_matches (
  request_id uuid references public.requests (id) on delete cascade,
  pro_id uuid references public.pros (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, pro_id)
);
create index on public.request_matches (pro_id, created_at desc);

-- ---------------------------------------------------------------- βοηθητικά

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create function public.is_approved(p_pro uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pros where id = p_pro and status = 'approved');
$$;

create function public.has_match(p_request uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.request_matches m
    join public.pros p on p.id = m.pro_id
    where m.request_id = p_request and m.pro_id = (select auth.uid()) and p.status = 'approved'
  );
$$;

create function public.photo_is_public(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pro_photos f
    join public.pros p on p.id = f.pro_id
    where f.path = p_path and f.approved and p.status = 'approved'
  );
$$;

-- Έλεγχος ψηφίου ΑΦΜ (όχι έλεγχος ότι υπάρχει στην ΑΑΔΕ).
create function public.valid_afm(p text) returns boolean
language sql immutable set search_path = '' as $$
  select case when p ~ '^[0-9]{9}$' and p <> '000000000' then
    (select sum(substr(p, i, 1)::int * (1 << (9 - i))) from generate_series(1, 8) i) % 11 % 10 = substr(p, 9, 1)::int
  else false end;
$$;
alter table public.pro_private add constraint pro_private_afm_valid check (public.valid_afm(afm));

-- ---------------------------------------------------------------- επαγγελματίας

create function public.save_profile(
  p_display_name text, p_about text, p_years int, p_afm text, p_phone text,
  p_specialties text[], p_areas text[], p_terms_version text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  old_status text;
  old_afm text;
  new_status text;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if coalesce(array_length(p_specialties, 1), 0) not between 1 and 10 then raise exception 'bad_specialties'; end if;
  if coalesce(array_length(p_areas, 1), 0) not between 1 and 74 then raise exception 'bad_areas'; end if;
  if coalesce(p_terms_version, '') = '' then raise exception 'terms_required'; end if;

  select p.status, v.afm into old_status, old_afm
  from public.pros p join public.pro_private v on v.pro_id = p.id
  where p.id = uid for update of p;

  if old_status = 'suspended' then raise exception 'suspended'; end if;
  -- Μικρές διορθώσεις δεν κατεβάζουν το προφίλ. Αλλαγή ΑΦΜ ή απόρριψη σημαίνει νέο έλεγχο.
  new_status := case when old_status = 'approved' and old_afm = p_afm then 'approved' else 'pending' end;

  insert into public.pros (id, display_name, about, years_experience, status)
  values (uid, btrim(p_display_name), btrim(p_about), p_years, new_status)
  on conflict (id) do update set display_name = excluded.display_name, about = excluded.about,
    years_experience = excluded.years_experience, status = excluded.status;

  insert into public.pro_private as v (pro_id, afm, phone, terms_version)
  values (uid, p_afm, p_phone, p_terms_version)
  on conflict (pro_id) do update set afm = excluded.afm, phone = excluded.phone, needs_review = true,
    terms_accepted_at = case when v.terms_version = excluded.terms_version then v.terms_accepted_at else now() end,
    terms_version = excluded.terms_version;

  delete from public.pro_specialties where pro_id = uid;
  insert into public.pro_specialties select distinct uid, s from unnest(p_specialties) s;
  delete from public.pro_areas where pro_id = uid;
  insert into public.pro_areas select distinct uid, a from unnest(p_areas) a;

  return new_status;
end $$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

create function public.limit_photos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.pros where id = new.pro_id for update;
  if (select count(*) from public.pro_photos where pro_id = new.pro_id) >= 6 then
    raise exception 'too_many_photos';
  end if;
  return new;
end $$;
create trigger limit_photos before insert on public.pro_photos for each row execute function public.limit_photos();

-- ---------------------------------------------------------------- διαχειριστής

create function public.review_pro(p_pro uuid, p_status text, p_reason text) returns table (email text, display_name text)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_status not in ('approved', 'rejected', 'suspended') then raise exception 'bad_status'; end if;
  if p_status <> 'approved' and char_length(btrim(coalesce(p_reason, ''))) < 10 then raise exception 'reason_required'; end if;

  update public.pros set status = p_status where id = p_pro;
  if not found then raise exception 'not_found'; end if;
  update public.pro_private set needs_review = false,
    status_reason = case when p_status = 'approved' then null else btrim(p_reason) end
  where pro_id = p_pro;
  if p_status = 'approved' then
    update public.pro_photos set approved = true where pro_id = p_pro;
  end if;

  return query select u.email::text, p.display_name from public.pros p join auth.users u on u.id = p.id where p.id = p_pro;
end $$;

-- ---------------------------------------------------------------- αιτήματα (μόνο server)

-- Επιβεβαιώνει το αίτημα και το μοιράζει σε έως 5 εγκεκριμένους επαγγελματίες.
-- Σειρά: πρώτα αυτός που διάλεξε ο πελάτης (αν διάλεξε), μετά όσοι έχουν περισσότερο καιρό να λάβουν αίτημα. Καμία πληρωμή δεν επηρεάζει τη σειρά.
create function public.confirm_request(p_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r public.requests;
  found_pros jsonb;
begin
  select * into r from public.requests where confirm_hash = p_hash for update;
  if not found then return null; end if;
  if r.confirmed_at is not null then return jsonb_build_object('already', true); end if;

  with picked as (
    select p.id from public.pros p
    join public.pro_private v on v.pro_id = p.id
    join public.pro_specialties s on s.pro_id = p.id and s.specialty = r.specialty
    join public.pro_areas a on a.pro_id = p.id and a.area = r.area
    where p.status = 'approved'
    order by (p.id = r.preferred_pro) desc nulls last, v.last_matched_at nulls first, random()
    limit 5
    for update of v skip locked
  ), matched as (
    insert into public.request_matches (request_id, pro_id) select r.id, id from picked returning pro_id
  ), stamped as (
    update public.pro_private set last_matched_at = now() where pro_id in (select pro_id from matched) returning pro_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('email', u.email, 'name', p.display_name)), '[]')
  into found_pros
  from stamped t join public.pros p on p.id = t.pro_id join auth.users u on u.id = t.pro_id;

  update public.requests set confirmed_at = now(),
    status = case when found_pros = '[]' then 'unmatched' else 'sent' end
  where id = r.id;

  return jsonb_build_object('already', false, 'pros', found_pros, 'request', jsonb_build_object(
    'specialty', (select label from public.specialties where slug = r.specialty),
    'area', (select label from public.areas where slug = r.area),
    'city', r.city, 'description', r.description, 'name', r.name, 'email', r.email));
end $$;

-- Καθημερινός καθαρισμός και σύνοψη για τον διαχειριστή.
create function public.daily_maintenance() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.requests
  where (confirmed_at is null and created_at < now() - interval '7 days')
     or created_at < now() - interval '12 months';
  return jsonb_build_object(
    'pending_pros', (select count(*) from public.pro_private v join public.pros p on p.id = v.pro_id
                     where v.needs_review and p.status in ('pending', 'approved')),
    'unapproved_photos', (select count(*) from public.pro_photos where not approved),
    'requests_24h', (select count(*) from public.requests where confirmed_at > now() - interval '24 hours'),
    'unmatched_24h', (select count(*) from public.requests where status = 'unmatched' and confirmed_at > now() - interval '24 hours'));
end $$;

-- ---------------------------------------------------------------- δικαιώματα

alter table public.specialties enable row level security;
alter table public.areas enable row level security;
alter table public.admins enable row level security;
alter table public.pros enable row level security;
alter table public.pro_private enable row level security;
alter table public.pro_specialties enable row level security;
alter table public.pro_areas enable row level security;
alter table public.pro_photos enable row level security;
alter table public.requests enable row level security;
alter table public.request_matches enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.specialties, public.areas, public.pros, public.pro_specialties, public.pro_areas, public.pro_photos to anon, authenticated;
grant select on public.pro_private, public.request_matches to authenticated;
grant select (id, specialty, area, city, description, timing, budget, name, email, phone, status, created_at, confirmed_at)
  on public.requests to authenticated;
grant insert (pro_id, path), delete on public.pro_photos to authenticated;
grant all on all tables in schema public to service_role;

create policy "read" on public.specialties for select using (true);
create policy "read" on public.areas for select using (true);
create policy "read" on public.pros for select using (status = 'approved' or id = (select auth.uid()) or public.is_admin());
create policy "read" on public.pro_private for select using (pro_id = (select auth.uid()) or public.is_admin());
create policy "read" on public.pro_specialties for select
  using (public.is_approved(pro_id) or pro_id = (select auth.uid()) or public.is_admin());
create policy "read" on public.pro_areas for select
  using (public.is_approved(pro_id) or pro_id = (select auth.uid()) or public.is_admin());
create policy "read" on public.pro_photos for select
  using ((approved and public.is_approved(pro_id)) or pro_id = (select auth.uid()) or public.is_admin());
create policy "add own" on public.pro_photos for insert to authenticated with check (pro_id = (select auth.uid()));
create policy "delete own" on public.pro_photos for delete to authenticated using (pro_id = (select auth.uid()));
create policy "read" on public.requests for select to authenticated using (public.has_match(id) or public.is_admin());
create policy "read" on public.request_matches for select to authenticated using (pro_id = (select auth.uid()) or public.is_admin());

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin(), public.is_approved(uuid), public.photo_is_public(text) to anon, authenticated;
grant execute on function public.has_match(uuid), public.delete_my_account(), public.review_pro(uuid, text, text),
  public.save_profile(text, text, int, text, text, text[], text[], text) to authenticated;
grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------- φωτογραφίες

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pro-photos', 'pro-photos', false, 3145728, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "photos read" on storage.objects for select using (
  bucket_id = 'pro-photos'
  and (public.photo_is_public(name) or (storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
create policy "photos add own" on storage.objects for insert to authenticated with check (
  bucket_id = 'pro-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos delete own" on storage.objects for delete to authenticated using (
  bucket_id = 'pro-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
