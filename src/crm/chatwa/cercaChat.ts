import { statoChiamata } from "./daChiamare";
import { eFiltroPerStato, passaPerStato, type FiltroPerStato } from "./perStato";

/** La ricerca dell'elenco, per conto di `ElencoChat`: nome della scheda, numero e, in più di
 *  `visibili` (useChatWa), il nome salvato dal contatto, così un «numero senza scheda» col
 *  nome di ManyChat si trova per nome. Pura: niente React, niente Supabase. La usano `visibili`
 *  e tutti i riquadri di `ElencoChat`; le pastiglie sono `passaFiltro`. */
export interface ChatCercabile {
  phone: string;
  lead?: { data: { nome?: string | null; cognome?: string | null } } | null;
  contact?: { display_name?: string | null } | null;
}

/** La chat combacia con la ricerca? Ricerca vuota = sì. Maiuscole e spazi ai bordi non contano.
 *  `nelleChat` (30/11/2026): le chat in cui la frase sta dentro un messaggio (cercaMessaggi.ts). */
export function combaciaRicerca(
  c: ChatCercabile,
  ricerca: string,
  nelleChat?: ReadonlyMap<string, unknown>,
): boolean {
  const q = ricerca.trim().toLowerCase();
  if (!q) return true;
  if (nelleChat?.has(c.phone)) return true;
  const nomeScheda = `${c.lead?.data.nome ?? ""} ${c.lead?.data.cognome ?? ""}`.toLowerCase();
  //  Il numero si trova anche scritto come lo si legge («+39 333 000 1234»): si confrontano le cifre.
  const cifreQ = q.replace(/\D/g, "");
  const perNumero = cifreQ.length >= 3 && c.phone.replace(/\D/g, "").includes(cifreQ);
  return (
    nomeScheda.includes(q) ||
    c.phone.toLowerCase().includes(q) ||
    perNumero ||
    (c.contact?.display_name ?? "").toLowerCase().includes(q)
  );
}

/** La pastiglia scelta (Con lead / Sconosciuti / Da chiamare…) lascia passare la chat?
 *  Vale per OGNI riquadro dell'elenco: «Da rispondere», «Da chiamare» e le «vecchie» la
 *  ignoravano e, siccome quasi tutte le chat stanno lì sopra, cliccare non cambiava niente. */
export function passaFiltro(
  c: {
    lead?: {
      data?: { stato?: string | null; payment?: { accontoPagato?: unknown } | null } | null;
    } | null;
    finestra?: { aperta: boolean } | null;
  },
  filtro:
    | "all"
    | "with-lead"
    | "unknown"
    | "da-chiamare"
    | "chiuso-24h"
    | "aperto-24h"
    | "attesa-whatsapp"
    | "per-ora-no"
    | "acconto"
    | FiltroPerStato,
): boolean {
  //  Un filtro per ogni stato del lead (30/10/2026): vedi perStato.ts.
  if (eFiltroPerStato(filtro)) return passaPerStato(c, filtro);
  if (filtro === "with-lead") return Boolean(c.lead);
  if (filtro === "unknown") return !c.lead;
  //  «Da chiamare»: lead in uno dei cinque stati di chiamata (vedi daChiamare.ts).
  if (filtro === "da-chiamare") return statoChiamata(c) !== null;
  //  ── APPUNTAMENTO FISSATO E FINESTRA DI 24 ORE (29/10/2026) ──────────
  //  Richiesta del titolare: i lead con l'appuntamento fissato che non
  //  scrivono da più di 24 ore vanno in «Chiuso 24h» (si scrive solo con un
  //  modello, o dal telefono); appena il cliente riscrive passano in «24h
  //  aperto». Una chat senza finestra calcolata non sta in nessuna delle due.
  //  I lead in stato «Attesa WhatsApp» (richiesta del titolare, 30/10/2026).
  if (filtro === "attesa-whatsapp") return c.lead?.data?.stato === "attesa_whatsapp";
  //  I lead in «Per ora no» (richiesta del titolare, 30/10/2026): da non disturbare fino alla data.
  if (filtro === "per-ora-no") return c.lead?.data?.stato === "per_ora_no";
  /*  ── CHI HA LASCIATO L'ACCONTO (30/10/2026) ─────────────────────────────
      Richiesta del titolare: tutti i clienti che hanno lasciato l'acconto, in
      QUALUNQUE stato siano poi finiti (nel nostro centro, da spedire, a domicilio,
      installazione…). Quindi NON si guarda lo stato ma l'importo: `payment.accontoPagato`
      sopra zero, lo stesso campo che porta una scheda a «Acconto incassato» e che
      i KPI chiamano «soldi entrati» (kpi-calcoli, eConversione). Non contano la
      spunta «viene in sede con acconto» (è una promessa) né il solo stato senza
      importo. `chiusura.accontoIncassato` è lo specchio dello stesso numero: se
      diverge, vale payment. */
  if (filtro === "acconto") return (Number(c.lead?.data?.payment?.accontoPagato) || 0) > 0;
  if (filtro === "chiuso-24h" || filtro === "aperto-24h") {
    const stato = c.lead?.data?.stato;
    if (stato !== "appuntamento_fissato" && stato !== "appuntamento_rifissato") return false;
    if (!c.finestra) return false;
    return filtro === "aperto-24h" ? c.finestra.aperta : !c.finestra.aperta;
  }
  return true;
}

/** Le chat con più stelle salgono in cima (3, poi 2, poi 1); a parità di stelle resta l'ordine
 *  di prima (`sort` è stabile). Non muta l'ingresso. Vale per ogni riquadro dell'elenco: dentro
 *  «Da rispondere» chi aspetta da più tempo resta sopra fra le chat con le stesse stelle. */
export function ordinaPerStelle<T extends { phone: string }>(
  righe: T[],
  stelleDi: (phone: string) => number,
): T[] {
  return [...righe].sort((a, b) => stelleDi(b.phone) - stelleDi(a.phone));
}
