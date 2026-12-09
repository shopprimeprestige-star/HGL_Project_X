/** ── SCHEDA PRODOTTO (E18) · T4 · LE RIGHE SOTTO IL PREZZO E SOTTO IL BOTTONE (SPEC C-13, C-15, C-16, C-17, C-18) ──────────────────────
 *  Funzioni pure, solo per la SCHEDA. Home e carrello non cambiano: `vociFiducia`, `BloccoFiducia` e `vetrina-carrello` si leggono e basta.
 *  · «Venduto da Hair Genius Labs · studio a Roma»: c'è sempre (è un fatto), prima delle altre voci. Non è una voce di `vociFiducia`.
 *  · Le altre voci (reso, pagamenti, WhatsApp) sono quelle VERE di `vociFiducia`: una sola fonte, nessuna frase riscritta. La spedizione sta
 *    già sotto il prezzo e non si ripete; studio e consulenza sono della fascia della home.
 *  · «Spedizione: gratuita.» a costo zero: `vociFiducia` scriverebbe «0,00 €» (è giusto per carrello e cassa), qui no.
 *  Non scrive nessuna frase: vengono tutte da `testi-shop.ts`. */
import { TESTI_SHOP } from "@/landing/testi-shop";
import { montaBlocco, type VoceFiducia } from "./vetrina-fiducia";

/** Le voci che stanno sotto «Venduto da…». */
const SOTTO_IL_BOTTONE: readonly VoceFiducia["id"][] = ["reso", "pagamenti", "whatsapp"];

/** Cosa si scrive sotto il bottone: la riga fissa e le voci vere, in ordine di `vociFiducia`.
 *  Non acquistabile (Invisible Derm): solo «Hair Genius Labs · studio a Roma», senza «Venduto da» e senza voci. */
export function fiduciaScheda(
  voci: readonly VoceFiducia[] | null | undefined,
  acquistabile: boolean,
): { riga: string; voci: VoceFiducia[] } {
  const t = TESTI_SHOP.schedaNuova;
  if (!acquistabile) return { riga: t.nonAcquistabileSotto, voci: [] };
  const vere = montaBlocco(Array.isArray(voci) ? voci : []) ?? [];
  return { riga: t.vendutoDa, voci: vere.filter((v) => SOTTO_IL_BOTTONE.includes(v.id)) };
}

/** Il testo WhatsApp sotto i campioni del colore: lo STESSO della voce di fiducia (stesso testo confermato, nessun campo nuovo). `null` se non è confermato. */
export function testoWhatsapp(voci: readonly VoceFiducia[] | null | undefined): string | null {
  return (Array.isArray(voci) ? voci : []).find((v) => v?.id === "whatsapp" && typeof v.testo === "string" && v.testo.trim() !== "")?.testo ?? null;
}

/** La riga «Spedizione» della scheda. `voce` è il testo di `vociFiducia` (costo, e i tempi solo se la tariffa li conferma): resta quello.
 *  Costo zero nel CRM → «Spedizione: gratuita.». Senza voce (nessuna tariffa vera) nessuna riga: mai «gratuita» inventata. */
export function testoSpedizione(
  voce: string | null | undefined,
  tariffa?: { stato?: string; costoCent?: number | null } | null,
): string | null {
  if (!voce) return null;
  return tariffa?.stato === "ok" && tariffa.costoCent === 0 ? TESTI_SHOP.schedaNuova.spedizioneGratuita : voce;
}

/** Il nome nella striscia «è nel carrello» del computer: al più 40 caratteri, puntini compresi (C-16). */
export function accorciaNome(nome: string, massimo = 40): string {
  if (nome.length <= massimo) return nome;
  return `${nome.slice(0, massimo - 1).trimEnd()}…`;
}
