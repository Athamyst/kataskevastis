-- Κριτικές πελατών. Γράφει μόνο όποιος έστειλε αίτημα που έφτασε στον επαγγελματία
-- και τίποτα δεν δημοσιεύεται πριν το εγκρίνει ο διαχειριστής.

alter table public.pros
  add column rating_avg numeric(2, 1),
  add column rating_count int not null default 0;
alter table public.requests add column review_asked_at timestamptz;

-- Προσωπικοί σύνδεσμοι για κριτική. Κρατάμε μόνο το hash τους, όπως στην επιβεβαίωση.
create table public.review_invites (
  hash text primary key,
  request_id uuid not null references public.requests (id) on delete cascade
);
create index on public.review_invites (request_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.pros (id) on delete cascade,
  request_id uuid references public.requests (id) on delete set null, -- το αίτημα σβήνεται στους 12 μήνες, η κριτική μένει
  specialty text not null references public.specialties (slug),
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 20 and 1500),
  author_name text not null check (char_length(author_name) between 2 and 60),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  status_reason text,
  consent_version text not null,
  created_at timestamptz not null default now(),
  unique (request_id, pro_id)
);
create index on public.reviews (pro_id, created_at desc);

-- Ο μέσος όρος υπολογίζεται μόνο από δημοσιευμένες κριτικές.
create function public.update_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  p uuid := coalesce(new.pro_id, old.pro_id);
begin
  update public.pros set (rating_avg, rating_count) =
    (select round(avg(rating), 1), count(*) from public.reviews where pro_id = p and status = 'approved')
  where id = p;
  return null;
end $$;
create trigger update_rating after insert or update or delete on public.reviews for each row execute function public.update_rating();

-- ---------------------------------------------------------------- πελάτης (μόνο server)

-- Ίδια με πριν, με προσθήκη: αποθηκεύει και τον σύνδεσμο κριτικής όταν το αίτημα φτάσει σε κάποιον.
drop function public.confirm_request(text);
create function public.confirm_request(p_hash text, p_review_hash text default null) returns jsonb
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
  if p_review_hash is not null and found_pros <> '[]' then
    insert into public.review_invites (hash, request_id) values (p_review_hash, r.id);
  end if;

  return jsonb_build_object('already', false, 'pros', found_pros, 'request', jsonb_build_object(
    'specialty', (select label from public.specialties where slug = r.specialty),
    'area', (select label from public.areas where slug = r.area),
    'city', r.city, 'description', r.description, 'name', r.name, 'email', r.email));
end $$;

-- Τι βλέπει ο πελάτης όταν ανοίγει τον σύνδεσμο κριτικής.
create function public.review_form(p_hash text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'specialty', s.label, 'date', r.confirmed_at, 'name', r.name,
    'pros', (
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name, 'status', v.status) order by p.display_name)
      from public.request_matches m
      join public.pros p on p.id = m.pro_id
      left join public.reviews v on v.request_id = r.id and v.pro_id = p.id
      where m.request_id = r.id))
  from public.review_invites i
  join public.requests r on r.id = i.request_id
  join public.specialties s on s.slug = r.specialty
  where i.hash = p_hash;
$$;

create function public.submit_review(
  p_hash text, p_pro uuid, p_rating int, p_body text, p_name text, p_consent_version text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.requests;
begin
  select q.* into r from public.review_invites i
  join public.requests q on q.id = i.request_id
  join public.request_matches m on m.request_id = q.id and m.pro_id = p_pro
  where i.hash = p_hash;
  if not found then raise exception 'expired'; end if;
  if exists (select 1 from auth.users where id = p_pro and lower(email) = r.email) then raise exception 'own_review'; end if;

  insert into public.reviews as v (pro_id, request_id, specialty, rating, body, author_name, consent_version)
  values (p_pro, r.id, r.specialty, p_rating, btrim(p_body), btrim(p_name), p_consent_version)
  -- Κριτική που απορρίφθηκε μπορεί να διορθωθεί και να ξαναϋποβληθεί.
  on conflict (request_id, pro_id) do update set rating = excluded.rating, body = excluded.body, author_name = excluded.author_name,
    consent_version = excluded.consent_version, status = 'pending', status_reason = null, created_at = now()
  where v.status = 'rejected';
  if not found then raise exception 'already_reviewed'; end if;
end $$;

-- ---------------------------------------------------------------- διαχειριστής

create function public.decide_review(p_review uuid, p_status text, p_reason text)
returns table (author_email text, author_name text, pro_email text, pro_name text, pro_id uuid)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_status not in ('approved', 'rejected') then raise exception 'bad_status'; end if;
  if p_status = 'rejected' and char_length(btrim(coalesce(p_reason, ''))) < 10 then raise exception 'reason_required'; end if;

  update public.reviews set status = p_status, status_reason = case when p_status = 'rejected' then btrim(p_reason) end where id = p_review;
  if not found then raise exception 'not_found'; end if;

  return query select r.email, v.author_name, u.email::text, p.display_name, p.id
    from public.reviews v
    join public.pros p on p.id = v.pro_id
    join auth.users u on u.id = p.id
    left join public.requests r on r.id = v.request_id
    where v.id = p_review;
end $$;

create or replace function public.daily_maintenance() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.requests
  where (confirmed_at is null and created_at < now() - interval '7 days')
     or created_at < now() - interval '12 months';
  return jsonb_build_object(
    'pending_pros', (select count(*) from public.pro_private v join public.pros p on p.id = v.pro_id
                     where v.needs_review and p.status in ('pending', 'approved')),
    'unapproved_photos', (select count(*) from public.pro_photos where not approved),
    'pending_reviews', (select count(*) from public.reviews where status = 'pending'),
    'requests_24h', (select count(*) from public.requests where confirmed_at > now() - interval '24 hours'),
    'unmatched_24h', (select count(*) from public.requests where status = 'unmatched' and confirmed_at > now() - interval '24 hours'));
end $$;

-- ---------------------------------------------------------------- δικαιώματα

alter table public.reviews enable row level security;
alter table public.review_invites enable row level security;
revoke all on public.reviews, public.review_invites from anon, authenticated;
grant select (id, pro_id, specialty, rating, body, author_name, status, created_at) on public.reviews to anon;
grant select (id, pro_id, request_id, specialty, rating, body, author_name, status, status_reason, created_at) on public.reviews to authenticated;
grant all on public.reviews, public.review_invites to service_role;

create policy "read" on public.reviews for select using ((status = 'approved' and public.is_approved(pro_id)) or public.is_admin());

revoke execute on function public.update_rating(), public.confirm_request(text, text), public.review_form(text),
  public.submit_review(text, uuid, int, text, text, text), public.decide_review(uuid, text, text) from public, anon, authenticated;
grant execute on function public.confirm_request(text, text), public.review_form(text),
  public.submit_review(text, uuid, int, text, text, text) to service_role;
grant execute on function public.decide_review(uuid, text, text) to authenticated;
