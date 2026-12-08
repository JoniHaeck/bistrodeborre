import type { Slot } from "@/lib/availability";

/** Bezetting per kwartier, gegroepeerd per shift, met een balk van bezet t.o.v. capaciteit. */
export function Bezetting({ slots }: { slots: Slot[] }) {
  if (slots.length === 0) return <p className="text-sm text-neutral-600">Geen shiften op deze dag.</p>;
  const groepen = [...new Set(slots.map((s) => s.shiftNaam))];
  return (
    <div className="space-y-4">
      {groepen.map((naam) => (
        <section key={naam} aria-label={`Bezetting ${naam}`}>
          <h4 className="text-sm font-semibold">{naam}</h4>
          <ul className="mt-1 space-y-1">
            {slots
              .filter((s) => s.shiftNaam === naam)
              .map((s) => {
                const dicht = s.gesloten === "gesloten" || s.gesloten === "geblokkeerd";
                return (
                  <li key={s.tijdslot} className="flex items-center gap-2 text-sm">
                    <span className="w-12 tabular-nums">{s.tijdslot}</span>
                    <BezettingBalk bezet={s.bezet} capaciteit={s.capaciteit} className="flex-1" />
                    <span className="w-14 text-right tabular-nums">
                      {s.bezet}/{s.capaciteit}
                    </span>
                    {dicht && <span className="w-20 text-xs text-red-800">{s.gesloten}</span>}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Percentage bezet, afgerond en begrensd op 100. */
export function bezettingsPct(bezet: number, capaciteit: number): number {
  return capaciteit > 0 ? Math.min(100, Math.round((bezet / capaciteit) * 100)) : 0;
}

/** Horizontale balk: groen, oranje vanaf 75 %, rood vanaf 100 %. */
export function BezettingBalk({ bezet, capaciteit, className = "" }: { bezet: number; capaciteit: number; className?: string }) {
  const pct = bezettingsPct(bezet, capaciteit);
  return (
    <span
      role="img"
      aria-label={`${bezet} van ${capaciteit} personen`}
      className={`block h-3 overflow-hidden rounded bg-neutral-200 ${className}`}
    >
      <span
        className={`block h-full ${pct >= 100 ? "bg-red-700" : pct >= 75 ? "bg-amber-500" : "bg-green-600"}`}
        style={{ width: `${pct}%` }}
      />
    </span>
  );
}
