-- Kanál pre rodičov OK Častkovce – ostrá verzia na Supabase (Postgres + Auth + Storage). Spustiť v SQL editore projektu.
-- Prihlásenie: Supabase Auth, e-mail bez hesla (Magic Link), šablóna mailu = src/rodicia/maily/prihlasenie.html
--   ({{odkaz}} nahradiť {{ .ConfirmationURL }}, {{email}} -> {{ .Email }}).
-- Každá tabuľka má RLS: rodič vidí len kanály kategórií svojich detí, píše len za seba; platby potvrdzuje len správca.

-- ---------- tabuľky ----------
create table if not exists public.rodicia (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  meno text not null check (char_length(meno) between 3 and 80),
  foto_url text,
  suhlas_at timestamptz not null default now(),          -- súhlas so spracovaním údajov pri vytvorení účtu
  notif jsonb not null default '{"fees": true, "schedule": true, "chat": false}',
  created_at timestamptz not null default now()
);

create table if not exists public.deti (
  id bigint generated always as identity primary key,
  rodic_id uuid not null references public.rodicia (id) on delete cascade,
  meno text not null check (char_length(meno) between 3 and 80),
  kategoria text not null,
  schvalene boolean not null default false,               -- do kanála kategórie až po schválení trénerom alebo správcom                                -- slug tímu z webu, napr. u11-pripravka (id dieťaťa ide do variabilného symbolu: rrmm + id na 4 číslice)
  created_at timestamptz not null default now()
);
create index if not exists deti_kategoria on public.deti (kategoria);

create table if not exists public.spravcovia (user_id uuid primary key references auth.users (id) on delete cascade);

-- tréneri: kategórie, ktoré trénujú; v nich spravujú všetko (harmonogram, správy, schvaľovanie rodičov, info o kluboch). Schvaľuje správca.
create table if not exists public.treneri (
  user_id uuid not null references public.rodicia (id) on delete cascade,
  kategoria text not null,
  schvalene boolean not null default false,
  primary key (user_id, kategoria)
);

-- info o kluboch súperov (zaujímavosť, tip na cestu), ktoré dopĺňa tréner alebo správca
create table if not exists public.kluby_info (
  klub_id text primary key,                               -- id klubu na Sportnete
  fakt text check (char_length(fakt) <= 600),
  tip text check (char_length(tip) <= 600),
  upravil uuid references auth.users (id),
  updated_at timestamptz not null default now()
);

create table if not exists public.spravy (
  id bigint generated always as identity primary key,
  kategoria text not null,
  autor uuid not null default auth.uid() references public.rodicia (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 2000),
  karta jsonb,                                            -- odkaz na udalosť harmonogramu alebo balík štadióna
  pripnute boolean not null default false,                -- oznam trénera hore v kanáli
  created_at timestamptz not null default now()
);
create index if not exists spravy_kat on public.spravy (kategoria, created_at desc);

create table if not exists public.harmonogram (
  id bigint generated always as identity primary key,
  kategoria text not null,
  datum date not null,
  od time not null,
  do time check (do is null or do > od),
  typ text not null default 'trening' check (typ in ('trening', 'zapas', 'zraz', 'odvoz', 'ine')),
  nazov text not null check (char_length(nazov) between 2 and 120),
  miesto text not null,                                   -- id ihriska z data/ihriska.json, 'vonku' alebo 'ine'
  miesto_text text,
  poznamka text check (char_length(poznamka) <= 1000),
  autor uuid not null default auth.uid() references public.rodicia (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists harm_kat_datum on public.harmonogram (kategoria, datum);
create index if not exists harm_miesto_datum on public.harmonogram (miesto, datum);

-- členské: nastavenie (jeden riadok), sumy podľa kategórie, potvrdené platby, záznam odoslaných mailov
create table if not exists public.clenske_nastavenie (
  id boolean primary key default true check (id),
  prijemca text not null default 'Obecný klub Častkovce',
  iban text,                                              -- doplní klub
  den_splatnosti int not null default 15 check (den_splatnosti between 1 and 28),
  dni_vopred int not null default 5 check (dni_vopred between 1 and 14),
  check (dni_vopred < den_splatnosti)
);
insert into public.clenske_nastavenie (id) values (true) on conflict do nothing;

create table if not exists public.clenske_sumy (kategoria text primary key, suma numeric(8, 2) check (suma >= 0));

create table if not exists public.clenske_platby (
  dieta_id bigint not null references public.deti (id) on delete cascade,
  mesiac date not null check (extract(day from mesiac) = 1),
  zaplatene_at timestamptz not null default now(),
  potvrdil uuid references auth.users (id),
  primary key (dieta_id, mesiac)
);

create table if not exists public.maily_log (
  dieta_id bigint not null references public.deti (id) on delete cascade,
  mesiac date not null,
  druh text not null check (druh in ('pripomienka', 'splatnost')),
  odoslane_at timestamptz not null default now(),
  primary key (dieta_id, mesiac, druh)                    -- ten istý mail nepôjde dvakrát ani pri opakovanom spustení
);

-- ---------- pomocné funkcie (security definer, aby sa v politikách nezacyklili) ----------
create or replace function public.moje_kategorie() returns setof text language sql stable security definer set search_path = public as
  $$ select kategoria from deti where rodic_id = auth.uid() and schvalene
     union select kategoria from treneri where user_id = auth.uid() and schvalene $$;
create or replace function public.trenuje(kat text) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from treneri where user_id = auth.uid() and kategoria = kat and schvalene) $$;
create or replace function public.je_spravca() returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from spravcovia where user_id = auth.uid()) $$;

create or replace function public.nastav_updated_at() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists harm_updated_at on public.harmonogram;
create trigger harm_updated_at before update on public.harmonogram for each row execute function public.nastav_updated_at();

-- (e) pomocné funkcie len pre prihlásených
revoke execute on function public.moje_kategorie() from public, anon;
revoke execute on function public.je_spravca() from public, anon;
revoke execute on function public.trenuje(text) from public, anon;
grant execute on function public.trenuje(text) to authenticated;
grant execute on function public.moje_kategorie() to authenticated;
grant execute on function public.je_spravca() to authenticated;

-- ---------- RLS ----------
alter table public.rodicia enable row level security;
alter table public.deti enable row level security;
alter table public.spravcovia enable row level security;
alter table public.treneri enable row level security;
alter table public.kluby_info enable row level security;
alter table public.spravy enable row level security;
alter table public.harmonogram enable row level security;
alter table public.clenske_nastavenie enable row level security;
alter table public.clenske_sumy enable row level security;
alter table public.clenske_platby enable row level security;
alter table public.maily_log enable row level security;

-- rodičia: vlastný profil; mená a fotky rodičov z tej istej kategórie (kvôli kanálu)
drop policy if exists rodicia_select on public.rodicia;
create policy rodicia_select on public.rodicia for select to authenticated using (
  id = auth.uid() or public.je_spravca()
  or exists (select 1 from deti d where d.rodic_id = rodicia.id and d.kategoria in (select public.moje_kategorie())));
drop policy if exists rodicia_insert on public.rodicia;
create policy rodicia_insert on public.rodicia for insert to authenticated with check (id = auth.uid() and email = auth.jwt() ->> 'email');
drop policy if exists rodicia_update on public.rodicia;
create policy rodicia_update on public.rodicia for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and email = auth.jwt() ->> 'email');

-- deti: vlastné spravuje rodič; spoluhráčov v tej istej kategórii vidí (meno pri správe „rodič: Tomáš (U11)“)
drop policy if exists deti_select on public.deti;
create policy deti_select on public.deti for select to authenticated using (rodic_id = auth.uid() or public.je_spravca() or kategoria in (select public.moje_kategorie()));
drop policy if exists deti_insert on public.deti;
create policy deti_insert on public.deti for insert to authenticated with check (rodic_id = auth.uid() and not schvalene);
-- zmena kategórie vráti dieťa na schválenie; schvaľuje správca
drop policy if exists deti_update on public.deti;
create policy deti_update on public.deti for update to authenticated using (rodic_id = auth.uid() or public.je_spravca() or public.trenuje(kategoria)) with check (public.je_spravca() or public.trenuje(kategoria) or (rodic_id = auth.uid() and not schvalene));
drop policy if exists deti_delete on public.deti;
create policy deti_delete on public.deti for delete to authenticated using (rodic_id = auth.uid());

drop policy if exists spravcovia_select on public.spravcovia;
create policy spravcovia_select on public.spravcovia for select to authenticated using (user_id = auth.uid());

-- kanál a harmonogram: len kategórie vlastných detí (správca všetky)
drop policy if exists spravy_select on public.spravy;
create policy spravy_select on public.spravy for select to authenticated using (public.je_spravca() or kategoria in (select public.moje_kategorie()));
drop policy if exists spravy_insert on public.spravy;
create policy spravy_insert on public.spravy for insert to authenticated with check (autor = auth.uid() and (public.je_spravca() or kategoria in (select public.moje_kategorie())) and (not pripnute or public.je_spravca() or public.trenuje(kategoria)));
drop policy if exists spravy_pin on public.spravy;
create policy spravy_pin on public.spravy for update to authenticated using (public.je_spravca() or public.trenuje(kategoria)) with check (public.je_spravca() or public.trenuje(kategoria));
drop policy if exists spravy_delete on public.spravy;
create policy spravy_delete on public.spravy for delete to authenticated using (autor = auth.uid() or public.je_spravca() or public.trenuje(kategoria));

drop policy if exists harm_select on public.harmonogram;
create policy harm_select on public.harmonogram for select to authenticated using (public.je_spravca() or kategoria in (select public.moje_kategorie()));
drop policy if exists harm_insert on public.harmonogram;
create policy harm_insert on public.harmonogram for insert to authenticated with check (autor = auth.uid() and (public.je_spravca() or kategoria in (select public.moje_kategorie())));
drop policy if exists harm_update on public.harmonogram;
create policy harm_update on public.harmonogram for update to authenticated using (autor = auth.uid() or public.je_spravca() or public.trenuje(kategoria)) with check (public.je_spravca() or public.trenuje(kategoria) or (autor = auth.uid() and kategoria in (select public.moje_kategorie())));
drop policy if exists harm_delete on public.harmonogram;
create policy harm_delete on public.harmonogram for delete to authenticated using (autor = auth.uid() or public.je_spravca() or public.trenuje(kategoria));

-- členské: nastavenie a sumy číta každý prihlásený, mení správca; platby vidí rodič svojich detí, potvrdzuje správca
drop policy if exists nast_select on public.clenske_nastavenie;
create policy nast_select on public.clenske_nastavenie for select to authenticated using (true);
drop policy if exists nast_update on public.clenske_nastavenie;
create policy nast_update on public.clenske_nastavenie for update to authenticated using (public.je_spravca()) with check (public.je_spravca());
drop policy if exists sumy_select on public.clenske_sumy;
create policy sumy_select on public.clenske_sumy for select to authenticated using (true);
drop policy if exists sumy_write on public.clenske_sumy;
create policy sumy_write on public.clenske_sumy for all to authenticated using (public.je_spravca()) with check (public.je_spravca());
drop policy if exists platby_select on public.clenske_platby;
create policy platby_select on public.clenske_platby for select to authenticated using (
  public.je_spravca() or exists (select 1 from deti d where d.id = dieta_id and d.rodic_id = auth.uid()));
drop policy if exists platby_write on public.clenske_platby;
create policy platby_write on public.clenske_platby for all to authenticated using (public.je_spravca()) with check (public.je_spravca());
-- tréneri: o kategóriu požiada každý za seba, schvaľuje a odoberá správca
drop policy if exists treneri_select on public.treneri;
create policy treneri_select on public.treneri for select to authenticated using (true);
drop policy if exists treneri_insert on public.treneri;
create policy treneri_insert on public.treneri for insert to authenticated with check (user_id = auth.uid() and not schvalene);
drop policy if exists treneri_spravca on public.treneri;
create policy treneri_spravca on public.treneri for all to authenticated using (public.je_spravca()) with check (public.je_spravca());
-- info o kluboch: číta každý prihlásený, píše schválený tréner alebo správca
drop policy if exists kluby_select on public.kluby_info;
create policy kluby_select on public.kluby_info for select to authenticated using (true);
drop policy if exists kluby_write on public.kluby_info;
create policy kluby_write on public.kluby_info for all to authenticated using (public.je_spravca() or exists (select 1 from public.treneri where user_id = auth.uid() and schvalene)) with check (public.je_spravca() or exists (select 1 from public.treneri where user_id = auth.uid() and schvalene));
-- maily_log: len služobný kľúč odosielacej funkcie (žiadna politika = rodič nevidí nič)

-- ---------- fotky rodičov (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotky-rodicov', 'fotky-rodicov', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists fotky_read on storage.objects;
create policy fotky_read on storage.objects for select to authenticated using (bucket_id = 'fotky-rodicov' and (
  (storage.foldername(name))[1] = auth.uid()::text or public.je_spravca()
  or exists (select 1 from public.deti d where d.rodic_id::text = (storage.foldername(name))[1] and d.kategoria in (select public.moje_kategorie()))));
drop policy if exists fotky_write on storage.objects;
create policy fotky_write on storage.objects for insert to authenticated with check (bucket_id = 'fotky-rodicov' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists fotky_update on storage.objects;
create policy fotky_update on storage.objects for update to authenticated using (bucket_id = 'fotky-rodicov' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists fotky_delete on storage.objects;
create policy fotky_delete on storage.objects for delete to authenticated using (bucket_id = 'fotky-rodicov' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- automatické maily: každý deň ráno zavolať funkciu clenske-pripomienky ----------
-- (rozšírenia pg_cron a pg_net zapnúť v Database > Extensions; <PROJEKT> a <CRON_TAJOMSTVO> doplniť)
-- každú hodinu 6:00 – 10:00 UTC (7 – 11 h v zime); funkcia sama zistí, či je dnes 10. (pripomienka) alebo 15. (deň splatnosti),
-- čo už odišlo, druhýkrát nepošle (maily_log) a čo zlyhalo, skúsi o hodinu znova
-- select cron.schedule('clenske-pripomienky', '0 6-10 * * *', $$
--   select net.http_post(url := 'https://<PROJEKT>.supabase.co/functions/v1/clenske-pripomienky',
--     headers := jsonb_build_object('Authorization', 'Bearer <CRON_TAJOMSTVO>', 'Content-Type', 'application/json'), body := '{}'::jsonb) $$);
