import { describe, expect, it } from "vitest";
import { maandVan, telOp, vatDagSamen, voegMaandenToe, weekVan } from "@/lib/admin/periode";
import type { Slot } from "@/lib/availability";

const slot = (tijdslot: string, bezet: number, extra: Partial<Slot> = {}): Slot => ({
  datum: "2026-12-08", tijdslot, shiftId: "s1", shiftNaam: "Middag", capaciteit: 10, bezet, vrij: 10 - bezet, ...extra,
});

describe("periodes", () => {
  it("geeft de week van maandag t.e.m. zondag", () => {
    expect(weekVan("2026-12-08")).toEqual([
      "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13",
    ]);
    expect(weekVan("2026-12-13")[0]).toBe("2026-12-07");
    expect(weekVan("2026-12-07")[6]).toBe("2026-12-13");
  });

  it("geeft alle dagen van een maand, ook in een schrikkeljaar", () => {
    expect(maandVan("2028-02")).toHaveLength(29);
    expect(maandVan("2026-12").at(-1)).toBe("2026-12-31");
  });

  it("schuift maanden over de jaargrens", () => {
    expect(voegMaandenToe("2026-12", 1)).toBe("2027-01");
    expect(voegMaandenToe("2027-01", -1)).toBe("2026-12");
  });
});

describe("bezetting samenvatten", () => {
  const slots = [
    slot("12:00", 4),
    slot("12:15", 9),
    slot("12:30", 6, { gesloten: "geblokkeerd" }),
    slot("19:00", 8, { shiftId: "s2", shiftNaam: "Avond", capaciteit: 8 }),
  ];
  const reservaties = [
    { datum: "2026-12-08", shift_template_id: "s1", aantal_personen: 4, menu: true },
    { datum: "2026-12-08", shift_template_id: "s2", aantal_personen: 8, menu: false },
    { datum: "2026-12-09", shift_template_id: "s1", aantal_personen: 2, menu: true },
  ];

  it("telt per dag en per shift, zonder geblokkeerde kwartieren in de bezetting", () => {
    const dag = vatDagSamen("2026-12-08", slots, reservaties);
    expect(dag).toMatchObject({ reservaties: 2, personen: 12, menus: 4, bezet: 21, capaciteit: 28 });
    expect(dag.piek).toMatchObject({ tijdslot: "19:00", bezet: 8, capaciteit: 8 });
    expect(dag.shiften.map((s) => [s.shiftNaam, s.bezet, s.capaciteit, s.dicht])).toEqual([
      ["Middag", 13, 20, false],
      ["Avond", 8, 8, false],
    ]);
  });

  it("markeert een volledig gesloten shift", () => {
    const dag = vatDagSamen("2026-12-08", [slot("12:00", 0, { gesloten: "gesloten" })], []);
    expect(dag.shiften[0].dicht).toBe(true);
    expect(dag.capaciteit).toBe(0);
    expect(dag.piek).toBeNull();
  });

  it("telt dagen op en houdt het drukste kwartier bij", () => {
    const a = vatDagSamen("2026-12-08", [slot("12:00", 5)], []);
    const b = vatDagSamen("2026-12-09", [slot("12:00", 9, { datum: "2026-12-09" })], reservaties);
    const totaal = telOp([a, b]);
    expect(totaal).toMatchObject({ bezet: 14, capaciteit: 20, reservaties: 1, personen: 2 });
    expect(totaal.piek).toMatchObject({ datum: "2026-12-09", bezet: 9 });
  });
});
