/** ── LA RICERCA DENTRO I MESSAGGI (30/11/2026) ─────────────────────────────────
 *
 *  Richiesta del titolare: «su WhatsApp posso cercare anche i messaggi dentro le chat: se scrivo una
 *  frase ed è presente dentro una chat, mi mostra tutte le chat con quella frase».
 *
 *  La casella di ricerca dell'elenco trovava solo nome e numero (`combaciaRicerca`, cercaChat.ts).
 *  Ora, da 3 lettere in su, si chiede al database TUTTI i messaggi che contengono la frase (non solo
 *  i 2000 in pagina: una frase di un mese fa si trova lo stesso) e la chat passa la ricerca anche se
 *  la frase sta in un suo messaggio. Sulla riga, al posto dell'ultimo messaggio, si legge il pezzo
 *  del messaggio trovato, come fa WhatsApp.
 *
 *  Qui c'è solo la parte pura (niente React, niente Supabase): lo schema per `ilike`, il numero della
 *  chat di un messaggio (la stessa regola di costruisciChat.ts) e il pezzo da mostrare. La lettura sta
 *  in `useRicercaMessaggi` (useChatWa.ts). Provato in prove/idee/cerca-messaggi.mjs.
 *  ───────────────────────────────────────────────────────────────────────── */

/** Sotto questa lunghezza la frase non si cerca nei messaggi (troverebbe mezzo archivio). */
export const MIN_LETTERE_MESSAGGI = 3;
/** Quanti messaggi trovati si leggono al massimo, dal più recente. */
export const MAX_MESSAGGI_TROVATI = 1000;

/** Il messaggio trovato in una chat: il pezzo da mostrare sulla riga e quando è stato scritto. */
export interface FraseTrovata {
  testo: string;
  il: string;
  mio: boolean;
}

/** Le chat trovate per messaggio: numero della chat → il messaggio più recente con la frase. */
export type FrasiTrovate = ReadonlyMap<string, FraseTrovata>;

/** La frase come la si cerca: spazi ai bordi e doppi tolti. */
export const fraseCercata = (q: string): string => q.trim().replace(/\s+/g, " ");

/** Lo schema per `ilike` (`%frase%`), o `null` se è troppo corta. I caratteri speciali di LIKE
 *  (`%`, `_`, `\`) valgono per quello che sono; `*` (che PostgREST legge come `%`) si toglie. */
export function schemaRicerca(q: string): string | null {
  const f = fraseCercata(q).replace(/\*/g, "");
  if (f.length < MIN_LETTERE_MESSAGGI) return null;
  return `%${f.replace(/[\\%_]/g, (x) => `\\${x}`)}%`;
}

/** Il numero della chat di un messaggio: chi scrive se entra, a chi scriviamo se esce. Stessa regola
 *  di `costruisciChat`: un messaggio in entrata senza «+» (l'id del numero Meta) non è di nessuna chat. */
export function numeroDelMessaggio(m: {
  direction: string;
  from_number?: string | null;
  to_number?: string | null;
}): string | null {
  const peer = m.direction === "inbound" ? m.from_number : m.to_number;
  if (!peer) return null;
  if (!peer.startsWith("+") && m.direction !== "outbound") return null;
  return peer.startsWith("+") ? peer : `+${peer}`;
}

/** Il pezzo del messaggio attorno alla frase, su una riga, con «…» dove è tagliato. */
export function pezzoAttorno(corpo: string, q: string, prima = 24, totale = 90): string {
  const testo = corpo.replace(/\s+/g, " ").trim();
  const f = fraseCercata(q).toLowerCase();
  const i = f ? testo.toLowerCase().indexOf(f) : -1;
  if (i < 0 || testo.length <= totale) return testo.length <= totale ? testo : `${testo.slice(0, totale)}…`;
  const da = Math.max(0, i - prima);
  const a = Math.min(testo.length, da + totale);
  return `${da > 0 ? "…" : ""}${testo.slice(da, a)}${a < testo.length ? "…" : ""}`;
}

/** Dai messaggi trovati (dal più recente) alle chat: per ogni numero il messaggio più recente.
 *  Si ricontrolla la frase anche qui (maiuscole a parte): un messaggio che non la contiene non passa. */
export function frasiPerChat(
  righe: readonly {
    direction: string;
    from_number?: string | null;
    to_number?: string | null;
    body?: string | null;
    created_at: string;
  }[],
  q: string,
): Map<string, FraseTrovata> {
  const f = fraseCercata(q).toLowerCase();
  const out = new Map<string, FraseTrovata>();
  if (f.length < MIN_LETTERE_MESSAGGI) return out;
  for (const m of righe) {
    const corpo = String(m.body ?? "");
    if (!corpo.replace(/\s+/g, " ").toLowerCase().includes(f)) continue;
    const n = numeroDelMessaggio(m);
    if (!n) continue;
    const gia = out.get(n);
    if (gia && Date.parse(gia.il) >= Date.parse(m.created_at)) continue;
    out.set(n, {
      testo: pezzoAttorno(corpo, q),
      il: m.created_at,
      mio: m.direction === "outbound",
    });
  }
  return out;
}
