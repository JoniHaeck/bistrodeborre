create table public.dagmeldingen (
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  datum date not null,
  tekst text not null check (char_length(btrim(tekst)) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, datum)
);

create trigger trg_dagmeldingen_updated_at
  before update on public.dagmeldingen
  for each row execute function public.set_updated_at();

alter table public.dagmeldingen enable row level security;
create policy "leden dagmeldingen" on public.dagmeldingen for all to authenticated
  using (public.is_lid(restaurant_id)) with check (public.is_lid(restaurant_id));
revoke all on public.dagmeldingen from anon;
grant select, insert, update, delete on public.dagmeldingen to authenticated;
