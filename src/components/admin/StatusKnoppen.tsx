import { ActieFormulier, type ActieState } from "@/components/admin/ActieFormulier";
import type { Status } from "@/lib/admin/data";

const KNOPPEN = [
  {
    status: "aangekomen",
    label: "Aangekomen",
    actiefKlasse: "border-green-700 bg-green-700 !text-white",
    icoon: <path d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.58l7.3-7.3a1 1 0 0 1 1.4 0Z" />,
  },
  {
    status: "no_show",
    label: "No-show",
    actiefKlasse: "border-red-800 bg-red-800 !text-white",
    icoon: (
      <path d="M10 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM4.5 16.5c0-2.5 2.46-4.5 5.5-4.5.6 0 1.18.08 1.72.22l-6.9 6.9a.9.9 0 0 1-.32-.62v-2ZM2.3 2.3a1 1 0 0 1 1.4 0l14 14a1 1 0 0 1-1.4 1.4l-14-14a1 1 0 0 1 0-1.4Zm13.2 12.1-4.2-4.2c2.4.48 4.2 2.22 4.2 4.3v-.1Z" />
    ),
  },
] as const;

/** Icoonknoppen om een reservatie snel als aangekomen of no-show te markeren; opnieuw klikken zet ze terug op bevestigd. */
export function StatusKnoppen({ status, naam, zetStatus }: {
  status: Status;
  naam: string;
  zetStatus: (nieuw: Status) => (formData: FormData) => Promise<ActieState>;
}) {
  if (status === "geannuleerd") return null;
  return (
    <>
      {KNOPPEN.map((k) => {
        const actief = status === k.status;
        const tekst = actief ? `${k.label} ongedaan maken: ${naam}` : `Markeer als ${k.label.toLowerCase()}: ${naam}`;
        return (
          <ActieFormulier key={k.status} action={zetStatus(actief ? "bevestigd" : k.status)} toonOk={false}>
            <button
              type="submit"
              title={actief ? `${k.label} — klik om ongedaan te maken` : k.label}
              aria-label={tekst}
              aria-pressed={actief}
              className={`inline-flex h-8 w-8 items-center justify-center rounded border ${actief ? k.actiefKlasse : "border-neutral-300 bg-white text-neutral-600 hover:bg-neutral-100"}`}
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">{k.icoon}</svg>
            </button>
          </ActieFormulier>
        );
      })}
    </>
  );
}
