import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActieFormulier } from "@/components/admin/ActieFormulier";
import { Bezetting } from "@/components/admin/Bezetting";
import { DagKiezer } from "@/components/admin/DagKiezer";
import { DagmeldingBewerken } from "@/components/admin/DagmeldingBewerken";
import { InterneOpmerkingIcoon } from "@/components/admin/InterneOpmerkingIcoon";
import { PrintKnop } from "@/components/admin/PrintKnop";
import { StatusKnoppen } from "@/components/admin/StatusKnoppen";
import { WeergaveKiezer } from "@/components/admin/WeergaveKiezer";
import { adminContext } from "@/lib/admin/auth";
import { STATUS_LABEL, laadDagContext } from "@/lib/admin/data";
import { getSlotsVoorDatum, voegDagenToe } from "@/lib/availability";
import { formatDatum, gastNaam } from "@/lib/format";
import { stuurShiftHerinneringen, zetStatus } from "../../reservaties/actions";
import { maakUitzondering } from "../../shiften/actions";
import { sluitKwartier, openKwartier } from "./slot-actions";
import { vandaagIn } from "@/lib/time";
import { bewaarDagmelding, verwijderDagmelding } from "./melding-actions";
import { z } from "zod";

export const metadata: Metadata = { title: "Dagoverzicht" };

export default async function DagPage({ params }: PageProps<"/app/[slug]/dag/[datum]">) {
  const { slug, datum } = await params;
  const { db, restaurant } = await adminContext(slug);
  const basis = `/app/${restaurant.slug}`;
  if (!z.iso.date().safeParse(datum).success) notFound();

  const [ctx, { data }, blokkeringen, dagmelding] = await Promise.all([
    laadDagContext(db, restaurant, datum),
    db.from("reservations").select("*").eq("restaurant_id", restaurant.id).eq("datum", datum).neq("status", "geannuleerd").order("tijdslot").order("naam"),
    db.from("date_exceptions").select("*").eq("restaurant_id", restaurant.id).eq("datum", datum),
    db.from("dagmeldingen").select("tekst").eq("restaurant_id", restaurant.id).eq("datum", datum).maybeSingle(),
  ]);
  if (blokkeringen.error) throw blokkeringen.error;
  if (dagmelding.error) throw dagmelding.error;
  const slots = getSlotsVoorDatum(datum, ctx);
  const reservaties = data ?? [];
  const shiften = [...new Map(slots.map((s) => [s.shiftId, s.shiftNaam])).entries()];
  // Door een beheerder buiten een shift geboekt (of de shift bestaat niet meer).
  const buitenShift = reservaties.filter((r) => !shiften.some(([id]) => id === r.shift_template_id));

  const reservatieTabel = (rijen: typeof reservaties) => (
    <table className="mt-2 w-full border-collapse text-left text-sm">
      <thead>
        <tr className="border-b-2 border-neutral-800">
          <th scope="col" className="py-1 pr-3">Uur</th>
          <th scope="col" className="py-1 pr-3">Naam</th>
          <th scope="col" className="py-1 pr-3">Pers.</th>
          <th scope="col" className="py-1 pr-3">Menu</th>
          <th scope="col" className="py-1 pr-3">Telefoon</th>
          <th scope="col" className="py-1 pr-3">Opmerking</th>
          <th scope="col" className="py-1 print:hidden"><span className="sr-only">Acties</span></th>
        </tr>
      </thead>
      <tbody>
        {rijen.length === 0 && (
          <tr>
            <td colSpan={7} className="py-2 text-neutral-600">Geen reservaties.</td>
          </tr>
        )}
        {rijen.map((r) => (
          <tr key={r.id} className="border-b border-neutral-300 align-top">
            <td className="py-1 pr-3 tabular-nums">{r.tijdslot.slice(0, 5)}</td>
            <td className="py-1 pr-3">
              <Link href={`${basis}/reservaties/${r.id}`} className="underline print:no-underline">
                {gastNaam(r)}
              </Link>
              <InterneOpmerkingIcoon tekst={r.interne_opmerking} />
              {r.status !== "bevestigd" && <span className="text-neutral-600"> ({STATUS_LABEL[r.status]})</span>}
            </td>
            <td className="py-1 pr-3">{r.aantal_personen}</td>
            <td className="py-1 pr-3">{r.menu ? "MENU" : "—"}</td>
            <td className="py-1 pr-3">{r.telefoon ?? "—"}</td>
            <td className="py-1 pr-3">{r.opmerking ?? ""}</td>
            <td className="py-1 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <StatusKnoppen
                  status={r.status}
                  naam={gastNaam(r)}
                  zetStatus={(nieuw) => zetStatus.bind(null, slug, r.id, nieuw)}
                />
                <Link href={`${basis}/reservaties/${r.id}#bewerken`} className="underline">
                  Bewerken
                </Link>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <nav aria-label="Dag kiezen" className="flex items-center gap-3">
          <Link href={`${basis}/dag/${voegDagenToe(datum, -1)}`} className="btn-sec">
            ← Vorige dag
          </Link>
          <Link href={`${basis}/dag/${voegDagenToe(datum, 1)}`} className="btn-sec">
            Volgende dag →
          </Link>
          <DagKiezer datum={datum} basis={basis} />
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <WeergaveKiezer basis={basis} datum={datum} actief="dag" />
          <DagmeldingBewerken
            key={datum}
            tekst={dagmelding.data?.tekst ?? null}
            bewaar={bewaarDagmelding.bind(null, slug, datum)}
            verwijder={verwijderDagmelding.bind(null, slug, datum)}
          />
          <PrintKnop />
        </div>
      </div>

      <h1 className="text-2xl font-semibold">{restaurant.naam} — {formatDatum(datum, true)}</h1>

      {dagmelding.data && <section aria-labelledby="dagmelding-titel" className="rounded-lg border border-[var(--primair-rand)] bg-[var(--primair-licht)] p-4 print:border-neutral-800 print:bg-white">
        <h2 id="dagmelding-titel" className="text-lg font-semibold">Dagmelding voor medewerkers</h2>
        <p className="mt-2 whitespace-pre-wrap break-words">{dagmelding.data.tekst}</p>
      </section>}

      {shiften.length === 0 && buitenShift.length === 0 && <p>Geen shiften op deze dag.</p>}
      {shiften.map(([shiftId, naam]) => {
        const rijen = reservaties.filter((r) => r.shift_template_id === shiftId);
        const personen = rijen.reduce((t, r) => t + r.aantal_personen, 0);
        const menus = rijen.filter((r) => r.menu).reduce((t, r) => t + r.aantal_personen, 0);
        const afgesloten = ctx.uitzonderingen.some((u) =>
          (u.shift_template_id === null || u.shift_template_id === shiftId) && (u.gesloten || u.geblokkeerd),
        );
        return (
          <section key={shiftId} className="break-inside-avoid">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-semibold">{naam}</h2>
              <p className="font-medium">
                {rijen.length} reservaties · {personen} personen · <strong>{menus} menu&apos;s</strong>
              </p>
            </div>
            <div className="mt-2 print:hidden">
              {afgesloten ? (
                <p className="text-sm">Deze shift is niet boekbaar. <Link className="underline" href={`${basis}/shiften#uitzonderingen`}>Beheer blokkeringen</Link></p>
              ) : (
                <ActieFormulier action={maakUitzondering.bind(null, slug)} bevestigLabel="Shift toch blokkeren">
                  <input type="hidden" name="datum" value={datum} />
                  <input type="hidden" name="shift_id" value={shiftId} />
                  <input type="hidden" name="soort" value="geblokkeerd" />
                  <input type="hidden" name="capaciteit" value="" />
                  <button type="submit" className="btn-sec">Shift sluiten voor online boekingen</button>
                </ActieFormulier>
              )}
            </div>
            {reservatieTabel(rijen)}
            {rijen.length > 0 && (
              <ActieFormulier action={stuurShiftHerinneringen.bind(null, slug, datum, shiftId)} className="mt-2 print:hidden">
                <button type="submit" className="btn-sec">
                  Herinnering naar alle gasten van deze shift
                </button>
              </ActieFormulier>
            )}
          </section>
        );
      })}

      {buitenShift.length > 0 && (
        <section className="break-inside-avoid">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold">Buiten de shiften</h2>
            <p className="font-medium">
              {buitenShift.length} reservaties · {buitenShift.reduce((t, r) => t + r.aantal_personen, 0)} personen ·{" "}
              <strong>{buitenShift.filter((r) => r.menu).reduce((t, r) => t + r.aantal_personen, 0)} menu&apos;s</strong>
            </p>
          </div>
          {reservatieTabel(buitenShift)}
        </section>
      )}

      <section className="print:hidden">
        <h2 className="mb-2 text-lg font-semibold">Bezetting per kwartier</h2>
        <Bezetting slots={slots} />
      </section>
      <section className="print:hidden rounded-lg border border-neutral-300 bg-white p-4" aria-labelledby="kwartieren-beheren">
        <h2 id="kwartieren-beheren" className="text-lg font-semibold">Kwartieren beheren</h2>
        <p className="mt-1 text-sm text-neutral-700">Sluit een kwartier voor nieuwe online reservaties. Bestaande reservaties blijven behouden.</p>
        {slots.length === 0 && <p className="mt-3 text-sm">Geen kwartieren op deze dag.</p>}
        <ul className="mt-3 divide-y divide-neutral-200">
          {slots.map((slot) => {
            const relevant = blokkeringen.data.filter((u) =>
              (u.shift_template_id === null || u.shift_template_id === slot.shiftId) &&
              (u.gesloten || u.geblokkeerd || (u.geblokkeerde_tijdsloten ?? []).some((t) => t.slice(0, 5) === slot.tijdslot)),
            );
            const u = relevant.length === 1 ? relevant[0] : null;
            const los = u && u.shift_template_id === slot.shiftId && !u.periode_id && !u.gesloten && !u.geblokkeerd &&
              u.afwijkende_capaciteit === null && u.opmerking === null &&
              u.geblokkeerde_tijdsloten?.length === 1;
            const verleden = datum < vandaagIn(restaurant.tijdzone);
            return (
              <li key={`${slot.shiftId}-${slot.tijdslot}`} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <strong className="tabular-nums">{slot.tijdslot}</strong> · {slot.shiftNaam} · {slot.bezet}/{slot.capaciteit} personen
                  {slot.gesloten && <span className="ml-2 font-semibold text-red-800">Niet boekbaar</span>}
                </div>
                {!verleden && (slot.gesloten ? (
                  los ? (
                    <ActieFormulier action={openKwartier.bind(null, slug, datum, slot.shiftId, slot.tijdslot, u.id)}>
                      <button type="submit" className="btn-sec" aria-label={`${slot.tijdslot} ${slot.shiftNaam} opnieuw openzetten`}>Opnieuw openzetten</button>
                    </ActieFormulier>
                  ) : <Link className="underline" href={`${basis}/shiften#uitzonderingen`}>Beheer blokkering</Link>
                ) : (
                  <ActieFormulier action={sluitKwartier.bind(null, slug, datum, slot.shiftId, slot.tijdslot)} bevestigLabel="Kwartier toch sluiten">
                    <button type="submit" className="btn-sec" aria-label={`${slot.tijdslot} ${slot.shiftNaam} sluiten`}>Sluiten</button>
                  </ActieFormulier>
                ))}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
