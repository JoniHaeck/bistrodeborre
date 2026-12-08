import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  context: vi.fn(),
  maak: vi.fn(),
  dag: vi.fn(),
  slots: vi.fn(),
  ophalen: vi.fn(),
  verwijderen: vi.fn(),
  filters: [] as [string, string, unknown][],
  revalidate: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/time", () => ({ vandaagIn: () => "2026-12-08" }));
vi.mock("@/lib/admin/data", () => ({ laadDagContext: mocks.dag }));
vi.mock("@/lib/availability", () => ({ getSlotsVoorDatum: mocks.slots }));
vi.mock("@/app/app/[slug]/(panel)/shiften/actions", () => ({ maakUitzondering: mocks.maak }));
vi.mock("@/lib/admin/auth", () => ({
  adminContext: mocks.context,
}));

const { sluitKwartier, openKwartier } = await import("@/app/app/[slug]/(panel)/dag/[datum]/slot-actions");
const shift = "00000000-0000-4000-8000-000000000001";
const id = "00000000-0000-4000-8000-000000000002";
const datum = "2026-12-09";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.filters = [];
  mocks.dag.mockResolvedValue({});
  mocks.slots.mockReturnValue([{ shiftId: shift, tijdslot: "12:15" }]);
  mocks.maak.mockResolvedValue({ ok: "Opgeslagen" });
  mocks.ophalen.mockResolvedValue({ data: {
    id, periode_id: null, gesloten: false, geblokkeerd: false, afwijkende_capaciteit: null,
    opmerking: null, geblokkeerde_tijdsloten: ["12:15:00"],
  }, error: null });
  mocks.verwijderen.mockResolvedValue({ data: [{ id }], error: null });
  mocks.context.mockResolvedValue({
    restaurant: { id: "restaurant-a", tijdzone: "Europe/Brussels" },
    db: { from: () => {
      let verwijderen = false;
      const q = {
        delete: () => { verwijderen = true; return q; },
        select: () => verwijderen ? mocks.verwijderen() : q,
        eq: (key: string, value: unknown) => { mocks.filters.push(["eq", key, value]); return q; },
        is: (key: string, value: unknown) => { mocks.filters.push(["is", key, value]); return q; },
        filter: (key: string, op: string, value: unknown) => { mocks.filters.push([op, key, value]); return q; },
        maybeSingle: mocks.ophalen,
      };
      return q;
    } },
  });
});

describe("kwartier sluiten", () => {
  it("maakt een uitzondering voor de gekozen datum, shift en tijd", async () => {
    expect(await sluitKwartier("bistro", datum, shift, "12:15", new FormData())).toEqual({ ok: "Opgeslagen" });
    const form = mocks.maak.mock.calls[0][1] as FormData;
    expect(Object.fromEntries(form)).toEqual({ datum, shift_id: shift, soort: "slots", tijdsloten: "12:15", capaciteit: "" });
  });
  it("geeft de waarschuwing en bevestiging voor bestaande reservaties door", async () => {
    mocks.maak.mockResolvedValueOnce({ waarschuwing: "Bestaande reservatie blijft behouden." });
    expect((await sluitKwartier("bistro", datum, shift, "12:15", new FormData()))?.waarschuwing).toContain("Bestaande");
    const form = new FormData(); form.set("bevestig", "ja");
    await sluitKwartier("bistro", datum, shift, "12:15", form);
    expect((mocks.maak.mock.calls[1][1] as FormData).get("bevestig")).toBe("ja");
  });
  it("weigert ongeldige, oude, niet-bestaande en afgesloten kwartieren", async () => {
    expect((await sluitKwartier("bistro", datum, shift, "25:00", new FormData()))?.fout).toBeTruthy();
    expect((await sluitKwartier("bistro", "2026-12-07", shift, "12:15", new FormData()))?.fout).toBeTruthy();
    mocks.slots.mockReturnValueOnce([]);
    expect((await sluitKwartier("bistro", datum, shift, "12:15", new FormData()))?.fout).toBeTruthy();
    mocks.slots.mockReturnValueOnce([{ shiftId: shift, tijdslot: "12:15", gesloten: "geblokkeerd" }]);
    expect((await sluitKwartier("bistro", datum, shift, "12:15", new FormData()))?.fout).toBeTruthy();
    expect(mocks.maak).not.toHaveBeenCalled();
  });
});

describe("kwartier opnieuw openzetten", () => {
  it("verwijdert enkel een onveranderde losse blokkering van dit restaurant", async () => {
    expect((await openKwartier("bistro", datum, shift, "12:15", id))?.ok).toContain("opgeheven");
    expect(mocks.filters).toContainEqual(["eq", "restaurant_id", "restaurant-a"]);
    expect(mocks.filters).toContainEqual(["eq", "geblokkeerde_tijdsloten", "{12:15:00}"]);
    expect(mocks.filters).toContainEqual(["is", "periode_id", null]);
    expect(mocks.revalidate).toHaveBeenCalledWith("/app/bistro", "layout");
  });
  it("weigert een ruimere uitzondering met meerdere kwartieren", async () => {
    mocks.ophalen.mockResolvedValue({ data: {
      periode_id: null, gesloten: false, geblokkeerd: false, afwijkende_capaciteit: null,
      opmerking: null, geblokkeerde_tijdsloten: ["12:15:00", "12:30:00"],
    }, error: null });
    expect((await openKwartier("bistro", datum, shift, "12:15", id))?.fout).toContain("uitzonderingen");
    expect(mocks.verwijderen).not.toHaveBeenCalled();
  });
  it("meldt een intussen gewijzigde blokkering", async () => {
    mocks.verwijderen.mockResolvedValue({ data: [], error: null });
    expect((await openKwartier("bistro", datum, shift, "12:15", id))?.fout).toContain("intussen gewijzigd");
  });
  it("meldt databasefouten in plaats van succes", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.ophalen.mockResolvedValue({ data: null, error: new Error("database down") });
    expect((await openKwartier("bistro", datum, shift, "12:15", id))?.fout).toContain("niet worden opgehaald");
    log.mockRestore();
  });
});
