"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActieState } from "@/components/admin/ActieFormulier";
import { adminContext } from "@/lib/admin/auth";

export async function bewaarDagmelding(slug: string, datum: string, formData: FormData): Promise<ActieState> {
  const { db, restaurant } = await adminContext(slug);
  if (!z.iso.date().safeParse(datum).success) return { fout: "Ongeldige datum." };
  const tekst = z.string().trim().min(1).max(2000).safeParse(formData.get("tekst"));
  if (!tekst.success) return { fout: "Vul een melding van maximaal 2000 tekens in." };
  const { error } = await db.from("dagmeldingen").upsert(
    { restaurant_id: restaurant.id, datum, tekst: tekst.data },
    { onConflict: "restaurant_id,datum" },
  );
  if (error) {
    console.error("Dagmelding opslaan mislukt", error);
    return { fout: "De dagmelding kon niet worden opgeslagen. Probeer opnieuw." };
  }
  revalidatePath(`/app/${slug}`, "layout");
  return { ok: "Dagmelding opgeslagen." };
}

export async function verwijderDagmelding(slug: string, datum: string): Promise<ActieState> {
  const { db, restaurant } = await adminContext(slug);
  if (!z.iso.date().safeParse(datum).success) return { fout: "Ongeldige datum." };
  const { error } = await db.from("dagmeldingen").delete().eq("restaurant_id", restaurant.id).eq("datum", datum);
  if (error) {
    console.error("Dagmelding verwijderen mislukt", error);
    return { fout: "De dagmelding kon niet worden verwijderd. Probeer opnieuw." };
  }
  revalidatePath(`/app/${slug}`, "layout");
  return { ok: "Dagmelding verwijderd." };
}
