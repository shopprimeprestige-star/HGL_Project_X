/** ── SCHEDA PRODOTTO (E18) · T1 · IL TESTO DI APERTURA (SPEC C-12, V-33) ──────────────────────────────────────────
 *  Funzione pura, una regola sola per tutti gli schermi: sopra il prezzo sta la riga di presentazione, oppure la prima frase della descrizione
 *  breve (al più 140 caratteri). Il resto della descrizione va in «Di cosa si tratta»: mai lo stesso testo due volte, mai testo perso.
 *  Non scrive nessuna parola: ogni testo viene dal CMS (a parte i puntini del taglio). */

/** Quanti caratteri al massimo per la prima frase, puntini compresi. */
export const LIMITE_APERTURA = 140;

/** Dopo queste sigle il punto non chiude la frase («colla n. 2», «50 ml. con pennello»).
 *  shortcut: elenco corto delle sigle comuni nei testi dello shop, aggiungere qui se un testo vero si chiude male. */
const SIGLE = new Set(["n", "nr", "ml", "cl", "cm", "mm", "kg", "pz", "ca", "ecc", "es", "art"]);

const pulito = (s: string | null | undefined): string => (typeof s === "string" ? s.trim() : "");
/** Per il confronto: spazi ridotti a uno, senza maiuscole. */
const confronto = (s: string): string => s.replace(/\s+/g, " ").toLowerCase();

/** Dove finisce la prima frase: dopo `.`, `!` o `?` seguiti da spazio o dalla fine, salvo il punto di una sigla. `-1` se la frase non si chiude. */
function fineFrase(testo: string): number {
  for (let i = 0; i < testo.length; i++) {
    const ch = testo[i];
    if (ch !== "." && ch !== "!" && ch !== "?") continue;
    if (i + 1 < testo.length && !/\s/.test(testo[i + 1])) continue;
    if (ch === ".") {
      const sigla = /([\p{L}]+)$/u.exec(testo.slice(0, i))?.[1]?.toLowerCase();
      if (sigla && SIGLE.has(sigla) && i + 1 < testo.length) continue;
    }
    return i + 1;
  }
  return -1;
}

/** Taglia all'ultima parola intera, con «…», in modo che il risultato (puntini compresi) stia nel limite. */
function taglia(frase: string): string {
  const entro = frase.slice(0, LIMITE_APERTURA - 1);
  // se il taglio cade dentro una parola si torna all'ultimo spazio; senza spazi (un codice lungo) resta il taglio netto
  const spazio = /\s/.test(frase[LIMITE_APERTURA - 1] ?? " ") ? entro.length : entro.search(/\s\S*$/);
  const base = spazio > 0 ? entro.slice(0, spazio) : entro;
  return `${base.replace(/[\s,;:]+$/, "")}…`;
}

export interface EntrataApertura {
  rigaPresentazione?: string | null;
  descrizioneBreve?: string | null;
  perChi?: string | null;
}
export interface TestoApertura {
  /** Il testo sopra il prezzo; `null` = la pagina parte dal prezzo. */
  apertura: string | null;
  /** Quello che va in «Di cosa si tratta» sopra «Per chi è»; `null` = niente da mostrare. */
  resto: string | null;
  perChi: string | null;
}

export function testoApertura({ rigaPresentazione, descrizioneBreve, perChi }: EntrataApertura): TestoApertura {
  const riga = pulito(rigaPresentazione);
  const descrizione = pulito(descrizioneBreve);
  const chi = pulito(perChi) || null;

  if (riga) {
    // la riga ha già aperto la pagina: la descrizione intera sta nel resto, tranne se è la stessa riga
    return { apertura: riga, resto: descrizione && confronto(descrizione) !== confronto(riga) ? descrizione : null, perChi: chi };
  }
  if (!descrizione) return { apertura: null, resto: null, perChi: chi };

  const fine = fineFrase(descrizione);
  const frase = fine < 0 ? descrizione : descrizione.slice(0, fine);
  const seguito = fine < 0 ? "" : descrizione.slice(fine).trim();
  // frase troppo lunga: si taglia e «Di cosa si tratta» mostra la descrizione intera (niente testo perso)
  if (frase.length > LIMITE_APERTURA) return { apertura: taglia(frase), resto: descrizione, perChi: chi };
  return { apertura: frase, resto: seguito || null, perChi: chi };
}
