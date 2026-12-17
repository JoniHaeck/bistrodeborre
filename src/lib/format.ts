/** Naam van de gast; beheerders kunnen een reservatie zonder naam toevoegen. */
export function gastNaam(r: { voornaam: string; naam: string }, zonder = "Zonder naam"): string {
  return `${r.voornaam} ${r.naam}`.trim() || zonder;
}

/** "2026-10-23" -> "vrijdag 23 oktober" (tijdzone-onafhankelijk). */
export function formatDatum(datum: string, metJaar = false): string {
  const [j, m, d] = datum.split("-").map(Number);
  return new Intl.DateTimeFormat("nl-BE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(metJaar ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(Date.UTC(j, m - 1, d)));
}

/** ISO-tijdstip -> "21/10/2026, 18:30" in de tijdzone van het restaurant. */
export function formatTijdstip(iso: string, tijdzone: string): string {
  return new Intl.DateTimeFormat("nl-BE", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: tijdzone,
  }).format(new Date(iso));
}

/** "2026-10-23" -> "vr 23 okt". */
export function formatDatumKort(datum: string): string {
  const [j, m, d] = datum.split("-").map(Number);
  return new Intl.DateTimeFormat("nl-BE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(j, m - 1, d)))
    .replace(/\./g, "");
}
