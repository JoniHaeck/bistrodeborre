-- Melding in het boekingsformulier vanaf een bepaald aantal personen (bv. huisregels voor grotere tafels).
alter table public.settings
  add column groepsmelding text check (char_length(groepsmelding) <= 300),
  add column groepsmelding_vanaf int check (groepsmelding_vanaf between 1 and 100);

-- Het returntype wijzigt, dus de functie opnieuw aanmaken.
drop function public.get_public_settings(uuid);
create function public.get_public_settings(p_restaurant_id uuid)
returns table (
  restaurant_naam text,
  slot_minuten int,
  max_groepsgrootte int,
  boekingshorizon_dagen int,
  widget_primaire_kleur text,
  widget_lettertype text,
  logo_url text,
  menu_link text,
  groepsmelding text,
  groepsmelding_vanaf int
)
language sql
security definer
set search_path = public
stable
as $$
  select r.naam, s.slot_minuten, s.max_groepsgrootte, s.boekingshorizon_dagen,
         s.widget_primaire_kleur, s.widget_lettertype, s.logo_url, s.menu_link,
         s.groepsmelding, s.groepsmelding_vanaf
  from public.restaurants r
  join public.settings s on s.restaurant_id = r.id
  where r.id = p_restaurant_id;
$$;

revoke execute on function public.get_public_settings(uuid) from public, anon, authenticated;
grant execute on function public.get_public_settings(uuid) to service_role;

update public.settings
set groepsmelding = '(max 4 gerechten per tafel, 1 rekening per tafel)', groepsmelding_vanaf = 4
where restaurant_id = (select id from public.restaurants where slug = 'bistro-de-borre');
