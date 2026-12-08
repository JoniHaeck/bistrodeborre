import Link from "next/link";
import { BezettingBalk, bezettingsPct } from "@/components/admin/Bezetting";
import type { DagSamenvatting, Samenvatting } from "@/lib/admin/periode";
import { formatDatumKort } from "@/lib/format";

const piekTekst = (s: Samenvatting, metDatum = false) =>
  s.piek ? `${metDatum ? `${formatDatumKort(s.piek.datum)} ` : ""}${s.piek.tijdslot} (${s.piek.bezet}/${s.piek.capaciteit})` : "—";

/** Kerncijfers van een periode. */
export function PeriodeTotalen({ totaal }: { totaal: Samenvatting }) {
  return (
    <dl className="beheer-stats grid grid-cols-2 gap-2 sm:grid-cols-5">
      {[
        ["Reservaties", totaal.reservaties],
        ["Personen", totaal.personen],
        ["Menu's", totaal.menus],
        ["Bezetting", `${bezettingsPct(totaal.bezet, totaal.capaciteit)}%`],
        ["Drukste kwartier", piekTekst(totaal, true)],
      ].map(([label, waarde]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className={label === "Drukste kwartier" ? "!text-base" : undefined}>{waarde}</dd>
        </div>
      ))}
    </dl>
  );
}

function BezettingCel({ s }: { s: Samenvatting }) {
  if (s.capaciteit === 0) return <span className="text-neutral-600">—</span>;
  return (
    <span className="flex items-center gap-2">
      <BezettingBalk bezet={s.bezet} capaciteit={s.capaciteit} className="w-24 sm:w-40" />
      <span className="tabular-nums">{bezettingsPct(s.bezet, s.capaciteit)}%</span>
    </span>
  );
}

/** Tabel met één rij per dag en een rij per shift daaronder. */
export function DagenTabel({ dagen, basis, vandaag }: { dagen: DagSamenvatting[]; basis: string; vandaag: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b-2 border-neutral-800">
            <th scope="col" className="py-1 pr-3">Dag</th>
            <th scope="col" className="py-1 pr-3">Res.</th>
            <th scope="col" className="py-1 pr-3">Pers.</th>
            <th scope="col" className="py-1 pr-3">Menu&apos;s</th>
            <th scope="col" className="py-1 pr-3">Bezetting</th>
            <th scope="col" className="py-1">Drukste kwartier</th>
          </tr>
        </thead>
        {dagen.map((d) => (
          <tbody key={d.datum} className="border-b border-neutral-300">
            <tr className={d.datum === vandaag ? "bg-[var(--primair-licht)]" : undefined}>
              <th scope="row" className="py-2 pr-3 font-semibold">
                <Link href={`${basis}/dag/${d.datum}`} className="underline">{formatDatumKort(d.datum)}</Link>
                {d.datum === vandaag && <span className="ml-1 text-xs font-normal">(vandaag)</span>}
              </th>
              {d.shiften.length === 0 ? (
                <td colSpan={5} className="py-2 text-neutral-600">Geen shiften</td>
              ) : (
                <>
                  <td className="py-2 pr-3 tabular-nums">{d.reservaties}</td>
                  <td className="py-2 pr-3 tabular-nums">{d.personen}</td>
                  <td className="py-2 pr-3 tabular-nums">{d.menus}</td>
                  <td className="py-2 pr-3"><BezettingCel s={d} /></td>
                  <td className="py-2 tabular-nums">{piekTekst(d)}</td>
                </>
              )}
            </tr>
            {d.shiften.map((s) => (
              <tr key={s.shiftId} className="text-neutral-700">
                <th scope="row" className="py-1 pl-4 pr-3 font-normal">
                  {s.shiftNaam}
                  {s.dicht && <span className="ml-1 text-xs text-red-800">gesloten</span>}
                </th>
                <td className="py-1 pr-3 tabular-nums">{s.reservaties}</td>
                <td className="py-1 pr-3 tabular-nums">{s.personen}</td>
                <td className="py-1 pr-3 tabular-nums">{s.menus}</td>
                <td className="py-1 pr-3"><BezettingCel s={s} /></td>
                <td className="py-1 tabular-nums">{piekTekst(s)}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

const WEEKDAGEN_KORT = ["ma", "di", "wo", "do", "vr", "za", "zo"];

/** Maandkalender met per dag personen en bezettingsgraad. */
export function MaandKalender({ dagen, basis, vandaag }: { dagen: DagSamenvatting[]; basis: string; vandaag: string }) {
  const [j, m, d] = dagen[0].datum.split("-").map(Number);
  const leeg = (new Date(Date.UTC(j, m - 1, d)).getUTCDay() + 6) % 7;
  return (
    <div>
      <div aria-hidden="true" className="grid grid-cols-7 gap-1 text-center text-xs font-semibold uppercase text-neutral-600">
        {WEEKDAGEN_KORT.map((w) => <div key={w}>{w}</div>)}
      </div>
      <ol className="mt-1 grid grid-cols-7 gap-1">
        {dagen.map((dag, i) => {
          const pct = bezettingsPct(dag.bezet, dag.capaciteit);
          const dicht = dag.shiften.length === 0 || dag.shiften.every((s) => s.dicht);
          return (
            <li key={dag.datum} style={i === 0 ? { gridColumnStart: leeg + 1 } : undefined}>
              <Link
                href={`${basis}/dag/${dag.datum}`}
                aria-label={`${formatDatumKort(dag.datum)}: ${dicht ? "gesloten" : `${dag.personen} personen, ${pct}% bezet`}`}
                className={`flex h-full min-h-20 flex-col gap-1 rounded border p-1.5 text-xs no-underline sm:p-2 ${
                  dag.datum === vandaag ? "border-[var(--primair)] border-2" : "border-neutral-300"
                } ${dicht ? "bg-neutral-100" : "bg-white hover:bg-[var(--primair-licht)]"}`}
              >
                <span className="font-semibold">{Number(dag.datum.slice(8))}</span>
                {dicht ? (
                  <span className="text-neutral-600">gesloten</span>
                ) : (
                  <>
                    <span className="tabular-nums">
                      {dag.personen}<span className="hidden sm:inline"> pers.</span>
                    </span>
                    <BezettingBalk bezet={dag.bezet} capaciteit={dag.capaciteit} className="mt-auto" />
                    <span className="tabular-nums text-neutral-700">{pct}%</span>
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
