import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MaandKalender, PeriodeTotalen, DagenTabel } from "@/components/admin/PeriodeOverzicht";
import { WeergaveKiezer } from "@/components/admin/WeergaveKiezer";
import { adminContext } from "@/lib/admin/auth";
import { laadPeriodeOverzicht } from "@/lib/admin/data";
import { formatMaand, maandVan, telOp, voegMaandenToe } from "@/lib/admin/periode";
import { vandaagIn } from "@/lib/time";

export const metadata: Metadata = { title: "Maandoverzicht" };

export default async function MaandPage({ params }: PageProps<"/app/[slug]/dag/maand/[maand]">) {
  const { slug, maand } = await params;
  const { db, restaurant } = await adminContext(slug);
  const basis = `/app/${restaurant.slug}`;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(maand)) notFound();

  const vandaag = vandaagIn(restaurant.tijdzone);
  const dagen = await laadPeriodeOverzicht(db, restaurant, maandVan(maand));
  // De dag- en weekweergave openen op vandaag als die in deze maand valt.
  const referentie = vandaag.startsWith(maand) ? vandaag : `${maand}-01`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <nav aria-label="Maand kiezen" className="flex items-center gap-3">
          <Link href={`${basis}/dag/maand/${voegMaandenToe(maand, -1)}`} className="btn-sec">
            ← Vorige maand
          </Link>
          <Link href={`${basis}/dag/maand/${voegMaandenToe(maand, 1)}`} className="btn-sec">
            Volgende maand →
          </Link>
        </nav>
        <WeergaveKiezer basis={basis} datum={referentie} actief="maand" />
      </div>

      <h1 className="text-2xl font-semibold">{restaurant.naam} — {formatMaand(maand)}</h1>

      <PeriodeTotalen totaal={telOp(dagen)} />

      <section aria-labelledby="kalender">
        <h2 id="kalender" className="mb-2 text-lg font-semibold">Bezetting per dag</h2>
        <MaandKalender dagen={dagen} basis={basis} vandaag={vandaag} />
      </section>

      <details>
        <summary className="cursor-pointer text-lg font-semibold">Details per dag en shift</summary>
        <div className="mt-2">
          <DagenTabel dagen={dagen} basis={basis} vandaag={vandaag} />
        </div>
      </details>
    </div>
  );
}
