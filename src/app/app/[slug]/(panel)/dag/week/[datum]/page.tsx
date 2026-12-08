import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PeriodeTotalen, DagenTabel } from "@/components/admin/PeriodeOverzicht";
import { WeergaveKiezer } from "@/components/admin/WeergaveKiezer";
import { adminContext } from "@/lib/admin/auth";
import { laadPeriodeOverzicht } from "@/lib/admin/data";
import { telOp, weekVan } from "@/lib/admin/periode";
import { voegDagenToe } from "@/lib/availability";
import { formatDatum } from "@/lib/format";
import { vandaagIn } from "@/lib/time";

export const metadata: Metadata = { title: "Weekoverzicht" };

export default async function WeekPage({ params }: PageProps<"/app/[slug]/dag/week/[datum]">) {
  const { slug, datum } = await params;
  const { db, restaurant } = await adminContext(slug);
  const basis = `/app/${restaurant.slug}`;
  if (!z.iso.date().safeParse(datum).success) notFound();

  const datums = weekVan(datum);
  const dagen = await laadPeriodeOverzicht(db, restaurant, datums);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <nav aria-label="Week kiezen" className="flex items-center gap-3">
          <Link href={`${basis}/dag/week/${voegDagenToe(datums[0], -7)}`} className="btn-sec">
            ← Vorige week
          </Link>
          <Link href={`${basis}/dag/week/${voegDagenToe(datums[0], 7)}`} className="btn-sec">
            Volgende week →
          </Link>
        </nav>
        <WeergaveKiezer basis={basis} datum={datum} actief="week" />
      </div>

      <h1 className="text-2xl font-semibold">
        {restaurant.naam} — week van {formatDatum(datums[0])} t.e.m. {formatDatum(datums[6], true)}
      </h1>

      <PeriodeTotalen totaal={telOp(dagen)} />

      <section aria-labelledby="per-dag">
        <h2 id="per-dag" className="mb-2 text-lg font-semibold">Bezetting per dag en shift</h2>
        <DagenTabel dagen={dagen} basis={basis} vandaag={vandaagIn(restaurant.tijdzone)} />
        <p className="mt-2 text-sm text-neutral-700">
          Bezetting = bezette plaatsen t.o.v. de capaciteit van alle boekbare kwartieren. Gesloten of geblokkeerde kwartieren tellen niet mee.
        </p>
      </section>
    </div>
  );
}
