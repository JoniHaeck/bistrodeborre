"use client";

import { useRef, useState } from "react";
import { ActieFormulier, type ActieState } from "./ActieFormulier";

type Props = {
  tekst: string | null;
  bewaar: (formData: FormData) => Promise<ActieState>;
  verwijder: (formData: FormData) => Promise<ActieState>;
};

export function DagmeldingBewerken({ tekst, bewaar, verwijder }: Props) {
  const dialoog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [bericht, setBericht] = useState("");

  function voltooid(melding: string) {
    dialoog.current?.close();
    setBericht(melding);
  }

  return (
    <div className="print:hidden">
      <button type="button" className="btn-sec" onClick={() => {
        setBericht("");
        setOpen(true);
        dialoog.current?.showModal();
      }}>
        {tekst ? "Melding aanpassen" : "Melding toevoegen"}
      </button>
      <dialog
        ref={dialoog}
        aria-labelledby="dagmelding-dialoog-titel"
        onClose={() => setOpen(false)}
        className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-lg border border-[var(--primair-rand)] bg-white p-6 shadow-xl backdrop:bg-black/50"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="dagmelding-dialoog-titel" className="text-lg font-semibold">Dagmelding voor medewerkers</h2>
          <button type="button" className="btn-sec" onClick={() => dialoog.current?.close()}>Sluiten</button>
        </div>
        {open && <>
          <ActieFormulier key={tekst ?? ""} action={bewaar} onSuccess={voltooid} className="mt-4">
            <label className="lbl">Melding
              <textarea name="tekst" defaultValue={tekst ?? ""} required maxLength={2000} rows={4} className="veld" />
            </label>
            <button type="submit" className="btn mt-3">Melding opslaan</button>
          </ActieFormulier>
          {tekst && <ActieFormulier action={verwijder} onSuccess={voltooid} className="mt-3">
            <button type="submit" className="btn-sec">Melding verwijderen</button>
          </ActieFormulier>}
        </>}
      </dialog>
      <p role="status" className="sr-only">{bericht}</p>
    </div>
  );
}
