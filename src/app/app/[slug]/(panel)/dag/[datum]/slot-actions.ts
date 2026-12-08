"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActieState } from "@/components/admin/ActieFormulier";
import { adminContext } from "@/lib/admin/auth";
import { laadDagContext } from "@/lib/admin/data";
import { getSlotsVoorDatum } from "@/lib/availability";
import { vandaagIn } from "@/lib/time";
import { maakUitzondering } from "../../shiften/actions";

const schema = z.object({
  datum: z.iso.date(),
  shiftId: z.string().uuid(),
  tijdslot: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
});

export async function sluitKwartier(
  slug: string, datum: string, shiftId: string, tijdslot: string, formData: FormData,
): Promise<ActieState> {
  const parsed = schema.safeParse({ datum, shiftId, tijdslot });
  if (!parsed.success) return { fout: "Ongeldig kwartier." };
  const { db, restaurant } = await adminContext(slug);
  if (datum < vandaagIn(restaurant.tijdzone)) return { fout: "Een kwartier in het verleden kan niet worden afgesloten." };
  const ctx = await laadDagContext(db, restaurant, datum);
  const slot = getSlotsVoorDatum(datum, ctx).find((s) => s.shiftId === shiftId && s.tijdslot === tijdslot);
  if (!slot) return { fout: "Dit kwartier bestaat niet meer in de gekozen shift." };
  if (slot.gesloten) return { fout: "Dit kwartier is al afgesloten. Vernieuw het overzicht." };

  const uitzondering = new FormData();
  uitzondering.set("datum", datum);
  uitzondering.set("shift_id", shiftId);
  uitzondering.set("soort", "slots");
  uitzondering.set("tijdsloten", tijdslot);
  uitzondering.set("capaciteit", "");
  if (formData.get("bevestig") === "ja") uitzondering.set("bevestig", "ja");
  return maakUitzondering(slug, uitzondering);
}

export async function openKwartier(
  slug: string, datum: string, shiftId: string, tijdslot: string, id: string,
): Promise<ActieState> {
  if (!schema.safeParse({ datum, shiftId, tijdslot }).success || !z.string().uuid().safeParse(id).success) {
    return { fout: "Ongeldige blokkering." };
  }
  const { db, restaurant } = await adminContext(slug);
  if (datum < vandaagIn(restaurant.tijdzone)) return { fout: "Een kwartier in het verleden kan niet worden aangepast." };
  const { data: uitzondering, error } = await db.from("date_exceptions").select("*")
    .eq("restaurant_id", restaurant.id).eq("id", id).eq("datum", datum).eq("shift_template_id", shiftId).maybeSingle();
  if (error) {
    console.error("Kwartierblokkering ophalen mislukt", error);
    return { fout: "De blokkering kon niet worden opgehaald." };
  }
  const tijden = uitzondering?.geblokkeerde_tijdsloten;
  if (!uitzondering || uitzondering.periode_id || uitzondering.gesloten || uitzondering.geblokkeerd ||
      uitzondering.afwijkende_capaciteit !== null || uitzondering.opmerking !== null ||
      !tijden || tijden.length !== 1 || tijden[0].slice(0, 5) !== tijdslot) {
    return { fout: "Deze blokkering kan hier niet afzonderlijk worden opgeheven. Gebruik de uitzonderingen bij Shiften." };
  }
  const { data: verwijderd, error: verwijderFout } = await db.from("date_exceptions").delete()
    .eq("id", id).eq("restaurant_id", restaurant.id).eq("datum", datum).eq("shift_template_id", shiftId)
    .is("periode_id", null).eq("gesloten", false).eq("geblokkeerd", false)
    .is("afwijkende_capaciteit", null).is("opmerking", null).filter("geblokkeerde_tijdsloten", "eq", `{${tijden[0]}}`)
    .select("id");
  if (verwijderFout) {
    console.error("Kwartierblokkering verwijderen mislukt", verwijderFout);
    return { fout: "De blokkering kon niet worden opgeheven." };
  }
  if (!verwijderd.length) return { fout: "De blokkering is intussen gewijzigd. Vernieuw het overzicht." };
  revalidatePath(`/app/${slug}`, "layout");
  return { ok: "Blokkering opgeheven. Andere sluitingen en de capaciteit blijven gelden." };
}
