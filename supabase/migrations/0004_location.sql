-- Τοποθεσία έργου από τον χάρτη (προαιρετική). Τρία δεκαδικά, δηλαδή ακρίβεια περίπου 100 μέτρων:
-- αρκεί για προσφορά, χωρίς να δείχνει το ακριβές σπίτι.
alter table public.requests
  add column lat numeric(5, 3) check (lat between 34.5 and 42),
  add column lng numeric(5, 3) check (lng between 19 and 30),
  add constraint requests_location check ((lat is null) = (lng is null));
grant select (lat, lng) on public.requests to authenticated;
