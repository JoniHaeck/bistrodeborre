import { voegDagenToe, weekdagVan, type Slot } from "@/lib/availability";

/** De zeven datums (maandag t.e.m. zondag) van de week waarin `datum` valt. */
export function weekVan(datum: string): string[] {
  const maandag = voegDagenToe(datum, -((weekdagVan(datum) + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => voegDagenToe(maandag, i));
}

/** Alle datums van een maand ("2026-12"). */
export function maandVan(maand: string): string[] {
  const [j, m] = maand.split("-").map(Number);
  const aantal = new Date(Date.UTC(j, m, 0)).getUTCDate();
  return Array.from({ length: aantal }, (_, i) => `${maand}-${String(i + 1).padStart(2, "0")}`);
}

/** "2026-12" + 1 -> "2027-01". */
export function voegMaandenToe(maand: string, maanden: number): string {
  const [j, m] = maand.split("-").map(Number);
  return new Date(Date.UTC(j, m - 1 + maanden, 1)).toISOString().slice(0, 7);
}

/** "2026-12" -> "december 2026". */
export function formatMaand(maand: string): string {
  const [j, m] = maand.split("-").map(Number);
  return new Intl.DateTimeFormat("nl-BE", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(j, m - 1, 1)));
}

export type ReservatieRij = { datum: string; shift_template_id: string | null; aantal_personen: number; menu: boolean };

export type Samenvatting = {
  reservaties: number;
  personen: number;
  menus: number;
  /** Bezette plaatsen in kwartieren die nog boekbaar zijn of waren (niet gesloten/geblokkeerd). */
  bezet: number;
  /** Som van de capaciteit van die kwartieren. */
  capaciteit: number;
  /** Drukste kwartier, relatief t.o.v. zijn capaciteit. */
  piek: { datum: string; tijdslot: string; bezet: number; capaciteit: number } | null;
};

export type ShiftSamenvatting = Samenvatting & { shiftId: string; shiftNaam: string; dicht: boolean };
export type DagSamenvatting = Samenvatting & { datum: string; shiften: ShiftSamenvatting[] };

const isDicht = (s: Slot) => s.gesloten === "gesloten" || s.gesloten === "geblokkeerd";
const graad = (bezet: number, capaciteit: number) => (capaciteit > 0 ? bezet / capaciteit : 0);

function vatSamen(slots: Slot[], reservaties: ReservatieRij[]): Samenvatting {
  const open = slots.filter((s) => !isDicht(s));
  let piek: Samenvatting["piek"] = null;
  for (const s of slots) {
    if (s.bezet === 0) continue;
    if (!piek || graad(s.bezet, s.capaciteit) > graad(piek.bezet, piek.capaciteit)) {
      piek = { datum: s.datum, tijdslot: s.tijdslot, bezet: s.bezet, capaciteit: s.capaciteit };
    }
  }
  return {
    reservaties: reservaties.length,
    personen: reservaties.reduce((t, r) => t + r.aantal_personen, 0),
    menus: reservaties.filter((r) => r.menu).reduce((t, r) => t + r.aantal_personen, 0),
    bezet: open.reduce((t, s) => t + s.bezet, 0),
    capaciteit: open.reduce((t, s) => t + s.capaciteit, 0),
    piek,
  };
}

/** Bezetting en aantallen van één dag, in totaal en per shift. */
export function vatDagSamen(datum: string, slots: Slot[], reservaties: ReservatieRij[]): DagSamenvatting {
  const dagRijen = reservaties.filter((r) => r.datum === datum);
  const shiften = [...new Map(slots.map((s) => [s.shiftId, s.shiftNaam])).entries()].map(([shiftId, shiftNaam]) => {
    const shiftSlots = slots.filter((s) => s.shiftId === shiftId);
    return {
      shiftId,
      shiftNaam,
      dicht: shiftSlots.every(isDicht),
      ...vatSamen(shiftSlots, dagRijen.filter((r) => r.shift_template_id === shiftId)),
    };
  });
  return { datum, shiften, ...vatSamen(slots, dagRijen) };
}

/** Totalen over meerdere dagen. */
export function telOp(dagen: DagSamenvatting[]): Samenvatting {
  let piek: Samenvatting["piek"] = null;
  for (const d of dagen) {
    if (d.piek && (!piek || graad(d.piek.bezet, d.piek.capaciteit) > graad(piek.bezet, piek.capaciteit))) piek = d.piek;
  }
  return {
    reservaties: dagen.reduce((t, d) => t + d.reservaties, 0),
    personen: dagen.reduce((t, d) => t + d.personen, 0),
    menus: dagen.reduce((t, d) => t + d.menus, 0),
    bezet: dagen.reduce((t, d) => t + d.bezet, 0),
    capaciteit: dagen.reduce((t, d) => t + d.capaciteit, 0),
    piek,
  };
}
