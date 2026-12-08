import type { AdminDb } from "@/lib/admin/auth";
import { getSlotsVoorDatum, normaliseerTijd, slotSleutel, type AvailabilityContext } from "@/lib/availability";
import { vatDagSamen, type DagSamenvatting, type ReservatieRij } from "@/lib/admin/periode";

export const STATUSSEN = ["bevestigd", "aangekomen", "no_show", "geannuleerd"] as const;
export type Status = (typeof STATUSSEN)[number];

export const STATUS_LABEL: Record<Status, string> = {
  bevestigd: "Bevestigd",
  aangekomen: "Aangekomen",
  no_show: "No-show",
  geannuleerd: "Geannuleerd",
};

export const WEEKDAGEN = [
  { nr: 1, naam: "Maandag" },
  { nr: 2, naam: "Dinsdag" },
  { nr: 3, naam: "Woensdag" },
  { nr: 4, naam: "Donderdag" },
  { nr: 5, naam: "Vrijdag" },
  { nr: 6, naam: "Zaterdag" },
  { nr: 0, naam: "Zondag" },
];

export const LOG_LABEL: Record<string, string> = {
  aangemaakt: "Aangemaakt",
  gewijzigd: "Gewijzigd",
  geannuleerd: "Geannuleerd",
  mail_bevestiging: "Bevestigingsmail verstuurd",
  mail_melding: "Melding naar restaurant verstuurd",
  mail_herinnering: "Herinneringsmail verstuurd",
  mail_opvolging: "Opvolgmail na bezoek verstuurd",
  mail_bevestiging_mislukt: "Bevestigingsmail mislukt",
  mail_melding_mislukt: "Melding naar restaurant mislukt",
  mail_herinnering_mislukt: "Herinneringsmail mislukt",
  mail_opvolging_mislukt: "Opvolgmail na bezoek mislukt",
};

/**
 * Context voor één datum waarin enkel sluitingen/blokkades meetellen: beheerders mogen ook
 * in het verleden of buiten de boekingshorizon werken. Daarom een "nu" in 1970 en een ruime horizon.
 */
export function laadDagContext(
  db: AdminDb,
  restaurant: { id: string; tijdzone: string },
  datum: string,
): Promise<AvailabilityContext> {
  return laadPeriodeContext(db, restaurant, datum, datum);
}

/** Zoals `laadDagContext`, maar voor alle datums van `van` tot en met `tot`. */
export async function laadPeriodeContext(
  db: AdminDb,
  restaurant: { id: string; tijdzone: string },
  van: string,
  tot: string,
): Promise<AvailabilityContext> {
  const restaurantId = restaurant.id;
  const [instellingen, shiften, uitzonderingen, bezet] = await Promise.all([
    db
      .from("settings")
      .select("slot_minuten, standaard_capaciteit, max_groepsgrootte")
      .eq("restaurant_id", restaurantId)
      .single(),
    db.from("shift_templates").select("*").eq("restaurant_id", restaurantId).eq("actief", true),
    db.from("date_exceptions").select("*").eq("restaurant_id", restaurantId).gte("datum", van).lte("datum", tot),
    db.rpc("get_bezetting", { p_restaurant_id: restaurantId, p_van: van, p_tot: tot }),
  ]);
  if (instellingen.error) throw instellingen.error;
  if (shiften.error) throw shiften.error;
  if (uitzonderingen.error) throw uitzonderingen.error;
  if (bezet.error) throw bezet.error;

  const bezetting: AvailabilityContext["bezetting"] = {};
  for (const rij of bezet.data) {
    bezetting[slotSleutel(rij.datum, normaliseerTijd(rij.tijdslot))] = Number(rij.aantal_bezet);
  }
  return {
    instellingen: { ...instellingen.data, boekingshorizon_dagen: 100_000, min_voorboekingsuren: 0 },
    shiften: shiften.data,
    uitzonderingen: uitzonderingen.data,
    bezetting,
    nu: new Date(0),
    tijdzone: restaurant.tijdzone,
  };
}

/** Samenvatting (aantallen en bezetting) per dag voor een aaneengesloten reeks datums. */
export async function laadPeriodeOverzicht(
  db: AdminDb,
  restaurant: { id: string; tijdzone: string },
  datums: string[],
): Promise<DagSamenvatting[]> {
  const van = datums[0];
  const tot = datums[datums.length - 1];
  const [ctx, reservaties] = await Promise.all([
    laadPeriodeContext(db, restaurant, van, tot),
    laadReservatieRijen(db, restaurant.id, van, tot),
  ]);
  return datums.map((datum) => vatDagSamen(datum, getSlotsVoorDatum(datum, ctx), reservaties));
}

/** Haalt alle niet-geannuleerde reservaties op, in pagina's om de rijlimiet van de API te omzeilen. */
async function laadReservatieRijen(db: AdminDb, restaurantId: string, van: string, tot: string): Promise<ReservatieRij[]> {
  const PAGINA = 1000;
  const rijen: ReservatieRij[] = [];
  for (let start = 0; ; start += PAGINA) {
    const { data, error } = await db
      .from("reservations")
      .select("datum, shift_template_id, aantal_personen, menu")
      .eq("restaurant_id", restaurantId)
      .gte("datum", van)
      .lte("datum", tot)
      .neq("status", "geannuleerd")
      .order("id")
      .range(start, start + PAGINA - 1);
    if (error) throw error;
    rijen.push(...data);
    if (data.length < PAGINA) return rijen;
  }
}
