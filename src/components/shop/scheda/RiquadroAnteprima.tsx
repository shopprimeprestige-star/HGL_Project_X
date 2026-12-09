/** ── RIQUADRO DELL'ANTEPRIMA (VETRINA V1 · T97a · D94, rifatto in E18 · T7, SPEC C-20) ────────────────────────────
 *  La scheda vista con la chiave d'anteprima (D31) è una bozza: identica a quella vera, ma niente si compra (il bottone e la barra sono spenti).
 *  Il riquadro ambra sta in cima, SEMPRE aperto (niente `<details>`: il titolare deve leggere subito):
 *   · riga 1, in grassetto, con l'occhio: «Anteprima: questo prodotto non è in vendita.» (c'è sempre);
 *   · riga 2, se la scheda non si potrebbe pubblicare: «Per pubblicarlo manca: …» con le sole cose che l'anteprima già sa (la foto principale, il testo
 *     alternativo di {n} foto, il prezzo, il costo di spedizione): nessun controllo nuovo lato server. Un prodotto che non si compra non aspetta né prezzo né spedizione;
 *   · l'elenco lungo (`anteprima.nascosti`: un motivo per blocco, le righe «da confermare», le foto senza liberatoria) resta com'era, mai il nome interno del blocco.
 *  Colori: bordo `#B45309`, sfondo `#FFFBEB`, testo `#451A03` (il vecchio bordo dava 1,4:1). Testo: solo `testi-shop.ts`. Larghezza e margini come `PaginaScheda`. */
import { Eye } from "lucide-react";
import { TESTI_PROVVISORI, TESTI_SHOP, riempi } from "@/landing/testi-shop";
import type { ProdottoPubblico } from "@/shop/cms/modello";

export interface PropsRiquadroAnteprima {
  nascosti?: readonly { blocco: string; motivo: string }[] | null;
  /** Il prodotto e la tariffa che la rotta ha già: da qui la riga «Per pubblicarlo manca». Senza il prodotto la riga 2 non c'è. */
  prodotto?: Pick<ProdottoPubblico, "media" | "prezzoDaCent" | "acquistabile"> | null;
  tariffa?: { stato?: string } | null;
}

/** Cosa manca per pubblicare, nell'ordine del documento. */
function manca(prodotto: NonNullable<PropsRiquadroAnteprima["prodotto"]>, tariffa: PropsRiquadroAnteprima["tariffa"]): string[] {
  const t = TESTI_SHOP.schedaNuova;
  const media = Array.isArray(prodotto.media) ? prodotto.media : [];
  const senzaAlt = media.filter((m) => m.src && !m.alt?.trim()).length;
  const prezzoValido = Number.isSafeInteger(prodotto.prezzoDaCent) && (prodotto.prezzoDaCent ?? 0) > 0;
  const siCompra = prodotto.acquistabile !== false;
  return [
    ...(media.some((m) => m.slot === "principale" && m.src?.w480) ? [] : [t.anteprimaFotoPrincipale]),
    ...(senzaAlt > 0 ? [riempi(t.anteprimaAltFoto, { n: String(senzaAlt) })] : []),
    ...(siCompra && !prezzoValido ? [t.anteprimaPrezzo] : []),
    ...(siCompra && tariffa?.stato !== "ok" ? [t.anteprimaSpedizione] : []),
  ];
}

export function RiquadroAnteprima({ nascosti, prodotto, tariffa }: PropsRiquadroAnteprima) {
  const motivi = (Array.isArray(nascosti) ? nascosti : []).filter((n) => typeof n?.motivo === "string" && n.motivo.trim() !== "");
  const mancante = prodotto ? manca(prodotto, tariffa) : [];
  return (
    <div data-riquadro-anteprima className="mx-auto w-full max-w-7xl px-4 pt-4 min-[360px]:px-6 lg:px-10">
      <div className="rounded-md border-2 border-[#B45309] bg-[#FFFBEB] p-4 text-[#451A03]">
        <p className="flex items-center gap-2 text-base leading-6 font-semibold">
          <Eye aria-hidden="true" className="size-5 shrink-0" />
          {TESTI_PROVVISORI.scheda.anteprimaStriscia}
        </p>
        {mancante.length > 0 && <p className="mt-2 text-sm leading-5">{riempi(TESTI_SHOP.schedaNuova.anteprimaManca, { elenco: mancante.join(", ") })}</p>}
        {motivi.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-5">
            {motivi.map((n, i) => (
              //  l'indice rende unica la chiave: due blocchi con lo stesso motivo (o lo stesso blocco due volte) sono righe diverse
              <li key={`${i}-${n.blocco}`}>{n.motivo}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
