import Link from "next/link";

export type Weergave = "dag" | "week" | "maand";

/** Schakelt tussen dag-, week- en maandoverzicht rond dezelfde datum. */
export function WeergaveKiezer({ basis, datum, actief }: { basis: string; datum: string; actief: Weergave }) {
  const items: [Weergave, string, string][] = [
    ["dag", "Dag", `${basis}/dag/${datum}`],
    ["week", "Week", `${basis}/dag/week/${datum}`],
    ["maand", "Maand", `${basis}/dag/maand/${datum.slice(0, 7)}`],
  ];
  return (
    <nav aria-label="Weergave" className="inline-flex overflow-hidden rounded border border-[var(--primair-rand)] bg-white text-sm font-semibold">
      {items.map(([weergave, label, href]) => (
        <Link
          key={weergave}
          href={href}
          aria-current={weergave === actief ? "page" : undefined}
          className={`px-4 py-2 no-underline ${weergave === actief ? "bg-[var(--primair)] !text-white" : "hover:bg-[var(--primair-licht)]"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
