/** Notitie-icoontje voor een reservatie met een interne opmerking; de tekst verschijnt bij hover. */
export function InterneOpmerkingIcoon({ tekst }: { tekst: string | null }) {
  if (!tekst) return null;
  return (
    <span title={`Interne opmerking: ${tekst}`} className="ml-1.5 inline-flex align-middle text-amber-700">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
        <path d="M4 2.5A1.5 1.5 0 0 0 2.5 4v12A1.5 1.5 0 0 0 4 17.5h8.4a1.5 1.5 0 0 0 1.06-.44l3.6-3.6a1.5 1.5 0 0 0 .44-1.06V4A1.5 1.5 0 0 0 16 2.5H4Zm2 4h8a.75.75 0 0 1 0 1.5H6a.75.75 0 0 1 0-1.5Zm0 3h5a.75.75 0 0 1 0 1.5H6a.75.75 0 0 1 0-1.5Zm6.5 6.4V13a.5.5 0 0 1 .5-.5h2.9l-3.4 3.4Z" />
      </svg>
      <span className="sr-only">Heeft een interne opmerking: {tekst}</span>
    </span>
  );
}
