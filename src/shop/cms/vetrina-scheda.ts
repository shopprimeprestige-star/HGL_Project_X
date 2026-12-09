/** ── VETRINA V1 · T78 · I BLOCCHI DELLA SCHEDA: QUALI E IN CHE ORDINE (parte pura) ─
 *  Cosa deve valere (SPEC §4.5.4 n. 7-8, V1-S5, V1-T8; E18 C-21, C-24, C-25, C-26, C-29):
 *   · l'ordine è fisso: galleria, acquisto, «Di cosa si tratta», colore (solo patch, solo con foto o video), come si usa, confezione, FAQ, scheda
 *     tecnica, avvertenze, «Descrizione completa», box, «Ti serve anche»;
 *   · «Di cosa si tratta» c'è solo se resta qualcosa dopo il testo di apertura (`testoApertura`) o c'è «Per chi è»; «Descrizione completa» solo se
 *     non è vuota e non ripete la descrizione breve né la riga di presentazione;
 *   · il box «Non è il prodotto giusto per te?» sta DOPO l'ultima sezione di contenuto e prima di «Ti serve anche»; senza nessuna sezione di
 *     contenuto scende dopo «Ti serve anche». Solo su una patch in vendita con `boxConsulenza`; mai sulla cura, mai sul kit;
 *   · «Ti serve anche»: UNA sola card, mai Invisible Derm, mai senza prezzo (la card ha «Aggiungi»);
 *   · «Avvertenze»: dopo la scheda tecnica (e dopo le FAQ, che stanno prima della scheda tecnica), solo se il prodotto ne ha (vuote = nessun blocco);
 *   · «Scheda tecnica»: nessuna riga «da confermare», nessun segnaposto `{{…}}`, nessuna riga vuota; senza righe il blocco non c'è;
 *   · il kit mostra la sua confezione come «Cosa contiene», un elenco di testo (D81);
 *   · il pop-up d'uscita si monta solo sulla scheda di una patch con il carrello VUOTO (`popupPuoMontarsi`).
 *  Qui si decide QUALI blocchi e con quali dati: il disegno è di T88a/T88b/T97b e le parole di `testi-shop.ts`. Nessun React, nessuna rete.
 *  Recensioni: non esistono in questa commessa, quindi nessun blocco. */
import { eInvisibleDerm } from "./pubblico";
import type { ProdottoPubblico } from "./modello";
import { testoApertura } from "./vetrina-apertura";
import { ordinaGalleria } from "./vetrina-galleria";
import { slotUsabile } from "./vetrina-contenuto";

type Riga = ProdottoPubblico["caratteristiche"][number];

export type Blocco =
  | { id: "galleria" }
  /** `rigaSpedizione`: la riga «Spedizione» si disegna solo con una tariffa, e mai dove non si compra. */
  | { id: "acquisto"; acquistabile: boolean; rigaSpedizione: boolean }
  /** Il testo di «Di cosa si tratta»: il resto della descrizione (dopo l'apertura) e «Per chi è». Almeno uno dei due c'è. */
  | { id: "diCosaSiTratta"; resto: string | null; perChi: string | null }
  | { id: "colore" }
  /** `titolo`: «Nella confezione» (`confezione`) o, sul kit, «Cosa contiene» (`cosaContiene`): le voci sono sempre un elenco di testo. */
  | { id: "confezione"; titolo: "confezione" | "cosaContiene"; voci: string[] }
  | { id: "comeSiUsa" }
  | { id: "schedaTecnica"; righe: Riga[] }
  /** Le avvertenze del prodotto, dopo la scheda tecnica (che sta dopo le FAQ): un elenco di testo. */
  | { id: "avvertenze"; voci: string[] }
  | { id: "faq" }
  /** La descrizione lunga del prodotto, chiusa di partenza. */
  | { id: "descrizioneCompleta"; testo: string }
  | { id: "box" }
  | { id: "tiServeAnche"; correlato: NonNullable<ProdottoPubblico["correlato"]> };

/** Cosa sa la pagina oltre al prodotto. `testi` e `cassa` non cambiano i blocchi (le voci di fiducia sono di `BloccoAcquisto`): ci sono perché
 *  la pagina passa sempre tutto insieme. `carrelloVuoto` serve al pop-up, non ai blocchi. */
export interface ContestoScheda {
  tariffa?: { stato: string } | null;
  testi?: unknown;
  cassa?: unknown;
  carrelloVuoto?: boolean | null;
  /** I testi e i media della pagina dello shop (`testiDi`/`mediaDi`): da qui si sa se il colore ha una foto o un video da mostrare.
   *  shortcut: senza questo campo il colore resta su ogni patch come prima (le prove di `SezioniScheda1` costruiscono i blocchi senza); la pagina lo passa sempre. */
  contenuto?: { testi?: Record<string, string | null> | null; media?: Record<string, string | null> | null } | null;
}

/** Una riga della scheda tecnica vale se ha etichetta e valore e non è «da confermare» (in qualunque forma) né porta un segnaposto `{{…}}`. */
const DA_CONFERMARE = /da\s+confermare|\{\{/i;
const rigaVera = (r: Riga): boolean =>
  typeof r?.etichetta === "string" && typeof r?.valore === "string" && r.etichetta.trim() !== "" && r.valore.trim() !== "" && !DA_CONFERMARE.test(`${r.etichetta} ${r.valore}`);

/** Un testo da mostrare: non vuoto e non «da confermare» né col segnaposto `{{…}}`. */
export const testoPronto = (t: unknown): t is string => typeof t === "string" && t.trim() !== "" && !DA_CONFERMARE.test(t);
/** Per confrontare due testi: senza spazi e senza maiuscole. */
const confronto = (t: string): string => t.replace(/\s+/g, "").toLowerCase();

/** Il colore ha qualcosa da vedere: la foto con la sua descrizione, oppure il video con copertina e descrizione (la stessa regola con cui `SezioniScheda1` lo disegna). */
function coloreHaMedia(c: ContestoScheda["contenuto"]): boolean {
  const testi = c?.testi ?? {};
  const media = c?.media ?? {};
  const foto = slotUsabile(media["shop.coloriFoto"], testi["shop.coloriFoto.alt"]);
  const video = slotUsabile(media["shop.coloriVideo"], testi["shop.coloriVideo.alt"]);
  const copertina = slotUsabile(media["shop.coloriPoster"], testi["shop.coloriPoster.alt"]);
  return !!foto || (!!video && !!copertina);
}

const pieno = (x: readonly unknown[] | null | undefined): boolean => Array.isArray(x) && x.length > 0;

/** Il box e il pop-up parlano di una consulenza per CHI COMPRA una patch: mai su un prodotto che non si compra (Invisible Derm), mai sulla cura o sul kit. */
const eUnaPatchInVendita = (p: ProdottoPubblico | null | undefined): p is ProdottoPubblico => !!p && p.tipo === "patch" && p.acquistabile === true;

/** I blocchi della scheda di `p`, nell'ordine in cui si disegnano. Un blocco senza niente da mostrare non c'è. */
export function bloccheScheda(p: ProdottoPubblico, contesto?: ContestoScheda | null): Blocco[] {
  const righe = (Array.isArray(p.caratteristiche) ? p.caratteristiche : []).filter(rigaVera);
  const c = p.correlato;
  // «Ti serve anche»: una sola card, con prezzo (ha «Aggiungi»), mai Invisible Derm, mai la scheda stessa
  const proponibile = !!c && c.prezzoDaCent !== null && c.slug !== p.slug && !eInvisibleDerm(c.nome, c.slug);
  const { resto, perChi } = testoApertura({ rigaPresentazione: p.rigaPresentazione, descrizioneBreve: p.descrizioneBreve, perChi: p.perChi });
  const diCosa = { resto: testoPronto(resto) ? resto : null, perChi: testoPronto(perChi) ? perChi : null };
  // «Descrizione completa»: mai vuota, mai uguale alla descrizione breve né alla riga di presentazione (lo stesso testo non sta due volte sulla pagina, V-33)
  const lunga = testoPronto(p.descrizioneLunga) ? p.descrizioneLunga.trim() : "";
  const ripete = [p.descrizioneBreve, p.rigaPresentazione].some((t) => typeof t === "string" && confronto(t) === confronto(lunga));
  // la cura con la sola riga «Ingredienti» ha comunque «Cosa c'è dentro» (C-27): le voci sono vuote, la riga la porta la scheda tecnica (`SezioniScheda1` la sposta)
  const ingredienti = p.tipo === "cura" && righe.some((r) => /^ingredienti$/i.test(r.etichetta.trim()));
  // le sezioni di contenuto (C-21, numeri 1-8), nell'ordine in cui si disegnano
  const sezioni: Blocco[] = [
    ...(diCosa.resto || diCosa.perChi ? [{ id: "diCosaSiTratta", ...diCosa } as const] : []),
    ...(p.tipo === "patch" && (contesto?.contenuto === undefined || coloreHaMedia(contesto.contenuto)) ? [{ id: "colore" } as const] : []),
    ...(pieno(p.passi) ? [{ id: "comeSiUsa" } as const] : []),
    ...(pieno(p.confezione) || ingredienti ? [{ id: "confezione", titolo: p.tipo === "kit" ? "cosaContiene" : "confezione", voci: pieno(p.confezione) ? p.confezione : [] } as const] : []),
    ...(pieno(p.faq) ? [{ id: "faq" } as const] : []),
    ...(righe.length > 0 ? [{ id: "schedaTecnica", righe } as const] : []),
    ...(pieno(p.avvertenze) ? [{ id: "avvertenze", voci: p.avvertenze } as const] : []),
    ...(lunga && !ripete ? [{ id: "descrizioneCompleta", testo: lunga } as const] : []),
  ];
  const box: Blocco[] = eUnaPatchInVendita(p) && p.boxConsulenza === true ? [{ id: "box" }] : [];
  const correlato: Blocco[] = proponibile ? [{ id: "tiServeAnche", correlato: c }] : [];
  return [
    ...(ordinaGalleria(p.media).length > 0 ? [{ id: "galleria" } as const] : []),
    { id: "acquisto", acquistabile: p.acquistabile === true, rigaSpedizione: p.acquistabile === true && contesto?.tariffa?.stato === "ok" },
    ...sezioni,
    // il box sta dopo l'ultima sezione e prima di «Ti serve anche»; senza sezioni scende dopo («mai nello stesso schermo del bottone», V-31)
    ...(sezioni.length > 0 ? [...box, ...correlato] : [...correlato, ...box]),
  ];
}

/** Il pop-up d'uscita: solo sulla scheda di una patch in vendita e SOLO se il carrello è vuoto (`true`: se non si sa ancora, non si disturba). */
export function popupPuoMontarsi(p: ProdottoPubblico | null | undefined, carrelloVuoto: boolean | null | undefined): boolean {
  return eUnaPatchInVendita(p) && carrelloVuoto === true;
}
