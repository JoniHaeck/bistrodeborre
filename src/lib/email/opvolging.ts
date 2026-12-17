import { voegDagenToe } from "@/lib/availability";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { vandaagIn } from "@/lib/time";
import { formatInTimeZone } from "date-fns-tz";
import { laadMailInstellingen, stuurOpvolgmail } from "./send";

/** Lokaal uur vanaf wanneer de opvolgmail vertrekt, zodat gasten hem niet 's nachts krijgen. */
export const OPVOLG_UUR = 10;

type Resultaat = { verstuurd: number; mislukt: number };

/** Verstuurt opvolgmails voor alle restaurants die ze aanzetten. Een fout bij één restaurant stopt de andere niet. */
export async function verwerkOpvolgmails(nu: Date = new Date()) {
  const { data: restaurants, error } = await createServiceRoleClient()
    .from("settings")
    .select("restaurant_id")
    .eq("opvolgmail_actief", true);
  if (error) throw error;

  const totaal: Resultaat & { restaurants: number; fouten: number } = { verstuurd: 0, mislukt: 0, restaurants: 0, fouten: 0 };
  for (const { restaurant_id } of restaurants ?? []) {
    try {
      const r = await verwerkOpvolgmailsVoorRestaurant(restaurant_id, nu);
      totaal.verstuurd += r.verstuurd;
      totaal.mislukt += r.mislukt;
      totaal.restaurants++;
    } catch (e) {
      totaal.fouten++;
      console.error(`Opvolgmails mislukt voor restaurant ${restaurant_id}`, e);
    }
  }
  return totaal;
}

/**
 * Stuurt de dag na het bezoek (vanaf OPVOLG_UUR lokale tijd) een opvolgmail naar gasten die als
 * "aangekomen" gemarkeerd zijn. Elke reservatie wordt eerst atomair geclaimd via opvolgmail_sent_at,
 * zodat gelijktijdige runs nooit dubbel versturen.
 */
export async function verwerkOpvolgmailsVoorRestaurant(restaurantId: string, nu: Date = new Date()): Promise<Resultaat> {
  const { ctx, opvolgmailActief, tijdzone } = await laadMailInstellingen(restaurantId);
  if (!opvolgmailActief) return { verstuurd: 0, mislukt: 0 };
  if (Number(formatInTimeZone(nu, tijdzone, "H")) < OPVOLG_UUR) return { verstuurd: 0, mislukt: 0 };

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .eq("status", "aangekomen")
    .is("opvolgmail_sent_at", null)
    .neq("email", "")
    .eq("datum", voegDagenToe(vandaagIn(tijdzone, nu), -1));
  if (error) throw error;

  let verstuurd = 0;
  let mislukt = 0;
  for (const r of data ?? []) {
    const { data: geclaimd } = await supabase
      .from("reservations")
      .update({ opvolgmail_sent_at: nu.toISOString() })
      .eq("id", r.id)
      .is("opvolgmail_sent_at", null)
      .select("id");
    if (!geclaimd?.length) continue;

    if (await stuurOpvolgmail(r, ctx)) {
      verstuurd++;
    } else {
      mislukt++;
      await supabase.from("reservations").update({ opvolgmail_sent_at: null }).eq("id", r.id);
    }
  }
  return { verstuurd, mislukt };
}
