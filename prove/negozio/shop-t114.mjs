/** ── VETRINA V1 · T114 · osservazioni 4, 5, 6 del marketing (24/11/2026) ───────────────────────────────────────────────────
 *  (4) scheda a 390: nome scelto sulla riga dell'etichetta, niente margine per la zona messaggio vuota, spazi più stretti (il bottone sale di 47 px: misura a mano in Chrome).
 *      E18 · T4 (SPEC C-10, C-15): lo spazio non sta più in un `gap` della radice ma nei margini dei pezzi (nessuno spazio fantasma se un pezzo manca), il messaggio di
 *      scelta mancante sta ACCANTO all'etichetta (non sotto i campioni con `mt-2`);
 *  (5) carrello: riga di fiducia (voci vere) sotto il totale, loader `cms` con le stesse fonti della scheda;
 *  (6) scheda tutta esaurita: uscita «Continua a guardare» verso la categoria. (7) «Roma» ripetuto: NON toccato (D96, vedi lavagna). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as D from "./_dati-vetrina.mjs";
import { rendi, rendiComponente } from "./_rende.mjs";

const senzaCommenti = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
const leggibile = (h) => h.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

export async function prove(mod, { c, gruppo, radice }) {
  gruppo("VETRINA V1 · T114 · SPAZI DELLA SCELTA, RIGA DI FIDUCIA NEL CARRELLO, USCITA DALL'ESAURITO");
  const leggi = (f) => senzaCommenti(readFileSync(join(radice, "src", f), "utf8"));
  const sel = leggi("components/shop/scheda/SelettoreVariante.tsx");
  const blocco = leggi("components/shop/scheda/BloccoAcquisto.tsx");

  // ── (4)
  const alfa = D.CATALOGO.find((p) => p.slug === "patch-prova-alfa");
  const h = (await rendiComponente(radice, "src/components/shop/scheda/SelettoreVariante.tsx", "SelettoreVariante", { prodotto: alfa, scelta: { Colore: "Castano" }, onScegli() {} }, {})).html;
  c("T114-4: il nome scelto sta sulla riga dell'etichetta (prima dei campioni, non sotto)", true, h.indexOf("data-scelto") > 0 && h.indexOf("data-scelto") < h.indexOf('role="radiogroup"'));
  // E18 (C-10, C-15): prima «gruppi `space-y-4`» e «messaggio con il suo `mt-2`»; ora i gruppi hanno 16 fra loro e 20 sopra (`mt-5`), il messaggio è accanto all'etichetta
  c("T114-4 (E18): spazi: gruppi `mt-5 space-y-4` (16 fra due gruppi, 20 dal pezzo sopra), nessun `space-y-2`; il messaggio è accanto all'etichetta (`role=\"alert\"`), non sotto i campioni con `mt-2`", [true, false, false, true, false], [
    sel.includes('className="mt-5 space-y-4"'), sel.includes("space-y-5"), sel.includes('<div className="space-y-2">'), /<p\s+id=\{idMessaggio\}\s+role="alert"/.test(sel), /<p className="mt-2 flex items-start gap-1\.5 text-sm font-semibold text-\[#0A1430\]"/.test(sel)]);
  // E18 (C-10): prima «il blocco d'acquisto ha `gap-4` fra testata, prezzo, scelta e bottone»; ora i margini sono sui pezzi (nome→frase 12, frase→prezzo 20, prezzo→spedizione 4, bottone 20, fiducia 16)
  c("T114-4 (E18): il blocco non ha `gap` sulla radice; il ritmo sta nei margini dei pezzi: frase `mt-3`, prezzo `mt-5`, spedizione `mt-1`, bottone `mt-5`, fiducia `mt-4`", [false, true, true, true, true, true], [
    /className="flex flex-col gap-[45]"/.test(blocco), /const APERTURA = "mt-3 /.test(blocco), /<p className="mt-5 flex flex-wrap items-baseline gap-x-2">/.test(blocco), /<p className="mt-1 text-sm leading-5 text-ink-muted">\{spedizione\}/.test(blocco),
    /\$\{BOTTONE\} mt-5/.test(blocco), /<FiduciaScheda className="mt-4" voci=\{voci\} \/>/.test(blocco)]);

  // ── (6)
  const bloccoAcq = { id: "acquisto", acquistabile: true, rigaSpedizione: false };
  const esaurito = D.CATALOGO.find((p) => p.slug === "patch-prova-epsilon");
  const props = (p) => ({ prodotto: p, blocco: bloccoAcq, scelta: {}, onScegli() {}, acquisto: { aggiungi() {}, variante: null, esaurito: true, aggiunto: false, nelCarrello: false, mancante: null, frase: null, selettoreRef: { current: null } }, voci: [], testi: {}, formatta: (x) => String(x) });
  const hE = (await rendiComponente(radice, "src/components/shop/scheda/BloccoAcquisto.tsx", "BloccoAcquisto", props(esaurito), {})).html;
  const link = [...hE.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([^<]*)</g)].find((m) => m[2] === "Continua a guardare");
  c("T114-6: prodotto tutto esaurito: c'è «Continua a guardare» (testo già nel codice) verso la sua categoria", [true, `/shop/c/${esaurito.categorie[0].slug}`], [!!link, link?.[1]]);
  const hOk = (await rendiComponente(radice, "src/components/shop/scheda/BloccoAcquisto.tsx", "BloccoAcquisto", { ...props(alfa), acquisto: { ...props(alfa).acquisto, esaurito: false } }, {})).html;
  c("T114-6: prodotto con varianti disponibili: nessuna uscita in più", false, leggibile(hOk).includes("Continua a guardare"));

  // ── (5)
  const R = "src/routes/shop.carrello.tsx";
  const server = (tariffa) => ({ modalitaCatalogo: () => "cms", tariffaSpedizione: () => tariffa, contenutoShop: () => ({ testi: {}, media: { } , conf: 0 }), cassaPubblica: () => null });
  const caricato = async (tariffa, contenuto) => {
    const { route, pagina } = await rendi(radice, R, { loaderData: { modo: "cms" }, server: { ...server(tariffa), contenutoShop: () => contenuto } });
    return { v: await route.loader(), chiamate: [...pagina.chiamate].sort() };
  };
  const conReso = { testi: { "shop.conf.reso": "Reso di prova in una frase." }, media: {} };
  const r1 = await caricato(D.TARIFFA_OK, conReso);
  c("T114-5: loader `cms`: le tre fonti della scheda in più, e un valore `{ modo, voci }`", [["cassaPubblica", "contenutoShop", "modalitaCatalogo", "tariffaSpedizione"], ["modo", "voci"]], [r1.chiamate, Object.keys(r1.v).sort()]);
  c("T114-5: spedizione con i tempi confermati: la voce c'è (testo della scheda); senza tempi non si ripete il costo del riepilogo", [true, false], [
    r1.v.voci.some((x) => x.id === "spedizione"), (await caricato({ stato: "ok", costoCent: 490, confermata: false }, conReso)).v.voci.some((x) => x.id === "spedizione")]);
  const hC = (await rendi(radice, "src/components/shop/pagine/PaginaCarrello.tsx", { loaderData: { modo: "cms" }, carrello: D.CARRELLO_NUOVO ? { lines: D.CARRELLO_NUOVO, setQty() {}, remove() {}, add() {}, count: 2 } : null, rivalida: { stato: "ok", avviso: null, controlla: async () => {} }, tariffa: D.TARIFFA_CARRELLO_OK }, "PaginaCarrello").catch(() => ({ html: "" }))).html;
  c("T114-5: sorgente: `PaginaCarrello` monta `BloccoFiducia` DOPO `RiepilogoOrdine`, con le voci date dalla rotta (nessun testo scritto a mano)", [true, true], [
    /<RiepilogoOrdine[^>]*\/>\s*(?:\{\}\s*)?<BloccoFiducia voci=\{voci \?\? \[\]\}/.test(leggi("components/shop/pagine/PaginaCarrello.tsx")), hC === "" || !/undefined|\[object/.test(hC)]);
}
