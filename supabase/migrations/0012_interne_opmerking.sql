-- Interne opmerking: enkel zichtbaar voor beheerders, nooit voor de gast.
alter table public.reservations
  add column interne_opmerking text check (char_length(interne_opmerking) <= 2000);

-- Een interne opmerking aanpassen is geen wijziging van de reservatie zelf: geen log of melding,
-- en de opmerking komt ook niet in de logdetails terecht.
create or replace function public.record_reservation_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_and_notify(new.id, 'aangemaakt', jsonb_build_object('bron', new.bron), 'nieuwe_reservatie');
  elsif tg_op = 'UPDATE' then
    if new.restaurant_id <> old.restaurant_id then
      raise exception 'een reservatie kan niet naar een ander restaurant verhuizen';
    end if;
    if new.status = 'geannuleerd' and old.status <> 'geannuleerd' then
      perform public.log_and_notify(new.id, 'geannuleerd', jsonb_build_object('vorige_status', old.status), 'annulering');
    elsif (to_jsonb(new) - 'updated_at' - 'reminder_sent_at' - 'interne_opmerking')
          is distinct from (to_jsonb(old) - 'updated_at' - 'reminder_sent_at' - 'interne_opmerking') then
      perform public.log_and_notify(new.id, 'gewijzigd', to_jsonb(new) - 'updated_at' - 'reminder_sent_at' - 'interne_opmerking', 'wijziging');
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.record_reservation_change() from public, anon, authenticated;
