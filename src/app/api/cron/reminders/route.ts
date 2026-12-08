import { NextResponse, type NextRequest } from "next/server";
import { verwerkHerinneringen } from "@/lib/email/reminders";
import { verwerkOpvolgmails } from "@/lib/email/opvolging";

/** Vercel Cron (elk uur): herinneringen en opvolgmails na het bezoek. Vercel stuurt automatisch `Authorization: Bearer $CRON_SECRET`. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ fout: "niet toegestaan" }, { status: 401 });
  }
  // Elk onderdeel apart, zodat een fout in het ene het andere niet tegenhoudt.
  const [herinneringen, opvolging] = await Promise.allSettled([verwerkHerinneringen(), verwerkOpvolgmails()]);
  if (herinneringen.status === "rejected") console.error("Herinneringen mislukt", herinneringen.reason);
  if (opvolging.status === "rejected") console.error("Opvolgmails mislukt", opvolging.reason);
  const ok = herinneringen.status === "fulfilled" && opvolging.status === "fulfilled";
  return NextResponse.json(
    {
      herinneringen: herinneringen.status === "fulfilled" ? herinneringen.value : { fout: "server" },
      opvolging: opvolging.status === "fulfilled" ? opvolging.value : { fout: "server" },
    },
    { status: ok ? 200 : 500 },
  );
}
