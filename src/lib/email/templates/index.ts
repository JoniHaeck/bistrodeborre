import { formatDatum, gastNaam } from "@/lib/format";
import { PRODUCT_NAAM } from "@/lib/product";

export type MailReservatie = {
  voornaam: string;
  naam: string;
  email: string;
  telefoon: string | null;
  opmerking: string | null;
  datum: string;
  tijdslot: string;
  aantal_personen: number;
  menu: boolean;
  cancel_token: string;
};

export type MailContext = {
  restaurantNaam: string;
  siteUrl: string;
  kleur?: string;
  lettertype?: string;
  /** Publieke URL van het logo (https). */
  logoUrl?: string | null;
  /** Reply-to voor mails aan gasten: het adres van het restaurant. */
  antwoordAan?: string | null;
  googleReviewUrl?: string | null;
};

const KLEUR = /^#[0-9a-fA-F]{6}$/;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function reviewUrl(c: MailContext): string | null {
  if (!c.googleReviewUrl) return null;
  try {
    const url = new URL(c.googleReviewUrl);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function reviewTekst(c: MailContext) {
  const url = reviewUrl(c);
  return url ? `\n\nSchrijf een Google-review: ${url}` : "";
}

const uur = (t: string) => t.slice(0, 5);
const annuleerLink = (r: MailReservatie, c: MailContext) =>
  `${c.siteUrl}/reservatie-beheren/${r.cancel_token}`;

function rij(label: string, waarde: string) {
  return `<tr><td style="padding:4px 16px 4px 0;color:#666">${label}</td><td style="padding:4px 0"><strong>${esc(waarde)}</strong></td></tr>`;
}

function details(r: MailReservatie, metContact = false) {
  return `<table style="border-collapse:collapse;margin:16px 0">
${rij("Datum", formatDatum(r.datum, true))}
${rij("Uur", uur(r.tijdslot))}
${rij("Aantal personen", String(r.aantal_personen))}
${rij("Menu", r.menu ? "Ja, de hele tafel neemt het menu" : "Nee")}
${metContact ? rij("Naam", gastNaam(r, "-")) + rij("E-mail", r.email || "-") + rij("Telefoon", r.telefoon ?? "-") : ""}
${r.opmerking ? rij("Opmerking", r.opmerking) : ""}
</table>`;
}

function layout(c: MailContext, inhoud: string, reviewVoet = true) {
  const kleur = c.kleur && KLEUR.test(c.kleur) ? c.kleur : "#555555";
  const lettertype = c.lettertype && /^[\w ,'"-]{1,100}$/.test(c.lettertype) ? c.lettertype : "Arial,Helvetica,sans-serif";
  const review = reviewVoet ? reviewUrl(c) : null;
  const titel = `<h1 style="font-family:'DM Serif Text',Georgia,serif;font-weight:400;font-size:24px;color:#38372a;margin:0 0 16px">${esc(c.restaurantNaam)}</h1>`;
  const kop = c.logoUrl && /^https:\/\//.test(c.logoUrl)
    ? `<img src="${esc(c.logoUrl)}" alt="${esc(c.restaurantNaam)}" style="display:block;max-height:64px;max-width:240px;margin:0 0 16px" />`
    : titel;
  return `<!doctype html><html lang="nl"><body style="margin:0;background:#f3f3f0;font-family:${esc(lettertype)};color:#404041">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#fff;border-radius:5px;padding:24px;border-top:4px solid ${kleur}">
${kop}
${inhoud}
${review ? `<p>Met vriendelijke groeten,<br>${esc(c.restaurantNaam)}<br><a href="${esc(review)}" style="color:${kleur}">Schrijf een Google-review</a></p>` : ""}
</div>
<p style="margin:16px 0 0;text-align:center;font-size:12px;color:#888">Reservatie via ${PRODUCT_NAAM}</p>
</div></body></html>`;
}

function annuleerBlok(r: MailReservatie, c: MailContext) {
  const url = annuleerLink(r, c);
  const kleur = c.kleur && KLEUR.test(c.kleur) ? c.kleur : "#555555";
  return `<p>Wilt u iets aanpassen of annuleren?</p><p><a href="${esc(url)}" style="display:inline-block;background:${kleur};color:#fff;text-decoration:none;padding:12px 20px;border-radius:4px;font-weight:bold">Beheer uw reservatie</a></p><p>Dit kan tot 24 uur vooraf. Contacteer daarna het restaurant.</p>`;
}

export function bevestigingMail(r: MailReservatie, c: MailContext) {
  return {
    subject: `Bevestiging van uw reservatie op ${formatDatum(r.datum)} om ${uur(r.tijdslot)}`,
    html: layout(
      c,
      `<p>Beste ${esc(gastNaam(r, "gast"))},</p><p>Bedankt voor uw reservatie. We verwachten u graag!</p>${details(r)}<p><a href="${esc(`${c.siteUrl}/api/gast/${r.cancel_token}/agenda`)}">Download voor uw agenda (.ics)</a></p>${annuleerBlok(r, c)}<p>Tot binnenkort!<br>${esc(c.restaurantNaam)}</p>`,
    ),
    text: `Beste ${gastNaam(r, "gast")},\n\nUw reservatie is bevestigd.\n${formatDatum(r.datum, true)} om ${uur(r.tijdslot)}\n${r.aantal_personen} personen, menu: ${r.menu ? "ja" : "nee"}\n\nAgenda: ${c.siteUrl}/api/gast/${r.cancel_token}/agenda\nWijzigen of annuleren tot 24 uur vooraf: ${annuleerLink(r, c)}\n\n${c.restaurantNaam}${reviewTekst(c)}`,
  };
}

export function herinneringMail(r: MailReservatie, c: MailContext) {
  return {
    subject: `Herinnering: uw reservatie op ${formatDatum(r.datum)} om ${uur(r.tijdslot)}`,
    html: layout(
      c,
      `<p>Beste ${esc(r.voornaam || gastNaam(r, "gast"))},</p><p>Een vriendelijke herinnering aan uw reservatie:</p>${details(r)}${annuleerBlok(r, c)}`,
    ),
    text: `Beste ${r.voornaam || gastNaam(r, "gast")},\n\nHerinnering aan uw reservatie.\n${formatDatum(r.datum, true)} om ${uur(r.tijdslot)}\n${r.aantal_personen} personen, menu: ${r.menu ? "ja" : "nee"}\n\nUw reservatie beheren: ${annuleerLink(r, c)}\n\n${c.restaurantNaam}${reviewTekst(c)}`,
  };
}

export function restaurantMelding(r: MailReservatie, c: MailContext) {
  return {
    subject: `Nieuwe reservatie: ${gastNaam(r)}, ${r.aantal_personen} p. op ${formatDatum(r.datum)} ${uur(r.tijdslot)}${r.menu ? " (menu)" : ""}`,
    html: layout(c, `<p>Er is een nieuwe reservatie binnengekomen.</p>${details(r, true)}`),
    text: `Nieuwe reservatie\n${formatDatum(r.datum, true)} om ${uur(r.tijdslot)}\n${r.aantal_personen} personen, menu: ${r.menu ? "ja" : "nee"}\n${gastNaam(r, "-")} / ${r.email || "-"} / ${r.telefoon ?? "-"}\n${r.opmerking ?? ""}${reviewTekst(c)}`,
  };
}

/** Mail de dag na het bezoek: bedankt, hoe was het, en (indien ingesteld) een Google-review. */
export function opvolgMail(r: MailReservatie, c: MailContext) {
  const kleur = c.kleur && KLEUR.test(c.kleur) ? c.kleur : "#555555";
  const review = reviewUrl(c);
  const reviewBlok = review
    ? `<p>Was u tevreden? Dan helpt een korte Google-review ons enorm.</p><p><a href="${esc(review)}" style="display:inline-block;background:${kleur};color:#fff;text-decoration:none;padding:12px 20px;border-radius:4px;font-weight:bold">Schrijf een Google-review</a></p>`
    : "";
  return {
    subject: `Bedankt voor uw bezoek aan ${c.restaurantNaam}`,
    html: layout(
      c,
      `<p>Beste ${esc(r.voornaam || gastNaam(r, "gast"))},</p><p>Bedankt dat u ${formatDatum(r.datum)} bij ons was. We hopen dat u genoten hebt!</p><p>Hoe was uw ervaring? Antwoord gerust op deze e-mail: we lezen elke reactie en leren er graag uit.</p>${reviewBlok}<p>Tot een volgende keer!<br>${esc(c.restaurantNaam)}</p>`,
      false,
    ),
    text: `Beste ${r.voornaam || gastNaam(r, "gast")},\n\nBedankt dat u ${formatDatum(r.datum)} bij ons was. We hopen dat u genoten hebt!\n\nHoe was uw ervaring? Antwoord gerust op deze e-mail.${review ? `\n\nWas u tevreden? Schrijf een Google-review: ${review}` : ""}\n\nTot een volgende keer!\n${c.restaurantNaam}`,
  };
}
