import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ upsert: vi.fn(), delete: vi.fn(), filters: [] as [string, string][], revalidate: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/admin/auth", () => ({
  adminContext: async () => ({
    restaurant: { id: "restaurant-a" },
    db: { from: () => {
      const q = {
        upsert: mocks.upsert,
        delete: () => q,
        eq: (key: string, value: string) => { mocks.filters.push([key, value]); return key === "datum" ? mocks.delete() : q; },
      };
      return q;
    } },
  }),
}));

const { bewaarDagmelding, verwijderDagmelding } = await import("@/app/app/[slug]/(panel)/dag/[datum]/melding-actions");
function formulier(tekst: string) {
  const form = new FormData();
  form.set("tekst", tekst);
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.filters = [];
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.delete.mockResolvedValue({ error: null });
});

describe("dagmelding beheren", () => {
  it("bewaart de melding voor het huidige restaurant en de gekozen dag", async () => {
    expect((await bewaarDagmelding("bistro", "2026-12-09", formulier("  Feestzaal bezet  ")))?.ok).toContain("opgeslagen");
    expect(mocks.upsert).toHaveBeenCalledWith(
      { restaurant_id: "restaurant-a", datum: "2026-12-09", tekst: "Feestzaal bezet" },
      { onConflict: "restaurant_id,datum" },
    );
    expect(mocks.revalidate).toHaveBeenCalledWith("/app/bistro", "layout");
  });
  it("weigert ongeldige datum, lege of te lange meldingen", async () => {
    expect((await bewaarDagmelding("bistro", "2026-02-31", formulier("Test")))?.fout).toBeTruthy();
    expect((await bewaarDagmelding("bistro", "2026-12-09", formulier("  ")))?.fout).toBeTruthy();
    expect((await bewaarDagmelding("bistro", "2026-12-09", formulier("x".repeat(2001))))?.fout).toBeTruthy();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("verwijdert alleen de melding voor dit restaurant en deze datum", async () => {
    expect((await verwijderDagmelding("bistro", "2026-12-09"))?.ok).toContain("verwijderd");
    expect(mocks.filters).toEqual([["restaurant_id", "restaurant-a"], ["datum", "2026-12-09"]]);
    expect(mocks.revalidate).toHaveBeenCalledWith("/app/bistro", "layout");
  });
  it("meldt fouten bij opslaan en verwijderen", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.upsert.mockResolvedValue({ error: new Error("database down") });
    mocks.delete.mockResolvedValue({ error: new Error("database down") });
    expect((await bewaarDagmelding("bistro", "2026-12-09", formulier("Test")))?.fout).toContain("niet worden opgeslagen");
    expect((await verwijderDagmelding("bistro", "2026-12-09"))?.fout).toContain("niet worden verwijderd");
    log.mockRestore();
  });
});
