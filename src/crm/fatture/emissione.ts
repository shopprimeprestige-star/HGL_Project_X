/** ── LA DATA DI EMISSIONE (richiesta del titolare, 03/12/2026) ──────────────────
 *  «Aggiungi nelle fatture che emetto la data di emissione». La data del documento (`data`) è il
 *  giorno dell'incasso, non quello in cui la fattura è stata emessa: questo è `emessaIl`, l'istante
 *  salvato da `emetti` (archivio.ts). Qui il suo giorno, ora di Roma. Provato in
 *  prove/idee/fattura-emissione.mjs. */
import { giornoDiRoma } from "@/crm/chatwa/giorno";
import type { Fattura } from "./tipi";

/** Il giorno (AAAA-MM-GG, ora di Roma) in cui la fattura è stata emessa. Le emesse senza l'istante
 *  salvato (vecchie o importate) ripiegano sulla data del documento. */
export function giornoEmissione(f: Pick<Fattura, "emessaIl" | "data">): string {
  const t = f.emessaIl ? new Date(f.emessaIl) : null;
  return t && !Number.isNaN(t.getTime()) ? giornoDiRoma(t) : f.data;
}
