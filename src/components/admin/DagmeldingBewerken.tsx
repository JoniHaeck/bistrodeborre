"use client";

import { useState } from "react";
import { ActieFormulier, type ActieState } from "./ActieFormulier";

type Props = {
  tekst: string | null;
  bewaar: (formData: FormData) => Promise<ActieState>;
  verwijder: (formData: FormData) => Promise<ActieState>;
};

export function DagmeldingBewerken({ tekst, bewaar, verwijder }: Props) {
  const [open, setOpen] = useState(false);
  const [bericht, setBericht] = useState("");

  function voltooid(melding: string) {
    setOpen(false);
    setBericht(melding);
  }

  return (
    <div className="print:hidden">
      <details className="mt-3" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className="cursor-pointer text-sm font-semibold underline" onClick={() => setBericht("")}>
          {tekst ? "Melding aanpassen" : "Melding toevoegen"}
        </summary>
        <ActieFormulier key={tekst ?? ""} action={bewaar} onSuccess={voltooid} className="mt-3">
          <label className="lbl">Melding
            <textarea name="tekst" defaultValue={tekst ?? ""} required maxLength={2000} rows={4} className="veld" />
          </label>
          <button type="submit" className="btn mt-3">Melding opslaan</button>
        </ActieFormulier>
        {tekst && <ActieFormulier action={verwijder} onSuccess={voltooid} className="mt-3">
          <button type="submit" className="btn-sec">Melding verwijderen</button>
        </ActieFormulier>}
      </details>
      <p role="status" className="mt-2 text-sm">{bericht}</p>
    </div>
  );
}
