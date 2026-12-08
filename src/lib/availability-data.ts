import { createServiceRoleClient } from "@/lib/supabase/service";
import { normaliseerTijd, slotSleutel, voegDagenToe, type AvailabilityContext } from "@/lib/availability";
import { vandaagIn } from "@/lib/time";

/** Laadt alles wat de beschikbaarheidslogica nodig heeft voor één restaurant. Enkel server-side gebruiken. */
export async function laadAvailabilityContext(restaurant: {
  id: string;
  tijdzone: string;
}): Promise<AvailabilityContext> {
  const { id: restaurantId, tijdzone } = restaurant;
  const supabase = createServiceRoleClient();
  const nu = new Date();
  const vandaag = vandaagIn(tijdzone, nu);

  const { data: instellingen, error: instErr } = await supabase
    .from("settings")
    .select("slot_minuten, standaard_capaciteit, max_groepsgrootte, boekingshorizon_dagen, min_voorboekingsuren")
    .eq("restaurant_id", restaurantId)
    .single();
  if (instErr) throw instErr;

  const tot = voegDagenToe(vandaag, instellingen.boekingshorizon_dagen);

  const [shiften, uitzonderingen, bezet] = await Promise.all([
    supabase.from("shift_templates").select("*").eq("restaurant_id", restaurantId).eq("actief", true),
    supabase.from("date_exceptions").select("*").eq("restaurant_id", restaurantId).gte("datum", vandaag).lte("datum", tot),
    supabase.rpc("get_bezetting", { p_restaurant_id: restaurantId, p_van: vandaag, p_tot: tot }),
  ]);
  if (shiften.error) throw shiften.error;
  if (uitzonderingen.error) throw uitzonderingen.error;
  if (bezet.error) throw bezet.error;

  const bezetting: AvailabilityContext["bezetting"] = {};
  for (const rij of bezet.data) {
    bezetting[slotSleutel(rij.datum, normaliseerTijd(rij.tijdslot))] = Number(rij.aantal_bezet);
  }

  return {
    instellingen,
    shiften: shiften.data,
    uitzonderingen: uitzonderingen.data,
    bezetting,
    nu,
    tijdzone,
  };
}

export type PubliekeInstellingen = {
  restaurant_naam: string;
  max_groepsgrootte: number;
  widget_primaire_kleur: string;
  widget_lettertype: string;
  logo_url: string | null;
  menu_link: string | null;
  groepsmelding: string | null;
  groepsmelding_vanaf: number | null;
};

export async function laadPubliekeInstellingen(restaurantId: string): Promise<PubliekeInstellingen> {
  const { data, error } = await createServiceRoleClient()
    .rpc("get_public_settings", { p_restaurant_id: restaurantId })
    .single();
  if (error) throw error;
  return data;
}
