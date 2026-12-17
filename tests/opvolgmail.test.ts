import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  filters: [] as [string, string, unknown][],
  rijen: [] as { id: string }[],
  claims: [] as string[],
  resets: [] as string[],
  stuur: vi.fn(),
  instellingen: vi.fn(),
}));

vi.mock("@/lib/email/send", () => ({ laadMailInstellingen: mocks.instellingen, stuurOpvolgmail: mocks.stuur }));
vi.mock("@/lib/supabase/service", () => ({
  createServiceRoleClient: () => ({
    from: () => {
      let update: Record<string, unknown> | null = null;
      let id = "";
      const q = {
        select: () => q,
        update: (waarden: Record<string, unknown>) => { update = waarden; return q; },
        eq: (kolom: string, waarde: unknown) => {
          if (kolom === "id") id = String(waarde);
          if (!update) mocks.filters.push(["eq", kolom, waarde]);
          return q;
        },
        is: (kolom: string, waarde: unknown) => { if (!update) mocks.filters.push(["is", kolom, waarde]); return q; },
        neq: (kolom: string, waarde: unknown) => { mocks.filters.push(["neq", kolom, waarde]); return q; },
        then: (resolve: (v: unknown) => void) => {
          if (update?.opvolgmail_sent_at === null) { mocks.resets.push(id); return resolve({ error: null }); }
          if (update) { mocks.claims.push(id); return resolve({ data: [{ id }], error: null }); }
          return resolve({ data: mocks.rijen, error: null });
        },
      };
      return q;
    },
  }),
}));

const { verwerkOpvolgmailsVoorRestaurant } = await import("@/lib/email/opvolging");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.filters = [];
  mocks.claims = [];
  mocks.resets = [];
  mocks.rijen = [{ id: "r1" }, { id: "r2" }];
  mocks.instellingen.mockResolvedValue({ ctx: {}, opvolgmailActief: true, tijdzone: "Europe/Brussels" });
  mocks.stuur.mockResolvedValue(true);
});

describe("opvolgmail na het bezoek", () => {
  it("mailt de aangekomen gasten van gisteren vanaf 10 uur lokale tijd", async () => {
    // 9 december 2026, 10:30 in Brussel (09:30 UTC).
    const resultaat = await verwerkOpvolgmailsVoorRestaurant("rest", new Date("2026-12-09T09:30:00Z"));
    expect(resultaat).toEqual({ verstuurd: 2, mislukt: 0 });
    expect(mocks.filters).toEqual(expect.arrayContaining([
      ["eq", "status", "aangekomen"],
      ["is", "opvolgmail_sent_at", null],
      ["eq", "datum", "2026-12-08"],
      ["neq", "email", ""],
    ]));
    expect(mocks.claims).toEqual(["r1", "r2"]);
  });

  it("verstuurt niets voor 10 uur lokale tijd", async () => {
    expect(await verwerkOpvolgmailsVoorRestaurant("rest", new Date("2026-12-09T08:30:00Z"))).toEqual({ verstuurd: 0, mislukt: 0 });
    expect(mocks.stuur).not.toHaveBeenCalled();
  });

  it("verstuurt niets als de opvolgmail uit staat", async () => {
    mocks.instellingen.mockResolvedValue({ ctx: {}, opvolgmailActief: false, tijdzone: "Europe/Brussels" });
    expect(await verwerkOpvolgmailsVoorRestaurant("rest", new Date("2026-12-09T12:00:00Z"))).toEqual({ verstuurd: 0, mislukt: 0 });
    expect(mocks.stuur).not.toHaveBeenCalled();
  });

  it("geeft een mislukte mail vrij voor een volgende poging", async () => {
    mocks.stuur.mockResolvedValueOnce(false);
    expect(await verwerkOpvolgmailsVoorRestaurant("rest", new Date("2026-12-09T12:00:00Z"))).toEqual({ verstuurd: 1, mislukt: 1 });
    expect(mocks.resets).toEqual(["r1"]);
  });
});
