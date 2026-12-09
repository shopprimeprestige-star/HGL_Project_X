/** ── VETRINA V1 · T97b · LA PAGINA DELLA SCHEDA PRODOTTO ─────────────────────────────────────────────────────────
 *  `src/components/shop/pagine/PaginaScheda.tsx`: monta galleria, testata e blocco d'acquisto, barra d'acquisto, sezioni e pop-up d'uscita.
 *  Contratto delle proprietà (fissato qui): `{ scheda, tariffa, testi, cassa, anteprima }`
 *   · `scheda`: `Scheda` di `scheda.ts` (solo `tipo: "cms"` si disegna: con `codice`, `non_trovato`, `temporaneo` la pagina NON monta niente: la rotta,
 *     con `cms` nel contesto ma `scheda.tipo === "codice"`, cade sul componente di oggi: nota 5, la riga dello smistatore è di T97a);
 *   · `tariffa`: `tariffaSpedizione()`; `testi`: `contenutoShop()` (`{testi, media}`: da qui `testiDi`, `mediaDi` e i testi confermati);
 *   · `cassa`: `cassaPubblica()`; `anteprima`: l'indirizzo porta `?anteprima=` (o il prodotto porta il suo elenco `anteprima`): non si vende.
 *  Cosa deve valere (SPEC §4.5.4; V1-S1…S6, V1-T8; note del capo dopo W3 e W4):
 *   · un solo `useAcquisto`, lo stesso risultato al blocco e alla barra (un solo `AddToCart`, mai due); la pagina è montata con `key={slug}`;
 *   · lo stesso `blocchi` a `SezioniScheda1` (parte media, poi testo) e a `SezioniScheda2`: il kit lo disegna solo `SezioniScheda1`;
 *   · galleria da `ordinaGalleria`, dentro un confine d'errore e con la lightbox precaricata al primo `pointerdown`/`focus`;
 *   · la scelta di variante è della pagina: riparte da zero col prodotto e si ripulisce dai valori spariti; la barra legge la stessa scelta;
 *   · la barra d'acquisto si disegna nello slot in fondo al guscio (`[data-slot-barra-fissa]`, regola (a) di T93) con un portale, e SOLO con un prodotto
 *     che si compra e fuori dall'anteprima; nessuna `BarraConsulenza`; `PopupUscita` solo su una patch con il carrello vuoto;
 *   · in anteprima si toglie solo il bottone (selettore, spedizione e fiducia restano); gli h2 delle sezioni hanno tutti la stessa misura.
 *  Come si prova senza browser: `react-dom/server` non fa girare gli stati. La pagina (e `BloccoAcquisto`, dove vive `useAcquisto`) si impacchetta con un
 *  BANCO: `react` finto solo per quei due file (useState, useRef, useEffect che ricordano i valori tra un disegno e l'altro), i gestori veri (la scelta,
 *  «Aggiungi» dalla barra, la consulenza) e il disegno vero dell'albero con `react-dom/server`. Il fuoco vero, lo scorrimento, la barra a 390/1280 px
 *  e il portale nel guscio vero restano [M]/[T] (D103): li guardano T103c e T106. Dati inventati, nessuna rete, nessun database. */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as D from "./_dati-vetrina.mjs";

const FILE = "src/components/shop/pagine/PaginaScheda.tsx";
const copia = (x) => structuredClone(x);
const per = (slug) => D.CATALOGO.find((p) => p.slug === slug);
const EURO = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const formatta = (cent) => EURO.format(cent / 100).replace(/ /g, " ");
const leggibile = (html) => html.replace(/<[^>]*>/g, " ").replace(/&nbsp;| /g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const conta = (testo, ago) => (typeof ago === "string" ? testo.split(ago).length - 1 : (testo.match(ago) ?? []).length);
const senzaCommenti = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

/* ── il banco ─────────────────────────────────────────────────────────────────────────────────────────────── */

const FINTI = (reale) => ({
  "@/shop/CartContext": `export const useCart = () => globalThis.__banco.carrello;`,
  "@/lib/tracciamento/api": `export const emettiEvento = (n, d) => (globalThis.__banco.eventi.push([n, d]), "id"); export const emettiSoloContatore = (n, d) => { globalThis.__banco.contatori.push([n, d]); };`,
  "@/landing/consulenza/eventi": `export const traccia = (...a) => { globalThis.__banco.tracce.push(a); };`,
  "@tanstack/react-router": `
    import React from "react";
    export const Link = ({ to, children, className }) => React.createElement("a", { href: to, className }, children);
    export const useRouterState = (o) => { const s = { location: { pathname: "/shop/prodotto/x", searchStr: "", search: {} } }; return o && o.select ? o.select(s) : s; };
    export const useNavigate = () => () => {};
    export const useRouter = () => ({ invalidate: () => {} });`,
  "@/components/landing/consulenza/BoxProdottoGiusto": `import React from "react"; export const BoxProdottoGiusto = () => React.createElement("box-consulenza");`,
  "@/components/landing/consulenza/PopupUscita": `import React from "react"; export const PopupUscita = (p) => React.createElement("popup-uscita", { "data-aspetto": p.aspetto ?? "oggi", "data-prodotto": p.prodotto });`,
  "@/components/landing/consulenza/PannelloProblemi": `export default function PannelloProblemi() { return null; }`,
  // `react` solo per i due file che hanno stato: il resto dell'albero usa React vero
  "react#banco": `
    export * from ${JSON.stringify(reale)};
    export const useState = (i) => globalThis.__banco.useState(i);
    export const useRef = (i) => globalThis.__banco.useRef(i);
    export const useEffect = (f, d) => globalThis.__banco.useEffect(f, d);`,
  "react-dom#banco": `import React from "react"; export const createPortal = (c, el) => React.createElement("portale-finto", { "data-slot": el && el.nome }, c);`,
});

async function caricaBanco(radice) {
  const richiedi = createRequire(join(radice, "package.json"));
  const esbuild = richiedi("esbuild");
  const reale = richiedi.resolve("react");
  const dir = mkdtempSync(join(tmpdir(), "prova-t97b-"));
  try {
    const entrata = join(dir, "entrata.tsx");
    writeFileSync(
      entrata,
      `import { renderToStaticMarkup } from "react-dom/server";
       export * from ${JSON.stringify(join(radice, FILE))};
       export * from "@/shop/cms/vetrina-scheda";
       export * from "@/shop/cms/vetrina-fiducia";
       export * from "@/shop/cms/vetrina-galleria";
       export * from "@/shop/cms/vetrina-varianti";
       export * from "@/shop/cms/vetrina-contenuto";
       export { TESTI_SHOP, TESTI_PROVVISORI } from "@/landing/testi-shop";
       export const disegna = (albero) => renderToStaticMarkup(albero);`,
    );
    const finti = FINTI(reale);
    const dellaPagina = (importer) => importer.startsWith(join(radice, "src/components/shop/pagine")) || importer.endsWith("scheda/BloccoAcquisto.tsx");
    const r = await esbuild.build({
      entryPoints: [entrata], bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic", loader: { ".tsx": "tsx" },
      alias: { "@": join(radice, "src") }, absWorkingDir: radice, nodePaths: [join(radice, "node_modules")], logLevel: "silent",
      define: { "import.meta.env": JSON.stringify({ DEV: false, PROD: true, SSR: true }) },
      plugins: [{
        name: "finti",
        setup(b) {
          b.onResolve({ filter: /.*/ }, (a) => {
            if ((a.path === "react" || a.path === "react-dom") && dellaPagina(a.importer)) return { path: `${a.path}#banco`, namespace: "finto" };
            return finti[a.path] !== undefined ? { path: a.path, namespace: "finto" } : null;
          });
          b.onLoad({ filter: /.*/, namespace: "finto" }, (a) => ({ contents: finti[a.path], loader: "js", resolveDir: radice }));
        },
      }],
    });
    const file = join(dir, "banco.cjs");
    writeFileSync(file, r.outputFiles[0].text);
    return richiedi(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const figli = (el) => {
  const c = el?.props?.children;
  return c == null ? [] : Array.isArray(c) ? c.flat(Infinity) : [c];
};
/** Tutti gli elementi dell'albero per cui `test` è vero (l'albero è quello che la pagina ha restituito, non ancora disegnato). */
function trova(el, test, fuori = []) {
  if (el && typeof el === "object") {
    if (test(el)) fuori.push(el);
    for (const f of figli(el)) trova(f, test, fuori);
  }
  return fuori;
}
const di = (nome) => (el) => el?.type?.name === nome;

/** Monta `PaginaScheda(props)` nel banco: `slot` è il nodo che il guscio mette in fondo (o `null`: il guscio non l'ha). Gli effetti girano dopo ogni disegno. */
function monta(M, props, { slot = null, count = 0 } = {}) {
  const salvati = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout, document: globalThis.document };
  globalThis.setTimeout = () => 1;
  globalThis.clearTimeout = () => {};
  globalThis.document = { querySelector: (sel) => (sel === M.SLOT_BARRA_FISSA ? slot : null) };
  const b = {
    slots: [], k: 0, sporco: false, effetti: [], puliture: [], aggiunte: [], eventi: [], contatori: [], tracce: [], props, albero: null, chiave: undefined, render: 0,
    carrello: { count, lines: [], add: (...a) => b.aggiunte.push(a) },
    useState(iniziale) {
      const i = b.k++;
      if (!b.slots[i]) {
        const s = { v: typeof iniziale === "function" ? iniziale() : iniziale };
        s.set = (x) => { const nv = typeof x === "function" ? x(s.v) : x; if (!Object.is(nv, s.v)) { s.v = nv; b.sporco = true; } };
        b.slots[i] = s;
      }
      return [b.slots[i].v, b.slots[i].set];
    },
    useRef(iniziale) {
      const i = b.k++;
      if (!b.slots[i]) b.slots[i] = { current: iniziale };
      return b.slots[i];
    },
    useEffect(f) {
      const i = b.k++;
      if (!b.slots[i]) { b.slots[i] = { effetto: true }; b.effetti.push(f); }
    },
    ridisegna() {
      globalThis.__banco = b;
      b.k = 0; b.sporco = false; b.render++;
      const el = M.PaginaScheda(b.props);
      b.chiave = el?.key;
      b.albero = el ? el.type(el.props) : null;
    },
    assesta() {
      for (let n = 0; ; n++) {
        if (n > 20) throw new Error("banco: la pagina non si assesta");
        for (const f of b.effetti.splice(0)) b.puliture.push(f());
        if (!b.sporco) break;
        b.ridisegna();
      }
    },
    agisci(fn) { globalThis.__banco = b; fn(); b.ridisegna(); b.assesta(); },
    /** Cambiano le proprietà (stessa pagina, stato che resta) e si ridisegna. */
    con(props2) { b.props = props2; b.agisci(() => {}); },
    html: () => M.disegna(b.albero),
    uno: (nome) => trova(b.albero, di(nome))[0],
    tutti: (nome) => trova(b.albero, di(nome)),
    smonta() {
      for (const p of b.puliture.splice(0)) p?.();
      Object.assign(globalThis, { setTimeout: salvati.setTimeout, clearTimeout: salvati.clearTimeout });
      if (salvati.document === undefined) delete globalThis.document; else globalThis.document = salvati.document;
    },
  };
  globalThis.__banco = b;
  b.ridisegna();
  b.assesta();
  return b;
}

export async function prove(_mod, { c, gruppo, radice }) {
  gruppo("VETRINA V1 · T97b · LA PAGINA DELLA SCHEDA PRODOTTO (23/11/2026)");

  const file = join(radice, FILE);
  const esiste = existsSync(file);
  c("il file esiste (components/shop/pagine/PaginaScheda.tsx)", true, esiste);
  if (!esiste) return;
  const src = readFileSync(file, "utf8");
  const codice = senzaCommenti(src);
  const M = await caricaBanco(radice);
  const T = M.TESTI_SHOP;
  const P = M.TESTI_PROVVISORI;

  const alfa = per("patch-prova-alfa"); // Colore ×3, prezzi diversi, FAQ, box, correlato
  const shampoo = per("shampoo-prova"); // cura
  const kit = per("kit-prova"); // kit: «Cosa contiene»
  const derm = D.INVISIBLE_DERM;
  const cassa = { sicuro: true, metodi: ["Carta", "PayPal"] };
  const contenuto = { testi: Object.fromEntries(Object.entries(D.TESTI_CONFERMATI_PIENI).map(([k, v]) => [`shop.conf.${k}`, v])), media: {} };
  const cms = (prodotto) => ({ tipo: "cms", prodotto });
  const proprieta = (prodotto, extra = {}) => ({ scheda: cms(prodotto), tariffa: D.TARIFFA_OK, testi: contenuto, cassa, anteprima: false, ...extra });
  const SLOT = { nome: "slot-in-fondo-al-guscio", querySelector: () => null };
  const blocchiDi = (p, carrelloVuoto = true) => M.bloccheScheda(p, { tariffa: D.TARIFFA_OK, testi: M.confermatiDa(contenuto), cassa, carrelloVuoto, contenuto: { testi: M.testiDi(contenuto), media: M.mediaDi(contenuto) } });
  const pagine = [];
  const apri = (p, extra = {}, opz = { slot: SLOT }) => (pagine.push(monta(M, proprieta(p, extra), opz)), pagine.at(-1));

  try {
    // ════ 0 · IL CONTRATTO ════════════════════════════════════════════════════════════════════════════════
    c("esporta `PaginaScheda`, `ripulisciScelta`, `ConfineErrore` e il selettore dello slot della barra", [true, true, true, "[data-slot-barra-fissa]"], [typeof M.PaginaScheda === "function", typeof M.ripulisciScelta === "function", typeof M.ConfineErrore === "function", M.SLOT_BARRA_FISSA]);
    c("`scheda.tipo` diverso da `cms` (codice, non_trovato, temporaneo): la pagina non monta NIENTE (nota 5: si cade sul componente di oggi)", [null, null, null], ["codice", "non_trovato", "temporaneo"].map((tipo) => M.PaginaScheda({ ...proprieta(alfa), scheda: { tipo } })));
    c("`scheda` assente o storta: nessun errore, nessun disegno", [null, null], [M.PaginaScheda({ scheda: null }), M.PaginaScheda({})]);
    const elA = M.PaginaScheda(proprieta(alfa));
    const elB = M.PaginaScheda(proprieta(per("patch-prova-beta")));
    c("la pagina è montata con `key={slug}`: cambiando prodotto lo stato riparte da zero (A → B → A)", [alfa.slug, "patch-prova-beta", false], [elA.key, elB.key, elA.key === elB.key]);

    // ════ 1 · LA STRUTTURA: UN SOLO ACQUISTO, LO STESSO BLOCCHI, LA BARRA NELLO SLOT ═══════════════════════
    const a = apri(alfa);
    const htmlA = a.html();
    const testoA = leggibile(htmlA);
    c("il disegno non è vuoto e non porta «undefined», «null», «NaN» né «[object»", [true, false], [htmlA.length > 500, /undefined|\bnull\b|NaN|\[object/.test(htmlA)]);
    c("un solo H1 (il nome del prodotto), un solo blocco d'acquisto, una sola galleria", [1, 1, 1, alfa.nome], [conta(htmlA, "<h1"), a.tutti("BloccoAcquisto").length, a.tutti("GalleriaProdotto").length, leggibile((htmlA.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) ?? [])[1] ?? "")]);
    const blocco = a.uno("BloccoAcquisto");
    const barra = a.uno("BarraAcquisto");
    c("la barra d'acquisto c'è, nello slot del guscio (portale), una sola", [1, SLOT.nome], [a.tutti("BarraAcquisto").length, trova(a.albero, (e) => e.type === "portale-finto")[0]?.props["data-slot"]]);
    // prima → dopo (E18 T7): la barra riceve `daBarra` (fa `acquisto.aggiungi` e poi riporta il fuoco), non più `aggiungi` stesso; `aggiunto` è `nelCarrello` (resta), non i 2 s: perché V-25 e C-19
    c("`useAcquisto` è chiamato UNA volta: la barra riceve lo STESSO stato del blocco (`nelCarrello`, `esaurito`) e fa lo STESSO gesto (un solo gesto: la prova «dalla barra» sotto)", [true, true], [barra.props.aggiunto === blocco.props.acquisto.nelCarrello, barra.props.esaurito === blocco.props.acquisto.esaurito]);
    c("…e nel sorgente `useAcquisto(` compare una volta sola", 1, conta(codice, /\buseAcquisto\(/g));
    const sez1 = a.tutti("SezioniScheda1");
    const sez2 = a.tutti("SezioniScheda2");
    // prima → dopo (E18 T7, C-21): le sezioni non sono più due gruppi (media, poi testo) con tutti i blocchi, ma un pezzo per blocco NELL'ORDINE dei blocchi (colore, come si usa, confezione, FAQ, scheda tecnica, avvertenze, descrizione, box): sul telefono l'ordine di C-21, sul computer i pannelli a sinistra
    const ORDINE_PEZZI = ["colore", "comeSiUsa", "confezione", "faq", "schedaTecnica", "avvertenze", "descrizioneCompleta", "box"];
    const principale = (e) => e.props.blocchi.find((b) => (e.props.parte === "media" ? ["colore", "confezione"] : e.props.parte === "testo" ? ["comeSiUsa", "schedaTecnica", "avvertenze"] : ORDINE_PEZZI).includes(b.id))?.id;
    const idPezzi = trova(a.albero, (e) => ["SezioniScheda1", "SezioniScheda2"].includes(e.type?.name)).map(principale);
    c("ogni blocco di sezione ha il suo pezzo (`SezioniScheda1`/`SezioniScheda2` con SOLO i suoi blocchi), nell'ordine di `bloccheScheda`; mai un blocco in due pezzi", [ORDINE_PEZZI.filter((id) => blocchiDi(alfa).some((b) => b.id === id)), true], [idPezzi, sez1.concat(sez2).every((e) => e.props.blocchi.every((b) => blocchiDi(alfa).some((x) => JSON.stringify(x) === JSON.stringify(b))))]);
    c("(col colore assente) la confezione («media») riceve il suo blocco più la scheda tecnica (la riga «Ingredienti» della cura passa dall'una all'altra); le altre sezioni sono «testo»; prima, con un colore: colore e confezione (`parte` «media») ricevono il solo blocco della loro sezione (la confezione porta con sé la scheda tecnica: la riga «Ingredienti» della cura passa dall'una all'altra); le altre sezioni sono «testo»", [["testo", "media", "testo", "testo"], true], [sez1.map((e) => e.props.parte), sez1.every((e) => e.props.parte === "testo" || e.props.blocchi.every((b) => ["colore", "confezione", "schedaTecnica"].includes(b.id)))]);
    c("`BloccoAcquisto` riceve il blocco `acquisto`, le voci di fiducia vere (da `vociFiducia`) e i testi confermati", [true, true, true], [
      JSON.stringify(blocco.props.blocco) === JSON.stringify(blocchiDi(alfa).find((b) => b.id === "acquisto")),
      JSON.stringify(blocco.props.voci) === JSON.stringify(M.vociFiducia({ tariffa: D.TARIFFA_OK, testi: M.confermatiDa(contenuto), prodotto: alfa, cassa })),
      JSON.stringify(blocco.props.testi) === JSON.stringify(M.confermatiDa(contenuto)),
    ]);
    c("la galleria riceve `ordinaGalleria(media)` (la foto di scala seconda)", [M.ordinaGalleria(alfa.media).map((d) => d.id)], [a.uno("GalleriaProdotto").props.diapositive.map((d) => d.id)]);
    c("l'ordine nel documento: foto → H1 → box della consulenza (dopo le FAQ), nessuna consulenza tra il prodotto e il bottone (V1-S1)", true, htmlA.indexOf("<img") < htmlA.indexOf("<h1") && htmlA.indexOf("<h1") < htmlA.indexOf(T.scheda.faq) && htmlA.indexOf(T.scheda.faq) < htmlA.indexOf("<box-consulenza>") && htmlA.indexOf("<box-consulenza>") > htmlA.indexOf("data-barra-nascondi"));
    c("la barra d'acquisto è davvero disegnata (regione con `data-barra-fissa`) e NON c'è nessuna barra della consulenza", [1, 0], [conta(htmlA, 'data-barra-fissa="acquisto"'), conta(htmlA, 'data-barra-fissa="consulenza"')]);
    c("il guscio non ha lo slot: la barra non si disegna (e niente si rompe)", [0, 1], (() => { const s = apri(alfa, {}, { slot: null }); return [s.tutti("BarraAcquisto").length, conta(s.html(), "<h1")]; })());
    // prima → dopo (E18 T7): la colonna è sticky TUTTA (con «Di cosa si tratta»): `lg:row-span-3` (le righe dei pannelli a sinistra) e il blocco sta in una colonna che neutralizza il suo `lg:sticky`
    c("il blocco d'acquisto è figlio diretto della colonna di destra: colonna con `lg:col-start-2` e `lg:row-span-3`, nessun antenato con `overflow`", [true, true, false], (() => {
      const colonna = trova(a.albero, (e) => figli(e).some((f) => f?.type?.name === "BloccoAcquisto"))[0];
      return [/\blg:col-start-2\b/.test(colonna?.props.className ?? ""), /\blg:row-span-3\b/.test(colonna?.props.className ?? ""), /overflow/.test(codice)];
    })());
    // T102 A12: prima la pagina schiacciava tutti gli h2 a 18 px con `[&_h2]:text-lg`; ora ogni file dà il suo titolo `text-xl md:text-2xl` (20/24 px) e la pagina non forza niente
    const classiTitoli = ["scheda/SezioniScheda1.tsx", "scheda/SezioniScheda2.tsx", "TiServeAnche.tsx"].map((f) => {
      const t = senzaCommenti(readFileSync(join(radice, "src/components/shop", f), "utf8"));
      return (t.match(/(?:const (?:H2|CLASSI_TITOLO) = |<h2\b[^>]*className=)"([^"]*)"/) ?? [])[1] ?? "";
    });
    c("tutti gli h2 delle sezioni hanno la stessa misura (`text-xl md:text-2xl`, grassetto) e la pagina non li forza più", [true, true, 0], [classiTitoli.every((k) => /\btext-xl\b/.test(k) && /\bmd:text-2xl\b/.test(k) && /\bfont-bold\b/.test(k)), new Set(classiTitoli).size === 1, trova(a.albero, (e) => typeof e.props?.className === "string" && /\[&_h2\]/.test(e.props.className)).length]);

    // ── il kit: «Cosa contiene» una volta sola ──
    const k = apri(kit);
    c("il kit: «Cosa contiene» compare UNA volta (lo disegna solo `SezioniScheda1`, passa lo stesso `blocchi` a tutte e due)", 1, conta(leggibile(k.html()), P.scheda.cosaContiene));
    c("la cura e il kit: nessun box della consulenza e nessun pop-up (solo patch)", [0, 0, 0, 0], [conta(apri(shampoo).html(), "<box-consulenza"), conta(k.html(), "<box-consulenza"), conta(apri(shampoo).html(), "<popup-uscita"), conta(k.html(), "<popup-uscita")]);

    // ════ 2 · LA SCELTA: DELLA PAGINA, ZERO ALL'INIZIO, RIPULITA, LA STESSA PER BARRA E BLOCCO ═══════════════
    c("all'inizio nessuna scelta: il blocco e la barra non hanno variante", [{}, null], [blocco.props.scelta, blocco.props.acquisto.variante]);
    // difetto A (collaudo E18): con cifre diverse la barra dice «Da 120,00 €» come la pagina, mai «—» (la parola «Da» c'è: mai un «da» senza la parola)
    const testoBarraA = leggibile(htmlA.slice(htmlA.indexOf('data-barra-fissa="acquisto"')));
    c("nulla scelto e cifre diverse: la barra dice «Da …» col prezzo più basso, come la pagina, e NON «—»", [true, false], [testoBarraA.includes(P.card.da.replace("{prezzo}", formatta(alfa.prezzoDaCent))), testoBarraA.includes("—")]);
    const castano = alfa.opzioni[0].valori[1].valore;
    const sceltaCastano = { [alfa.opzioni[0].nome]: castano };
    a.agisci(() => a.uno("BloccoAcquisto").props.onScegli(sceltaCastano));
    const varCastano = M.varianteScelta(alfa, sceltaCastano);
    c("`onScegli` della pagina: il blocco riceve la scelta nuova e la variante che le corrisponde", [sceltaCastano, varCastano.sku], [a.uno("BloccoAcquisto").props.scelta, a.uno("BloccoAcquisto").props.acquisto.variante?.sku]);
    const htmlScelto = a.html();
    c("la barra legge la STESSA scelta: il suo prezzo è quello della variante scelta, dal server", [true, true], [leggibile(htmlScelto.slice(htmlScelto.indexOf('data-barra-fissa="acquisto"'))).includes(formatta(varCastano.prezzoCent)), typeof a.uno("BarraAcquisto").props.onAggiungi === "function"]);
    c("un prodotto con un prezzo solo (cura con una variante): la barra mostra quel prezzo, non «—»", true, (() => { const s = apri(per("balsamo-prova")); const h = s.html(); return leggibile(h.slice(h.indexOf('data-barra-fissa="acquisto"'))).includes(formatta(per("balsamo-prova").prezzoDaCent)); })());
    // un valore che sparisce dal prodotto (stessa pagina, dati nuovi): la scelta si ripulisce da sola
    const senzaCastano = copia(alfa);
    senzaCastano.opzioni[0].valori = senzaCastano.opzioni[0].valori.filter((v) => v.valore !== castano);
    senzaCastano.varianti = senzaCastano.varianti.filter((v) => v.opzioni[alfa.opzioni[0].nome] !== castano);
    a.con(proprieta(senzaCastano));
    c("un valore spariti dal prodotto: la scelta si ripulisce (e senza variante nessuna riga nel carrello)", [{}, null], [a.uno("BloccoAcquisto").props.scelta, a.uno("BloccoAcquisto").props.acquisto.variante]);
    c("`ripulisciScelta`: toglie i valori spariti e le chiavi che il prodotto non ha, tiene il resto", [{ Colore: alfa.opzioni[0].valori[0].valore }, {}, {}], [
      M.ripulisciScelta(alfa, { Colore: alfa.opzioni[0].valori[0].valore, Misura: "XL", Altro: "x" }),
      M.ripulisciScelta(alfa, { Colore: "Inventato" }),
      M.ripulisciScelta(per("kit-prova"), { Colore: "Nero" }),
    ]);
    c("`ripulisciScelta` con scelta assente o storta non lancia", [{}, {}, {}], [M.ripulisciScelta(alfa, null), M.ripulisciScelta(alfa, undefined), M.ripulisciScelta({ ...alfa, opzioni: null }, { Colore: "x" })]);

    // ── il gesto dalla barra: un solo AddToCart, mai una riga senza SKU ──
    const g = apri(alfa);
    g.agisci(() => g.uno("BarraAcquisto").props.onAggiungi());
    c("«Aggiungi» dalla barra senza aver scelto: niente nel carrello e nessun evento (mai una riga senza SKU)", [0, 0], [g.aggiunte.length, g.eventi.length]);
    g.agisci(() => g.uno("BloccoAcquisto").props.onScegli(sceltaCastano));
    g.agisci(() => g.uno("BarraAcquisto").props.onAggiungi());
    c("scelta completa + «Aggiungi» dalla barra: UNA riga nel carrello con lo SKU della variante scelta e il prezzo del server", [1, varCastano.sku, varCastano.prezzoCent], [g.aggiunte.length, g.aggiunte[0]?.[3]?.sku, g.aggiunte[0]?.[3]?.snap?.prezzoCent]);
    c("…e UN solo `AddToCart` (con lo SKU della variante), non due", [1, [varCastano.sku]], [g.eventi.filter(([n]) => n === "AddToCart").length, g.eventi.find(([n]) => n === "AddToCart")?.[1]?.contentIds]);
    c("…e il blocco e la barra dicono «Aggiunto» insieme (stesso stato)", [true, true], [g.uno("BloccoAcquisto").props.acquisto.aggiunto, g.uno("BarraAcquisto").props.aggiunto]);
    c("la pagina non emette `ViewContent` (lo fa la rotta, T97a) né altro: gli unici eventi sono quelli del gesto", [["AddToCart"]], [[...new Set(g.eventi.map(([n]) => n))]]);

    // ════ 3 · ANTEPRIMA E PRODOTTI CHE NON SI COMPRANO ═════════════════════════════════════════════════════
    const an = apri(alfa, { anteprima: true });
    const htmlAn = an.html();
    // prima → dopo (E18 T7, C-20, V-18): «niente bottone, niente barra, niente `data-barra-nascondi`» → «il bottone c'è ma SPENTO (aria-disabled, nessun gestore) con l'attributo `dentro`, la barra c'è ma SPENTA (nel guscio con lo slot)», perché il titolare giudica anche il bottone e la barra e niente si compra
    c("anteprima (D94, C-20): il bottone «Aggiungi al carrello» c'è ma è spento (`aria-disabled`, mai `disabled`, nessun `onClick`), la barra c'è spenta, un solo `data-barra-nascondi`", [true, true, 1, 1], [htmlAn.includes(`>${T.scheda.aggiungi}<`), /<button[^>]*type="button"[^>]*aria-disabled="true"[^>]*data-barra-nascondi="dentro"/.test(htmlAn) || /<button[^>]*aria-disabled="true"[^>]*data-barra-nascondi="dentro"/.test(htmlAn), an.tutti("BarraAcquisto").length, conta(htmlAn, 'data-barra-fissa="acquisto"')]);
    c("anteprima: selettore, riga «Spedizione», fiducia, prezzo e la riga «Anteprima: il bottone è spento.» ci sono (si controlla la bozza)", [true, true, true, true, true], [conta(htmlAn, 'role="radiogroup"') > 0, leggibile(htmlAn).includes("Spedizione:"), conta(htmlAn, '<ul role="list"') > 0, leggibile(htmlAn).includes(T.carrello.ivaInclusa), leggibile(htmlAn).includes(T.schedaNuova.anteprimaBottoneSpento)]);
    an.agisci(() => an.uno("BloccoAcquisto").props.onScegli(sceltaCastano));
    an.agisci(() => an.uno("BloccoAcquisto").props.acquisto.aggiungi());
    c("anteprima: nemmeno col gesto si compra (niente nel carrello, nessun evento)", [0, 0], [an.aggiunte.length, an.eventi.length]);
    const conElenco = apri({ ...copia(alfa), anteprima: { nascosti: [] } }, { anteprima: false });
    c("il prodotto che porta il suo elenco `anteprima` (dal server) vale come anteprima anche se la proprietà è falsa: barra SPENTA, bottone spento, niente pop-up", [true, true, 0], [conElenco.uno("BarraAcquisto")?.props.spenta, /aria-disabled="true"/.test(conElenco.html()), conta(conElenco.html(), "<popup-uscita")]);
    c("anteprima: nessun pop-up d'uscita", 0, conta(htmlAn, "<popup-uscita"));
    const dm = apri(derm);
    const htmlDm = dm.html();
    c("Invisible Derm (non si compra): c'è la scheda, ma nessuna barra, nessun pop-up, nessun selettore, nessuna cifra, nessun box", [1, 0, 0, 0, 0, false, 0], [conta(htmlDm, "<h1"), dm.tutti("BarraAcquisto").length, conta(htmlDm, "<popup-uscita"), conta(htmlDm, 'role="radiogroup"'), conta(htmlDm, "<box-consulenza"), /€/.test(htmlDm), conta(htmlDm, "data-barra-nascondi")]);
    dm.agisci(() => dm.uno("BloccoAcquisto").props.acquisto.aggiungi());
    c("Invisible Derm: il gesto non fa niente (la guardia `acquistabile` di `useAcquisto` regge)", [0, 0], [dm.aggiunte.length, dm.eventi.length]);

    // ════ 4 · IL POP-UP D'USCITA: SOLO PATCH, SOLO CARRELLO VUOTO ══════════════════════════════════════════
    const pop = (p, count) => monta(M, proprieta(p), { slot: SLOT, count });
    const conPop = pop(alfa, 0);
    pagine.push(conPop);
    c("patch con il carrello vuoto: un pop-up d'uscita con l'aspetto dello shop e il nome del prodotto", [1, "shop", alfa.nome], [conta(conPop.html(), "<popup-uscita"), conPop.html().match(/data-aspetto="([^"]*)"/)?.[1], conPop.html().match(/data-prodotto="([^"]*)"/)?.[1]]);
    const conRighe = pop(alfa, 2);
    pagine.push(conRighe);
    c("patch con qualcosa nel carrello: nessun pop-up", 0, conta(conRighe.html(), "<popup-uscita"));
    c("il pop-up lo decide `popupPuoMontarsi` (T78), non una regola riscritta qui", [true, true], [/popupPuoMontarsi/.test(codice), /aspetto="shop"/.test(codice)]);

    // ════ 5 · GALLERIA: CONFINE D'ERRORE E PRECARICAMENTO DELLA LIGHTBOX ═══════════════════════════════════
    const confine = a.tutti("ConfineErrore").find((e) => trova(e, di("GalleriaProdotto")).length > 0);
    c("la galleria sta dentro un confine d'errore (se la lightbox non si scarica la scheda non cade)", true, !!confine);
    const istanza = new M.ConfineErrore({ children: "intero", fallback: "riserva" });
    istanza.state = { guasto: false };
    const dopo = [istanza.render()];
    istanza.state = M.ConfineErrore.getDerivedStateFromError(new Error("pezzo non scaricato"));
    c("`ConfineErrore`: finché va bene mostra il contenuto, dopo un errore la riserva (mai un errore a tutta la pagina)", ["intero", "riserva"], [dopo[0], istanza.render()]);
    const ariaPrecarico = trova(a.albero, (e) => typeof e.props?.onPointerDownCapture === "function" && typeof e.props?.onFocusCapture === "function");
    c("il precaricamento della lightbox parte al primo `pointerdown` o `focus` sulla galleria (una volta: richiamarlo non rompe)", [1, true], [ariaPrecarico.length, (() => { try { ariaPrecarico[0].props.onPointerDownCapture(); ariaPrecarico[0].props.onFocusCapture(); return true; } catch { return false; } })()]);
    c("il precaricamento è l'import della stessa lightbox che usa la galleria (stesso pezzo), senza passare per Radix a mano", [true, false], [/import\("@\/components\/shop\/scheda\/Lightbox"\)/.test(codice), /@radix-ui/.test(codice)]);
    const riserva = trova(a.albero, di("ConfineErrore"))[0]?.props.fallback;
    c("la riserva della galleria mostra comunque la foto principale (la pagina resta usabile)", true, !!riserva && /FotoShop/.test(src));

    // ════ 6 · LA CONSULENZA DEL COLORE ═════════════════════════════════════════════════════════════════════
    const col = apri(alfa);
    c("prima del tocco il pannello della consulenza non è montato", 0, trova(col.albero, (e) => typeof e.props?.onApertoChange === "function").length);
    col.agisci(() => col.tutti("SezioniScheda1")[0].props.onConsulenza());
    c("«Hai dubbi tra due tonalità?»: conta `ClickConsulenza` (solo contatore, punto «colore») e monta il pannello aperto, dentro il confine d'errore", [[["ClickConsulenza", { punto: "colore" }]], true], [col.contatori, trova(col.albero, (e) => e.props?.aperto === true && typeof e.props?.onApertoChange === "function").length === 1]);

    // ════ 7 · IL SORGENTE ══════════════════════════════════════════════════════════════════════════════════
    c("monta i pezzi già fatti: galleria, blocco d'acquisto, barra, sezioni 1 e 2 (T86, T87b, T84a, T88a, T88b)", [true, true, true, true, true, true], ["GalleriaProdotto", "BloccoAcquisto", "BarraAcquisto", "SezioniScheda1", "SezioniScheda2", "useAcquisto"].map((n) => new RegExp(`\\b${n}\\b`).test(codice)));
    c("riusa la logica già provata: `bloccheScheda`, `vociFiducia`, `ordinaGalleria`, `testiDi`, `mediaDi`, `confermatiDa`, `popupPuoMontarsi`", Array(7).fill(true), ["bloccheScheda", "vociFiducia", "ordinaGalleria", "testiDi", "mediaDi", "confermatiDa", "popupPuoMontarsi"].map((n) => new RegExp(`\\b${n}\\b`).test(codice)));
    c("la barra va nello slot con un portale (`createPortal`), che si cerca dopo il montaggio (mai durante il disegno sul server)", [true, true, true], [/\bcreatePortal\(/.test(codice), /document\.querySelector\(SLOT_BARRA_FISSA\)/.test(codice), /useEffect\(/.test(codice)]);
    c("nessuna `BarraConsulenza` (V1-T8: la monta solo il guscio) e nessuna barra della consulenza nel sorgente", false, /BarraConsulenza|data-barra-fissa="consulenza"/.test(codice));
    c("`PopupUscita` è importato qui e solo qui nello shop nuovo (V1-T8)", true, /import \{ PopupUscita \}/.test(codice));
    c("nessun evento d'ingresso: né `ViewContent` né `emettiEvento` (la pagina non lo emette: lo fa la rotta, T97a); l'`AddToCart` è di `useAcquisto`", [false, false], [/ViewContent/.test(codice), /emettiEvento/.test(codice)]);
    c("nessuna chiamata al server né rete (`*.functions`, `fetch`): la pagina riceve tutto dalla rotta", false, /\.functions|\bfetch\(|\.server/.test(codice));
    c("nessuna lettura di `localStorage`/`sessionStorage`: il prezzo viene dal prodotto del server", false, /localStorage|sessionStorage/.test(codice));
    c("nessuna cifra né frase scritta nella pagina (le parole sono di `testi-shop.ts`): niente importi, niente «Aggiungi al carrello», «IVA inclusa», «Spedizione»", [false, false], [/\b\d+[.,]\d{2}\b/.test(codice), /["'`]\s*(Aggiungi al carrello|IVA inclusa|Spedizione|Aggiunto|Esaurito|Vai al carrello)/.test(codice)]);
    c("nessun `fbq`, `ttq`, `gtag`, nessun `dangerouslySetInnerHTML`, nessun `toast`", [false, false, false], [/\b(fbq|ttq|gtag)\b/.test(codice), /dangerouslySetInnerHTML/.test(codice), /toast|sonner/i.test(codice)]);
    c("nessun «da confermare», `{{` o indirizzo dello studio nel sorgente (nemmeno nei commenti)", [false, false, false], [/da confermare/i.test(src), /\{\{/.test(src.replaceAll("={{", "")), /Scipioni|\bVia\s+[A-Z]\w+\s+\d/.test(src)]);
    c("nessuna ombra, sfocatura o gradiente scritti qui (colori e bordi, non effetti)", false, /shadow-|backdrop-|blur-|bg-gradient/.test(codice));
    const html = [htmlA, htmlAn, htmlDm, k.html(), conPop.html()].join("\n");
    c("nessuna parola vietata, segnaposto, stella né scarsità in nessuno stato disegnato", [[], false], [D.trovaParoleVietate(leggibile(html)), /\{\{|da confermare|Scipioni|ultim[io] pezz|\bstell/i.test(html)]);
    c("la pagina la monta solo la rotta della scheda (T97a; `routeTree.gen.ts` no)", ["src/routes/shop.prodotto.$slug.tsx"], camminaSrc(join(radice, "src/routes")).filter((f) => /PaginaScheda/.test(readFileSync(f, "utf8"))).map((f) => f.slice(radice.length + 1)));
    c("l'unico file di `src/` che importa `PaginaScheda` è la rotta della scheda (nessuno dei pezzi la richiama)", ["src/routes/shop.prodotto.$slug.tsx"], camminaSrc(join(radice, "src")).filter((f) => !f.endsWith("PaginaScheda.tsx") && /pagine\/PaginaScheda/.test(readFileSync(f, "utf8"))).map((f) => f.slice(radice.length + 1)));
    // ════ 8 · E18 T7: LA PAGINA INTERA CON I PEZZI NUOVI ═══════════════════════════════════════════════════
    const COLORE = { testi: contenuto.testi, media: { "shop.coloriFoto": "https://media.prova.test/colori.webp" } };
    const colonnaDi = (pg) => trova(pg.albero, (e) => figli(e).some((f) => f?.type?.name === "BloccoAcquisto"))[0];
    const idDi = (pg, nome) => pg.tutti(nome).flatMap((e) => (e.props.blocchi ?? []).map((b) => b.id));

    // — `contesto.contenuto` (C-26): senza foto o video del colore nel contenuto, il blocco `colore` non arriva alle sezioni —
    c("`bloccheScheda` riceve `contenuto`: senza media del colore nel contenuto della pagina il blocco colore NON c'è (e il titolo nemmeno)", [false, false], [idDi(a, "SezioniScheda1").includes("colore"), leggibile(htmlA).includes(T.scheda.coloreTitolo)]);
    const aCol = apri(alfa, { testi: COLORE });
    c("…con la foto del colore nel contenuto il blocco c'è e il pannello pure", [true, true], [idDi(aCol, "SezioniScheda1").includes("colore"), leggibile(aCol.html()).includes(T.scheda.coloreTitolo)]);
    c("`contenuto` si ricava da `testiDi` e `mediaDi` (nel sorgente)", true, /contenuto:\s*\{\s*testi:\s*testiPagina,\s*media:\s*mediaPagina\s*\}/.test(codice));

    // — la galleria sa il tipo (C-7): una patch con la foto del colore la porta seconda —
    const conLuce = copia(alfa);
    conLuce.media.find((m) => m.slot === "foto3").sottoRuolo = "colore_luce";
    const gLuce = apri(conLuce).uno("GalleriaProdotto").props.diapositive.map((d) => d.id);
    c("patch con `colore_luce`: la galleria della pagina ha la foto del colore seconda (e `ordinaGalleria` senza tipo no)", [M.ordinaGalleria(conLuce.media, "patch").map((d) => d.id), true], [gLuce, gLuce[1] === `${alfa.slug}-foto3` && M.ordinaGalleria(conLuce.media).map((d) => d.id)[1] !== gLuce[1]]);
    const cura = copia(shampoo);
    cura.media.find((m) => m.slot === "foto3").sottoRuolo = "colore_luce";
    c("cura con `colore_luce`: l'ordine di sempre", M.ordinaGalleria(cura.media).map((d) => d.id), apri(cura).uno("GalleriaProdotto").props.diapositive.map((d) => d.id));

    // — «Ti serve anche»: la card nuova, una volta, mai quella condivisa col carrello —
    const alfaAgg = { ...copia(alfa), correlato: { ...alfa.correlato, sku: "CUR-SHAMPOO-01", aggiungibile: true, prezziDiversi: false } };
    const htmlAgg = apri(alfaAgg).html();
    c("«Ti serve anche»: `CorrelatoScheda` una volta, nessun `TiServeAnche`, e `SezioniScheda2` non riceve il blocco", [1, 0, false], [a.tutti("CorrelatoScheda").length, a.tutti("TiServeAnche").length, idDi(a, "SezioniScheda2").includes("tiServeAnche")]);
    c("…la card dice «Aggiungi {nome} al carrello» e il titolo «Ti serve anche» c'è una volta sola", [true, 1], [htmlAgg.includes(`aria-label="${T.schedaNuova.correlatoAria.replace("{nome}", alfa.correlato.nome)}"`), conta(leggibile(htmlAgg), T.scheda.tiServeAnche)]);
    c("senza correlato (o per Invisible Derm) nessuna card e nessun titolo «Ti serve anche»", [0, 0], [conta(apri(per("patch-prova-gamma")).html(), T.scheda.tiServeAnche), conta(htmlDm, T.scheda.tiServeAnche)]);

    // — WhatsApp, esclusi, tariffa, consulenza: passano alla pagina resa —
    const conWa = apri(alfa);
    const senzaWa = apri(alfa, { testi: { testi: { "shop.conf.reso": "Testo di prova sul reso." }, media: {} } });
    c("`SezioniScheda1` riceve `whatsapp` solo con il WhatsApp confermato (tutti i pezzi: sì con, no senza)", [true, true], [conWa.tutti("SezioniScheda1").every((e) => e.props.whatsapp === true), senzaWa.tutti("SezioniScheda1").every((e) => e.props.whatsapp === false)]);
    const indirizziGalleria = M.ordinaGalleria(alfa.media, "patch").flatMap((d) => (d.tipo === "foto" ? [d.src.w480, d.src.w960, d.src.w1600] : [d.video, d.copertina]));
    c("`SezioniScheda1` riceve `escludi` = gli indirizzi di foto e video già in galleria (nessuno in più, nessuno in meno)", [indirizziGalleria.sort(), indirizziGalleria.sort()], [[...(a.tutti("SezioniScheda1")[0].props.escludi ?? [])].sort(), indirizziGalleria]);
    c("`BloccoAcquisto` riceve la `tariffa` e `onConsulenza` (senza, «gratuita» non esce e la scheda non acquistabile resta senza bottone blu)", [true, "function"], [blocco.props.tariffa === D.TARIFFA_OK, typeof blocco.props.onConsulenza]);
    c("pagina resa: «Spedizione: 4,90 €.» con la tariffa; con costo zero «Spedizione: gratuita.»", [true, true, false], (() => {
      const gratis = apri(alfa, { tariffa: { ...D.TARIFFA_OK, costoCent: 0 } }).html();
      return [new RegExp(`Spedizione: [^<]*${formatta(490).replace(/[,.]/g, "\\$&")}`).test(leggibile(htmlA)), leggibile(gratis).includes(T.schedaNuova.spedizioneGratuita), leggibile(gratis).includes(formatta(0))];
    })());
    c("pagina resa, Invisible Derm: il bottone blu «Consulenza gratuita» c'è, e il suo tocco apre la consulenza (solo contatore, nessun punto nuovo)", [true, [["ClickConsulenza", { punto: "box" }]], true], (() => {
      const d = apri(derm);
      d.agisci(() => d.uno("BloccoAcquisto").props.onConsulenza());
      return [/<button[^>]*aria-haspopup="dialog"[^>]*>Consulenza gratuita</.test(d.html()), d.contatori, trova(d.albero, (e) => e.props?.aperto === true && typeof e.props?.onApertoChange === "function").length === 1];
    })());
    c("in anteprima il tocco su «Consulenza gratuita» non conta niente (nessun evento in anteprima)", [], (() => { const d = apri({ ...copia(derm), anteprima: { nascosti: [] } }, { anteprima: true }); d.agisci(() => d.uno("BloccoAcquisto").props.onConsulenza()); return d.contatori; })());

    // — la barra: «Vai al carrello» resta (nelCarrello), non solo i 2 secondi —
    c("la barra riceve `aggiunto = acquisto.nelCarrello` (resta finché non si cambia pagina), non i 2 s di `aggiunto`", [true, "aggiunto={acquisto.nelCarrello}"], [barra.props.aggiunto === blocco.props.acquisto.nelCarrello, /aggiunto=\{acquisto\.nelCarrello\}/.test(codice) ? "aggiunto={acquisto.nelCarrello}" : "altro"]);
    c("dopo l'aggiunta la barra dice `aggiunto` e il blocco `nelCarrello`: lo stesso valore", [true, true], [g.uno("BarraAcquisto").props.aggiunto, g.uno("BloccoAcquisto").props.acquisto.nelCarrello]);

    // — anteprima: bottone spento e barra spenta, nessun gestore (C-20, V-18) —
    const barraAn = an.uno("BarraAcquisto");
    c("anteprima (guscio con slot): la barra c'è, nello slot, ed è SPENTA; nel guscio senza slot non c'è", [1, true, SLOT.nome, 0], [an.tutti("BarraAcquisto").length, barraAn?.props.spenta, trova(an.albero, (e) => e.type === "portale-finto")[0]?.props["data-slot"], apri(alfa, { anteprima: true }, { slot: null }).tutti("BarraAcquisto").length]);
    c("barra e bottone spenti in anteprima: `aria-disabled`, nessun `disabled`, niente `AddToCart` e niente nel carrello nemmeno col gesto della barra", [true, 0, 0, 0], (() => {
      const bar = htmlAn.slice(htmlAn.indexOf('data-barra-fissa="acquisto"'));
      an.agisci(() => an.uno("BarraAcquisto").props.onAggiungi?.());
      return [/<button[^>]*aria-disabled="true"/.test(bar), conta(bar.match(/<button[^>]*>/g)?.join("") ?? "", /\sdisabled(=|\s|>)/g), an.aggiunte.length, an.eventi.length];
    })());
    c("anteprima: bottone spento nel blocco con la riga «Anteprima: il bottone è spento.»; un solo `data-barra-nascondi=\"dentro\"` (il bottone), mai sul blocco", [1, true, 1], [conta(htmlAn, 'data-barra-nascondi="dentro"'), leggibile(htmlAn).includes(T.schedaNuova.anteprimaBottoneSpento), conta(htmlAn, "data-barra-nascondi")]);
    c("pagina vera: un solo `data-barra-nascondi=\"dentro\"` e la barra nello slot (non più spenta)", [1, 1, false], [conta(htmlA, 'data-barra-nascondi="dentro"'), conta(htmlA, 'data-barra-fissa="acquisto"'), !!barra.props.spenta]);
    c("nessun `!inAnteprima` per decidere la barra (l'anteprima la disegna spenta)", false, /!inAnteprima[^;]*createPortal|slot\s*&&[^?]*!inAnteprima/.test(codice));

    // — il fuoco, dopo il tocco sulla barra (V-25): il bottone premuto sparisce, il fuoco va sul collegamento «Vai al carrello» —
    {
      const fuochi = [];
      const link = { focus: () => fuochi.push("link") };
      const corpo = {};
      const slotConLink = { nome: SLOT.nome, querySelector: (sel) => (sel.includes("/shop/carrello") ? link : null) };
      const f = monta(M, proprieta(alfa), { slot: slotConLink });
      pagine.push(f);
      globalThis.document.body = corpo;
      globalThis.document.activeElement = corpo; // il fuoco è «caduto» sul corpo della pagina, come quando il bottone premuto sparisce
      f.agisci(() => f.uno("BloccoAcquisto").props.onScegli(sceltaCastano));
      f.agisci(() => f.uno("BarraAcquisto").props.onAggiungi());
      await Promise.resolve();
      c("dopo «Aggiungi» dalla barra con il fuoco caduto sul corpo: il fuoco va sul collegamento «Vai al carrello» della barra", [["link"]], [fuochi]);
      fuochi.length = 0;
      globalThis.document.activeElement = { altro: true }; // il fuoco è altrove (per esempio il selettore): non si tocca
      f.agisci(() => f.uno("BarraAcquisto").props.onAggiungi());
      await Promise.resolve();
      c("se il fuoco non è caduto (sta su un altro elemento) non si sposta", [[]], [fuochi]);
    }

    // — il disegno della pagina: griglia, colonna centrata o ferma, sticky solo con schermo alto, nessun titolo vuoto —
    const una = (slug = "patch-prova-alfa") => D.CATALOGO_UNA_FOTO.find((p) => p.slug === slug);
    const colonnaRicca = colonnaDi(a)?.props.className ?? "";
    c("scheda ricca: colonna destra `sticky` solo con schermo alto ≥ 760 (`[@media(min-height:760px)]:lg:sticky`) a `top-24`, in alto (`lg:self-start`), mai centrata", [true, true, true, false], [/\[@media\(min-height:760px\)\]:lg:sticky/.test(colonnaRicca), /\blg:top-24\b/.test(colonnaRicca), /\blg:self-start\b/.test(colonnaRicca), /\blg:self-center\b/.test(colonnaRicca)]);
    const pov = apri(una());
    const colonnaPovera = colonnaDi(pov)?.props.className ?? "";
    c("scheda povera (una foto, niente pannelli a sinistra): colonna centrata sulla foto (`lg:self-center`) e ferma (nessuno `sticky`)", [true, false], [/\blg:self-center\b/.test(colonnaPovera), /sticky/.test(colonnaPovera)]);
    const poveraColore = apri(una(), { testi: COLORE });
    c("scheda con una foto sola ma col pannello del colore a sinistra: la colonna sta in alto e scorre (come la ricca)", [false, true], [/\blg:self-center\b/.test(colonnaDi(poveraColore)?.props.className ?? ""), /sticky/.test(colonnaDi(poveraColore)?.props.className ?? "")]);
    const conMiniature = apri({ ...copia(alfa), media: alfa.media.slice(0, 2) });
    c("due foto (miniature sotto la foto): la colonna sta in alto e scorre", [false, true], [/\blg:self-center\b/.test(colonnaDi(conMiniature)?.props.className ?? ""), /sticky/.test(colonnaDi(conMiniature)?.props.className ?? "")]);
    c("griglia a due colonne da `lg` (foto 600 / colonna 536, scarto 64) e una colonna sotto; galleria a tutta larghezza sul telefono (`-mx-4`, `min-[360px]:-mx-6`, poi `sm:mx-0`)", [true, true, true], [/lg:grid-cols-\[minmax\(0,1\.12fr\)_minmax\(0,1fr\)\]/.test(codice), /lg:gap-x-16/.test(codice), /-mx-4[^"]*min-\[360px\]:-mx-6[^"]*sm:mx-0/.test(codice)]);
    // difetto B (collaudo E18): senza foto la pagina sta su UNA colonna (nessun vuoto a sinistra, nessun pezzo che finisce sotto a sinistra o in una colonna di troppo)
    const senzaFoto = apri(D.CATALOGO_SENZA_FOTO.find((p) => p.slug === alfa.slug));
    const htmlSF = senzaFoto.html();
    const classeGriglia = htmlSF.match(/<div class="(grid [^"]*)"/)?.[1] ?? "";
    const colonnaSF = colonnaDi(senzaFoto)?.props.className ?? "";
    c("senza foto: la griglia è a una colonna anche dal computer (nessun `lg:grid-cols-[…]` a due colonne), nessuna galleria vuota", [false, 0], [/lg:grid-cols-\[/.test(classeGriglia), senzaFoto.tutti("GalleriaProdotto").length]);
    c("senza foto: la colonna d'acquisto sta nella colonna unica (né `lg:col-start-2` né `lg:row-span-3`, né centrata né sticky) e nessun pezzo è a sinistra (`lg:col-start-1`)", [false, false, false, false, 0], [/lg:col-start-2/.test(colonnaSF), /lg:row-span-3/.test(colonnaSF), /lg:self-center|sticky/.test(colonnaSF), /lg:self-start/.test(colonnaSF), conta(htmlSF, "lg:col-start-1")]);
    c("i pezzi a tutta larghezza occupano TUTTE le colonne (`lg:col-span-full`), mai «due»: in una colonna sola ne nascerebbe una seconda", [false, true], [/lg:col-span-2/.test(htmlSF), /lg:col-span-full/.test(htmlSF)]);
    c("«Di cosa si tratta» sta nella colonna destra, dopo il blocco d'acquisto (e quindi dopo la fiducia), con il filo sopra", [true, true], (() => {
      const col = colonnaDi(a);
      const fig = figli(col);
      const i = fig.findIndex((f) => f?.type?.name === "BloccoAcquisto");
      const dopo = fig.slice(i + 1);
      return [trova({ props: { children: dopo } }, di("DiCosaSiTratta")).length === 1, dopo.some((f) => /border-t/.test(f?.props?.className ?? ""))];
    })());
    c("un solo `DiCosaSiTratta`, e il titolo «Di cosa si tratta» c'è una volta (due versioni dello stesso testo: mai)", [1, 1], [a.tutti("DiCosaSiTratta").length, conta(leggibile(htmlA), T.schedaNuova.diCosaSiTratta)]);

    // — struttura e testi su tutto il catalogo e sui campi mancanti (V-19, V-33, C-33) —
    const stati = [
      ["ricca", alfa], ["cura", shampoo], ["kit", kit], ["non acquistabile", derm], ["esaurita", per("patch-prova-epsilon")], ["povera (una foto)", una()],
      ["senza foto", D.CATALOGO_SENZA_FOTO.find((p) => p.slug === alfa.slug)], ["anteprima", { ...copia(alfa), anteprima: { nascosti: [] } }],
      ["senza categoria", { ...copia(alfa), categorie: [] }], ["senza apertura", { ...copia(alfa), rigaPresentazione: null, descrizioneBreve: "" }],
      ["senza spedizione", alfa, { tariffa: D.TARIFFA_ASSENTE }], ["una sola variante", { ...copia(per("balsamo-prova")) }],
      ["senza sezioni", { ...copia(alfa), passi: [], confezione: [], avvertenze: [], faq: [], caratteristiche: [], descrizioneLunga: null, perChi: null, correlato: null }],
      ["tutto vuoto", { ...copia(shampoo), passi: [], confezione: [], avvertenze: [], faq: [], caratteristiche: [], descrizioneLunga: null, perChi: null, correlato: null, rigaPresentazione: null, descrizioneBreve: "" }],
    ];
    for (const [nome, prodotto, extra] of stati) {
      const pg = apri(prodotto, { anteprima: !!prodotto.anteprima, ...(extra ?? {}) });
      const h = pg.html();
      const t = leggibile(h);
      const titoli = [...h.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => [Number(m[1]), leggibile(m[2])]);
      const vuoti = titoli.filter(([, x]) => x === "");
      // ogni H2 ha qualcosa dopo di sé prima del prossimo titolo (nessun titolo senza contenuto)
      const orfani = [...h.matchAll(/<h2[^>]*>[\s\S]*?<\/h2>\s*(<h[1-6]|<\/section|<\/div><\/div>)/g)].length;
      c(`${nome}: un solo H1, nessun titolo vuoto, H2 per le sezioni e H3 solo per le domande, nessun «undefined/null/NaN»`, [1, 0, true, false], [titoli.filter(([l]) => l === 1).length, vuoti.length, titoli.filter(([l]) => l === 3).every(([, x]) => (prodotto.faq ?? []).some((f) => f.d === x)), /undefined|\bnull\b|NaN|\[object/.test(h)]);
      c(`${nome}: nessun filo orfano (un \`border-t\` di «Di cosa si tratta» solo con il suo contenuto) né due barre né due \`dentro\``, [0, true, true], [orfani, conta(h, "data-di-cosa-si-tratta") === (h.includes(T.schedaNuova.diCosaSiTratta) ? 1 : 0), conta(h, 'data-barra-nascondi="dentro"') <= 1 && conta(h, 'data-barra-fissa="acquisto"') <= 1]);
      // V-33: la frase di apertura (riga o prima frase) non si ripete in altre sezioni della pagina
      const apertura = M.bloccheScheda ? (prodotto.rigaPresentazione || "").trim() : "";
      if (apertura && prodotto.acquistabile) c(`${nome}: la riga di presentazione compare una volta sola nella pagina (V-33)`, 1, conta(t, apertura));
      void orfani;
    }
  } finally {
    for (const p of pagine.reverse()) p.smonta();
  }
}

const camminaSrc = (d) => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? camminaSrc(join(d, e.name)) : /\.(tsx?|mjs)$/.test(e.name) ? [join(d, e.name)] : [])) : []);
