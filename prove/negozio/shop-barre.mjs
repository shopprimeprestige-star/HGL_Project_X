/** ── VETRINA V1 · T84a · LE BARRE FISSE DEL TELEFONO (D83, V1-H5, V1-S6, V1-K1) ───────────────────────────
 *  `src/components/shop/guscio/BarreFisse.tsx`: `BarraAcquisto` (scheda), `BarraCarrello` (carrello), `useAltezzaBanner`.
 *  Cosa deve valere:
 *   · la logica che nasconde la barra è una FUNZIONE PURA (`bloccoCopre`), provata sui bordi: la barra c'è solo quando
 *     il blocco marcato `data-barra-nascondi` è fuori dallo schermo (e non copre mai un bottone);
 *   · il collegamento al browser (`collegaBlocchi`, `collegaAltezzaBanner`) gira qui con un documento FINTO: ascolta,
 *     si scollega, scrive `--banner-h` su `[data-shop-v1]` e lo toglie;
 *   · il disegno (`react-dom/server`): barra BIANCA, `inert` quando nascosta, spazio riservato solo sotto 1024 px,
 *     `bottom: var(--banner-h)`, nessun blu della consulenza, nessun rosso, testi solo da `testi-shop.ts`, prezzi solo da
 *     `PrezzoVista` (mai dalla memoria del browser), carrello vuoto = nessuna barra e nessuno spazio.
 *  Dati inventati, nessuna rete. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gestore, rendiComponente } from "./_rende.mjs";

const requireQui = createRequire(import.meta.url);
const FILE = "src/components/shop/guscio/BarreFisse.tsx";

/** Impacchetta il file (con un finto del router) e ne restituisce le esportazioni, per le funzioni pure e i collegamenti. */
async function carica(radice, file = FILE) {
  const esbuild = requireQui("esbuild");
  const dir = mkdtempSync(join(tmpdir(), "prova-barre-"));
  try {
    const finto = join(dir, "router.mjs");
    writeFileSync(finto, `import React from "react"; export const Link = ({ to, children, ...r }) => React.createElement("a", { ...r, href: to }, children);`);
    const entrata = join(dir, "entrata.ts");
    writeFileSync(entrata, `export * from ${JSON.stringify(join(radice, file))};`);
    const r = await esbuild.build({
      entryPoints: [entrata], bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic",
      alias: { "@": join(radice, "src"), "@tanstack/react-router": finto }, absWorkingDir: radice, nodePaths: [join(radice, "node_modules")], logLevel: "silent",
      define: { "import.meta.env.PROD": "true", "import.meta.env.DEV": "false" },
    });
    const uscita = join(dir, "barre.cjs");
    writeFileSync(uscita, r.outputFiles[0].text);
    return requireQui(uscita);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Un documento e una finestra finti, quanto basta ai collegamenti: eventi, rAF, osservatori, `querySelector`. */
function ambiente({ alto = 800, blocchi = [], banner = null, radice = true, osservatori = true } = {}) {
  const el = (r) => ({ dataset: r.tipo === undefined ? {} : { barraNascondi: r.tipo }, getBoundingClientRect: () => ({ top: r.top, bottom: r.bottom, width: r.width ?? 100, height: r.height ?? 100 }) });
  const stato = { blocchi: blocchi.map(el), banner: banner && { rect: banner }, ascolti: new Map(), raf: new Map(), prossimoRaf: 1, osservati: [], staccati: 0, mutazioni: [], proprieta: {}, tolte: [] };
  const win = {
    innerHeight: alto,
    addEventListener: (t, f) => stato.ascolti.set(t, f),
    removeEventListener: (t, f) => { if (stato.ascolti.get(t) === f) stato.ascolti.delete(t); },
    requestAnimationFrame: (f) => { const n = stato.prossimoRaf++; stato.raf.set(n, f); return n; },
    cancelAnimationFrame: (n) => stato.raf.delete(n),
  };
  if (osservatori) {
    win.ResizeObserver = class { constructor(f) { this.f = f; stato.resize = this; } observe(x) { stato.osservati.push(x); } unobserve(x) { stato.osservati = stato.osservati.filter((y) => y !== x); } disconnect() { stato.staccati++; stato.osservati = []; } };
    win.MutationObserver = class { constructor(f) { this.f = f; stato.mutazioni.push(this); } observe(x, o) { this.opzioni = o; this.radice = x; } disconnect() { this.staccato = true; } };
  }
  const bannerEl = { getBoundingClientRect: () => stato.banner.rect };
  const radiceEl = { style: { setProperty: (n, v) => { stato.proprieta[n] = v; }, removeProperty: (n) => { delete stato.proprieta[n]; stato.tolte.push(n); } } };
  const doc = {
    body: { nome: "body" }, documentElement: { nome: "html" },
    querySelectorAll: (s) => (s === "[data-barra-nascondi]" ? stato.blocchi : []),
    querySelector: (s) => (s === "[data-shop-v1]" ? (radice ? radiceEl : null) : s === "[data-banner-cookie]" ? (stato.banner ? bannerEl : null) : null),
  };
  /** Fa scorrere un fotogramma: esegue (una volta) ciò che era in attesa. */
  const fotogramma = () => { const l = [...stato.raf.values()]; stato.raf.clear(); l.forEach((f) => f()); };
  return { win, doc, stato, fotogramma };
}

/** `rendiComponente` non definisce `import.meta.env` (serve al vero `FotoShop`, già provato da `foto-shop.mjs`): qui un finto con lo stesso contratto (classi del riquadro, alt, uso). */
const FOTO_FINTA = { "@/components/shop/FotoShop": `import React from "react"; export const FotoShop = ({ foto, alt, uso, className, trattamento }) => foto ? React.createElement("span", { className, "data-uso": uso, "data-trattamento": trattamento }, React.createElement("img", { src: foto.w480, alt, width: 96, height: 96 })) : null;` };
const SENZA_TAG = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const FOTO = { w480: "https://m.prova.test/p-480.jpg", w960: "https://m.prova.test/p-960.jpg", w1600: "https://m.prova.test/p-1600.jpg" };
const EURO = (cent) => `${(cent / 100).toFixed(2).replace(".", ",")} €`;

export async function prove(mod, { c, gruppo, radice }) {
  gruppo("VETRINA V1 · T84a · BARRE FISSE (23/11/2026)");
  const B = await carica(radice);
  const S = (await carica(radice, "src/landing/testi-shop.ts")).TESTI_SHOP;
  const CARR = mod["shop/cms/vetrina-carrello"];
  const BAR = mod["shop/cms/vetrina-barre"];
  c("le esportazioni ci sono: BarraAcquisto, BarraCarrello, useAltezzaBanner e la parte pura", [true, true, true, true, true, true, true], [
    typeof B.BarraAcquisto === "function", typeof B.BarraCarrello === "function", typeof B.useAltezzaBanner === "function",
    typeof B.bloccoCopre === "function", typeof B.altezzaBanner === "function", typeof B.collegaBlocchi === "function", typeof B.collegaAltezzaBanner === "function",
  ]);

  // ── la logica di nascondimento (pura) ──
  const V = (top, bottom, extra = {}) => ({ tipo: "vista", top, bottom, width: 100, height: bottom - top, ...extra });
  const copre = (bl, alto = 800) => B.bloccoCopre(bl, alto);
  c("nessun blocco → la barra non è coperta (può comparire)", false, copre([]));
  c("blocco «vista» a metà schermo → la barra si nasconde", true, copre([V(200, 500)]));
  c("blocco «vista» uscito dall'alto (bordo basso a 0 o sopra) → la barra compare", [false, false], [copre([V(-300, 0)]), copre([V(-300, -10)])]);
  c("blocco «vista» che mostra anche 1 px dall'alto → la barra resta nascosta", true, copre([V(-300, 1)]));
  c("blocco «vista» ancora sotto lo schermo (bordo alto = altezza o oltre) → la barra compare", [false, false], [copre([V(800, 1000)]), copre([V(900, 1100)])]);
  c("blocco «vista» che entra dal basso di 1 px → la barra si nasconde", true, copre([V(799, 1000)]));
  c("blocco più alto dello schermo che lo attraversa → nascosta", true, copre([V(-500, 1500)]));
  c("altezza UTILE (sopra il banner): un blocco tutto dietro il banner conta come uscito → la barra compare (V1-H5)", [false, true, true], [
    copre([V(550, 850)], 844 - 300), copre([V(400, 700)], 844 - 300), copre([V(543, 850)], 844 - 300),
  ]);
  c("altezza UTILE: senza banner lo stesso blocco (550-850 su 844) è a schermo → nascosta", true, copre([V(550, 850)], 844));
  c("un blocco marcato «fondo» (la scheda di oggi) non conta per queste barre", false, copre([{ tipo: "fondo", top: 300, bottom: 700, width: 100, height: 400 }]));
  c("un blocco senza dimensioni (display:none) non conta", [false, false], [copre([V(200, 500, { width: 0, height: 0 })]), copre([V(700, 900, { width: 0, height: 0 })])]);
  c("un valore sconosciuto dell'attributo non nasconde niente", false, copre([{ tipo: "altro", top: 100, bottom: 400, width: 100, height: 300 }, { tipo: undefined, top: 100, bottom: 400, width: 100, height: 300 }]));
  c("basta UN blocco a schermo tra molti", true, copre([V(-900, -500), V(1200, 1500), V(300, 400)]));
  c("la funzione non cambia l'elenco ricevuto", true, (() => { const bl = [V(200, 500)]; const copia = JSON.stringify(bl); copre(bl); return JSON.stringify(bl) === copia; })());

  // ── E18 T5 · «vista» (carrello) resta IDENTICO a oggi; «dentro» (scheda) segue il bottone ──
  // La funzione di oggi, scritta dal codice di partenza (cce790de): il ramo «vista» deve darle sempre la stessa risposta, qualunque sia il margine alto.
  const OGGI = (bl, alto) => bl.some((b) => !(b.width === 0 && b.height === 0) && b.tipo === "vista" && b.bottom > 0 && b.top < alto);
  const D = (top, bottom, extra = {}) => ({ tipo: "dentro", top, bottom, width: 100, height: bottom - top, ...extra });
  {
    // tabella fissa delle uscite di «vista» (stessi input, stessi esiti prima e dopo), con il margine non detto, 0 e 56
    const TABELLA = [
      [[], 800, false], [[V(200, 500)], 800, true], [[V(-300, 0)], 800, false], [[V(-300, 1)], 800, true], [[V(800, 1000)], 800, false], [[V(799, 1000)], 800, true],
      [[V(-500, 1500)], 800, true], [[V(550, 850)], 544, false], [[V(400, 700)], 544, true], [[V(543, 850)], 544, true],
      [[V(30, 90)], 800, true], [[V(-20, 40)], 800, true], [[V(700, 790)], 688, false], [[V(600, 700)], 688, true],
      [[V(200, 500, { width: 0, height: 0 })], 800, false], [[V(200, 500, { width: 0 })], 800, true],
      [[{ tipo: "fondo", top: 300, bottom: 700, width: 100, height: 400 }], 800, false], [[{ tipo: undefined, top: 300, bottom: 700, width: 100, height: 400 }], 800, false],
      [[V(-900, -500), V(1200, 1500), V(300, 400)], 800, true], [[V(-900, -500), V(1200, 1500)], 800, false],
    ];
    c("«vista»: la tabella delle uscite di oggi non cambia, senza margine alto", TABELLA.map((r) => r[2]), TABELLA.map(([bl, alto]) => B.bloccoCopre(bl, alto)));
    c("«vista»: …né con il margine alto a 0 detto per esteso, né con 56 (il margine non la riguarda)", [TABELLA.map((r) => r[2]), TABELLA.map((r) => r[2])], [TABELLA.map(([bl, alto]) => B.bloccoCopre(bl, alto, 0)), TABELLA.map(([bl, alto]) => B.bloccoCopre(bl, alto, 56))]);
    // e su una griglia fitta di blocchi, di altezze dello schermo e di margini: stessa risposta della funzione di oggi, riga per riga
    const diversi = [];
    for (const top of [-600, -100, -1, 0, 1, 40, 55, 56, 57, 300, 543, 544, 687, 688, 689, 799, 800, 900])
      for (const lungo of [0, 1, 30, 48, 56, 300, 1000])
        for (const alto of [0, 300, 544, 688, 800, 844])
          for (const margine of [undefined, 0, 56, 1000]) {
            const bl = [V(top, top + lungo)];
            if (B.bloccoCopre(bl, alto, margine) !== OGGI(bl, alto)) diversi.push([top, lungo, alto, margine]);
          }
    c("«vista»: su una griglia di 3000+ casi (posizione, altezza del blocco, altezza utile, margine) ogni esito = quello di oggi", [], diversi);
  }
  c("ATTRIBUTO_BOTTONE è quello di T1 (`data-barra-nascondi=\"dentro\"`), importato, non riscritto", [{ "data-barra-nascondi": "dentro" }, true, false], [(await carica(radice, "src/components/shop/guscio/attributo-barra.ts")).ATTRIBUTO_BOTTONE, /import\s*\{[^}]*ATTRIBUTO_BOTTONE[^}]*\}\s*from\s*"@\/components\/shop\/guscio\/attributo-barra"/.test(readFileSync(join(radice, FILE), "utf8")), /["']dentro["']/.test(readFileSync(join(radice, FILE), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1"))]);
  {
    // «dentro» = il bottone INTERAMENTE nell'area utile (schermo meno banner, e meno l'intestazione `margineAlto`): solo allora la barra si nasconde
    const dentro = (bl, alto = 844, m = 56) => B.bloccoCopre(bl, alto, m);
    c("«dentro»: bottone interamente nell'area utile → la barra si nasconde", true, dentro([D(400, 456)]));
    c("«dentro»: bottone tagliato in alto dall'intestazione (top 40 con margine 56) → la barra c'è", [false, false], [dentro([D(40, 96)]), dentro([D(-20, 36)])]);
    c("«dentro»: bottone che tocca l'intestazione (top = 56) è dentro; 1 px sotto l'intestazione dice «tagliato»", [true, false], [dentro([D(56, 112)]), dentro([D(55, 111)])]);
    c("«dentro»: bottone tagliato in basso dal bordo dello schermo → la barra c'è", [false, false], [dentro([D(800, 856)]), dentro([D(789, 845)])]);
    c("«dentro»: bottone che arriva fino al bordo dell'area utile (bottom = altezza) è dentro; 1 px oltre no", [true, false], [dentro([D(788, 844)]), dentro([D(789, 845)])]);
    c("«dentro»: con il banner l'area utile è più bassa: bottone 635-690 senza banner dentro, con banner da 156 (utile 688) tagliato → la barra c'è", [true, false], [dentro([D(635, 690)], 844), dentro([D(635, 690)], 844 - 156)]);
    c("«dentro»: con il banner, bottone tutto dietro di lui → la barra c'è (era «nessuna barra» solo con il blocco intero)", false, dentro([D(700, 756)], 844 - 156));
    c("«dentro»: a metà (una parte a schermo) NON basta, a differenza di «vista»: stessa posizione, due risposte", [false, true], [dentro([D(40, 96)]), copre([V(40, 96)])]);
    c("«dentro»: bottone senza dimensioni (display:none) non conta → la barra c'è", false, dentro([D(400, 456, { width: 0, height: 0 })]));
    c("«dentro»: senza margine alto detto vale 0 (la funzione non lo inventa)", [true, false], [B.bloccoCopre([D(10, 66)], 844), B.bloccoCopre([D(10, 66)], 844, 56)]);
    c("misto: un blocco «vista» a schermo nasconde anche se il «dentro» è tagliato (due regole indipendenti, basta una)", [true, false], [dentro([D(40, 96), V(300, 400)]), dentro([D(40, 96), V(-300, -10)])]);
    c("«dentro» e un valore sconosciuto: il sconosciuto è ignorato", false, dentro([{ tipo: "boh", top: 400, bottom: 456, width: 100, height: 56 }, D(40, 96)]));
  }

  // ── l'altezza del banner ──
  const R = (top, height = 100) => ({ top, height, bottom: top + height, width: 390 });
  c("altezzaBanner: nessun banner → 0", [0, 0], [B.altezzaBanner(null, 800), B.altezzaBanner(undefined, 800)]);
  c("altezzaBanner: la parte dello schermo che il banner occupa dal basso (telefono: altezza; scheda ≥ 640: altezza + distanza dal fondo)", [200, 216], [B.altezzaBanner(R(600, 200), 800), B.altezzaBanner(R(584, 200), 800)]);
  c("altezzaBanner: arrotonda, mai negativa, mai oltre lo schermo; banner senza altezza = 0", [201, 0, 800, 0], [B.altezzaBanner(R(598.6, 200), 800), B.altezzaBanner(R(900, 50), 800), B.altezzaBanner(R(-40, 900), 800), B.altezzaBanner(R(600, 0), 800)]);
  c("altezzaBanner: valori non numerici → 0", [0, 0], [B.altezzaBanner({ top: NaN, height: 100 }, 800), B.altezzaBanner(R(600, 200), NaN)]);

  // ── il collegamento ai blocchi (documento finto) ──
  {
    const letture = [];
    const a = ambiente({ blocchi: [{ tipo: "vista", top: 200, bottom: 500 }] });
    const scollega = B.collegaBlocchi(a.win, a.doc, (x) => letture.push(x));
    c("collegaBlocchi: subito una lettura (prima del disegno), blocco a schermo → coperta", [true], letture.slice());
    a.stato.blocchi.length = 0;
    c("collegaBlocchi: ascolta scroll e resize, osserva il corpo della pagina", [true, true, ["body"]], [a.stato.ascolti.has("scroll"), a.stato.ascolti.has("resize"), a.stato.osservati.map((x) => x.nome)]);
    a.stato.ascolti.get("scroll")(); a.stato.ascolti.get("scroll")(); a.stato.ascolti.get("resize")();
    c("collegaBlocchi: più eventi di fila = un solo ricalcolo al fotogramma (non uno per evento)", [1, 1], [a.stato.raf.size, letture.length]);
    a.fotogramma();
    c("collegaBlocchi: al fotogramma rilegge le posizioni (il blocco non c'è più → non coperta)", [true, false], letture);
    a.stato.resize.f(); // la pagina cambia altezza (contenuti che arrivano dopo)
    c("collegaBlocchi: anche il cambio di altezza della pagina pianifica un ricalcolo", 1, a.stato.raf.size);
    scollega();
    c("collegaBlocchi: scollegando toglie gli ascolti, stacca i due osservatori (pagina e banner) e annulla il fotogramma in attesa", [false, false, 2, 0], [a.stato.ascolti.has("scroll"), a.stato.ascolti.has("resize"), a.stato.staccati, a.stato.raf.size]);
  }
  {
    const letture = [];
    const a = ambiente({ blocchi: [{ tipo: "vista", top: -200, bottom: -10 }], osservatori: false });
    const scollega = B.collegaBlocchi(a.win, a.doc, (x) => letture.push(x));
    c("collegaBlocchi senza ResizeObserver (browser vecchio): non lancia, funziona con scroll e resize", [[false], true], [letture, a.stato.ascolti.has("scroll")]);
    scollega();
  }
  // ── con il banner aperto l'altezza utile è quella sopra il banner (V1-H5) ──
  {
    const letture = [];
    const a = ambiente({ alto: 844, banner: R(544, 300), blocchi: [{ tipo: "vista", top: 550, bottom: 850 }] });
    B.collegaBlocchi(a.win, a.doc, (x) => letture.push(x));
    c("banner da 300 px a 390×844, blocco a 550-850 (tutto dietro il banner): la barra COMPARE", [false], letture.slice());
    a.stato.blocchi[0] = { dataset: { barraNascondi: "vista" }, getBoundingClientRect: () => ({ top: 400, bottom: 700, width: 100, height: 300 }) };
    a.stato.ascolti.get("scroll")(); a.fotogramma();
    c("blocco sopra il banner (400-700): la barra si nasconde", [false, true], letture);
  }
  {
    const letture = [];
    const a = ambiente({ alto: 844, blocchi: [{ tipo: "vista", top: 550, bottom: 850 }] });
    B.collegaBlocchi(a.win, a.doc, (x) => letture.push(x));
    a.stato.banner = { rect: R(544, 300) }; // il banner arriva dopo il primo controllo
    a.stato.mutazioni[0].f(); a.fotogramma();
    c("il banner arriva dopo: si rilegge e la barra compare", [true, false], letture);
    a.stato.banner.rect = R(744, 100); // preferenze chiuse: il banner si abbassa, il blocco torna sopra di lui
    a.stato.resize.f(); a.fotogramma();
    c("il banner cambia altezza: si rilegge", [true, false, true], letture);
    a.stato.banner = null; a.stato.mutazioni[0].f(); a.fotogramma();
    c("il banner se ne va: il blocco è di nuovo a schermo (nascosta, come senza banner)", [true, false, true, true], letture);
  }

  // ── il collegamento passa il margine alto (scheda: 56) ai «dentro»; senza, vale 0 e nulla cambia ──
  {
    const letture = [];
    const a = ambiente({ alto: 844, blocchi: [{ tipo: "dentro", top: 40, bottom: 96 }] });
    B.collegaBlocchi(a.win, a.doc, (x) => letture.push(x), 56);
    const b = ambiente({ alto: 844, blocchi: [{ tipo: "dentro", top: 40, bottom: 96 }] });
    const senza = [];
    B.collegaBlocchi(b.win, b.doc, (x) => senza.push(x));
    c("collegaBlocchi: bottone «dentro» a 40-96: con margine 56 è tagliato dall'intestazione (la barra c'è); senza margine è dentro (nascosta)", [[false], [true]], [letture, senza]);
  }

  // ── il collegamento al banner (documento finto) ──
  {
    const a = ambiente({ banner: R(600, 200) });
    const scollega = B.collegaAltezzaBanner(a.win, a.doc);
    c("useAltezzaBanner: scrive --banner-h su [data-shop-v1] subito", { "--banner-h": "200px" }, a.stato.proprieta);
    c("useAltezzaBanner: osserva il banner e la pagina (arriva e sparisce), con l'attributo di T84b1", [[a.doc.querySelector("[data-banner-cookie]")], true, ["data-banner-cookie", "data-shop-v1"]], [
      a.stato.osservati, a.stato.mutazioni.length === 1 && a.stato.mutazioni[0].opzioni.childList === true && a.stato.mutazioni[0].opzioni.subtree === true, [...(a.stato.mutazioni[0].opzioni.attributeFilter ?? [])].sort(),
    ]);
    a.stato.banner.rect = R(500, 300); // si aprono le preferenze: il banner è più alto
    a.stato.resize.f(); a.fotogramma();
    c("useAltezzaBanner: se il banner cambia altezza, il valore segue", "300px", a.stato.proprieta["--banner-h"]);
    a.stato.banner = null; // scelta fatta: il banner sparisce
    a.stato.mutazioni[0].f(); a.fotogramma();
    c("useAltezzaBanner: banner sparito → 0px (la barra torna in fondo)", "0px", a.stato.proprieta["--banner-h"]);
    a.stato.banner = { rect: R(560, 240) }; // «Preferenze cookie» nel piè di pagina lo riapre
    a.stato.mutazioni[0].f(); a.fotogramma();
    c("useAltezzaBanner: banner riaperto → di nuovo la sua altezza", "240px", a.stato.proprieta["--banner-h"]);
    a.stato.ascolti.get("resize")(); a.fotogramma();
    scollega();
    c("useAltezzaBanner: scollegando toglie --banner-h, stacca gli osservatori, toglie gli ascolti", [["--banner-h"], {}, true, false, false], [a.stato.tolte, a.stato.proprieta, a.stato.mutazioni[0].staccato === true, a.stato.ascolti.has("resize"), a.stato.raf.size > 0]);
  }
  {
    const a = ambiente({ banner: R(600, 200) });
    const scollega = B.collegaAltezzaBanner(a.win, a.doc);
    const vero = a.doc.querySelector;
    a.doc.querySelector = (q) => (q === "[data-shop-v1]" ? null : vero(q)); // GuscioShop ha già tolto l'attributo
    scollega();
    c("useAltezzaBanner: toglie --banner-h dall'elemento su cui ha scritto, anche se l'attributo è sparito prima", [["--banner-h"], {}], [a.stato.tolte, a.stato.proprieta]);
  }
  {
    const a = ambiente({ radice: false, banner: R(600, 200) });
    let lancia = "no";
    try { B.collegaAltezzaBanner(a.win, a.doc)(); } catch (e) { lancia = e.message; }
    c("useAltezzaBanner: senza l'elemento [data-shop-v1] (pagina di oggi) non scrive e non lancia", ["no", {}], [lancia, a.stato.proprieta]);
    const b = ambiente({ osservatori: false });
    c("useAltezzaBanner: senza osservatori (browser vecchio) non lancia", "ok", (() => { try { B.collegaAltezzaBanner(b.win, b.doc)(); return "ok"; } catch (e) { return e.message; } })());
  }

  // ── --barra-h: il fuoco non finisce sotto la barra ──
  {
    const a = ambiente({});
    const barraEl = { offsetHeight: 72 };
    const scollega = B.collegaBarraH(a.win, a.doc, barraEl);
    c("--barra-h: l'altezza vera della barra + il banner che le sta sotto (calcolato dal browser)", { "--barra-h": "calc(var(--banner-h, 0px) + 72px)" }, a.stato.proprieta);
    barraEl.offsetHeight = 106; a.stato.resize.f();
    c("--barra-h: segue la barra se cambia altezza (zona dei gesti)", "calc(var(--banner-h, 0px) + 106px)", a.stato.proprieta["--barra-h"]);
    barraEl.offsetHeight = 0; a.stato.resize.f();
    c("--barra-h: barra non disegnata (sopra i 1024 px, display:none) → niente spazio per il fuoco", {}, a.stato.proprieta);
    barraEl.offsetHeight = 72; a.stato.resize.f(); scollega();
    c("--barra-h: scollegando lo toglie e stacca l'osservatore", [{}, 1], [a.stato.proprieta, a.stato.staccati]);
    const b = ambiente({ osservatori: false });
    c("--barra-h senza ResizeObserver: scrive una volta e non lancia", { "--barra-h": "calc(var(--banner-h, 0px) + 72px)" }, (() => { B.collegaBarraH(b.win, b.doc, { offsetHeight: 72 }); return b.stato.proprieta; })());
  }
  c("ATTRIBUTO_BLOCCO è `data-barra-nascondi=\"vista\"` (il valore che le barre leggono)", { "data-barra-nascondi": "vista" }, B.ATTRIBUTO_BLOCCO);
  c("misuraBlocchi legge attributo e misure dal documento", [{ tipo: "vista", top: 10, bottom: 50, width: 100, height: 40 }], (() => {
    const a = ambiente({ blocchi: [{ tipo: "vista", top: 10, bottom: 50, height: 40 }] });
    return B.misuraBlocchi(a.doc);
  })());

  // ── il disegno: barra d'acquisto ──
  const FIGLIO = "<span>figlio</span>";
  const acq = async (props = {}, stato = {}) => (await rendiComponente(radice, FILE, "BarraAcquisto", { nome: "Patch Prova Alfa", prezzo: { tipo: "cifra", cent: 28900 }, formatta: EURO, foto: FOTO, esaurito: false, onAggiungi: () => {}, ...props }, { finti: FOTO_FINTA, ...stato }));
  const { html: h, pagina: p } = await acq();
  const classe = (html, marca) => (html.match(new RegExp(`<div[^>]*${marca}[^>]*>`)) ?? [""])[0];
  const barra = classe(h, "data-barra-fissa");
  const spazio = classe(h, "data-barra-spazio");
  c("barra d'acquisto: è una regione con nome accessibile (il bottone), marcata come barra d'acquisto", [true, true], [/role="region"/.test(barra) && barra.includes(`aria-label="${S.scheda.aggiungi}"`), /data-barra-fissa="acquisto"/.test(barra)]);
  c("barra d'acquisto: parte NASCOSTA (prima del primo controllo) = inert, invisibile, spostata fuori, segnata", [true, true, true], [/\sinert(=""|\s|>)/.test(barra), /\binvisible\b/.test(barra) && /translate-y-full/.test(barra), /data-nascosta/.test(barra)]);
  c("barra d'acquisto: BIANCA, bordo alto ink/10, ombra galleggiante, sotto il banner (z-40, il banner è z-50)", [true, true, true, true], [/\bbg-white\b/.test(barra), /\bborder-t\b/.test(barra) && /border-ink\/10/.test(barra), /shadow-galleggiante/.test(barra), /\bz-40\b/.test(barra)]);
  c("barra d'acquisto: SOLO sotto i 1024 px (lg:hidden) e sopra il banner con --banner-h", [true, true], [/\blg:hidden\b/.test(barra), /bottom-\[var\(--banner-h,0px\)\]/.test(barra)]);
  c("barra d'acquisto: nessun blu della consulenza, nessun rosso, nessuno sfondo scuro sulla barra", [false, false, false, false], [/brand/.test(barra), /FF3B3B|destructive|bg-red/i.test(h), /#081634/.test(h), /bg-\[#0A1430\]/.test(barra)]);
  c("lo spazio riservato in fondo alla pagina: 72 px + zona dei gesti (la stessa di `spazioRiservato`), solo sotto 1024 px, nascosto ai lettori di schermo", [true, true, true], [
    spazio.includes(`height:${BAR.spazioRiservato("acquisto")}`) && BAR.spazioRiservato("acquisto").includes("72px"), /\blg:hidden\b/.test(spazio), /aria-hidden="true"/.test(spazio),
  ]);
  c("barra d'acquisto: lo spazio sta PRIMA della barra (resta nel flusso, sotto non c'è altro)", true, h.indexOf("data-barra-spazio") < h.indexOf("data-barra-fissa"));
  c("barra d'acquisto: altezza 72 (71 + 1 px di bordo, come lo spazio riservato) e area dei gesti (padding che si toglie se sotto c'è il banner)", [true, true], [h.includes("h-[71px]"), /padding-bottom:max\(0px, ?calc\(env\(safe-area-inset-bottom, ?0px\) ?- ?var\(--banner-h, ?0px\)\)\)/.test(barra)]);
  const testoBarra = SENZA_TAG(h.replace(/aria-label="[^"]*"/g, ""));
  c("barra d'acquisto: il testo visibile è solo nome, prezzo e il bottone (testo da testi-shop.ts)", `Patch Prova Alfa 289,00 € ${S.scheda.aggiungi}`, testoBarra);
  c("barra d'acquisto: il bottone è pieno «notte» 48 px, e di tipo button", [true, true, true], [/<button[^>]*type="button"/.test(h), /bg-\[#0A1430\]/.test(h) && /hover:bg-\[#1B2A4E\]/.test(h) && /text-white/.test(h), /\bh-12\b/.test(h)]);
  c("barra d'acquisto: anello di fuoco di T74 (azzurro, perché la barra è chiara)", true, /shop-anello(\s|")/.test(h));
  c("barra d'acquisto: il nome si taglia a una riga", true, /<p[^>]*\btruncate\b[^>]*>Patch Prova Alfa/.test(h));
  c("barra d'acquisto: la miniatura è l'uso `miniaturaBarra` (48, palco 4 %), foto isolata sulla tinta come la galleria", [true, true], [/data-uso="miniaturaBarra"/.test(h), /data-trattamento="isolata"/.test(h)]);
  c("barra d'acquisto: nome 14/20 e prezzo 16/22 peso 600, i numeri in colonna", [true, true], [/<p[^>]*\btext-sm\b[^>]*\bleading-5\b[^>]*>Patch Prova Alfa/.test(h) || /<p[^>]*\bleading-5\b[^>]*\btext-sm\b[^>]*>Patch Prova Alfa/.test(h), /<p[^>]*\btext-base\b[^>]*\bleading-\[22px\][^>]*\bfont-semibold\b[^>]*\btabular-nums\b|<p[^>]*(?=[^>]*\btext-base\b)(?=[^>]*\bleading-\[22px\])(?=[^>]*\bfont-semibold\b)(?=[^>]*\btabular-nums\b)[^>]*>289,00/.test(h)]);
  c("barra d'acquisto: miniatura 48 px, decorativa (alt vuoto, il nome è accanto), nascosta sotto 360 px", [true, true, true], [/<img[^>]*alt=""/.test(h), /\bh-12\b[^"]*\bw-12\b|\bw-12\b[^"]*\bh-12\b/.test(h), /max-\[359\.98px\]:hidden/.test(h)]);
  c("barra d'acquisto: «Aggiungi» chiama quello che dà il genitore (lo stesso gesto del bottone nel blocco)", 1, await (async () => {
    let n = 0;
    const { pagina } = await acq({ onAggiungi: () => { n++; } });
    gestore(pagina, "button", S.scheda.aggiungi)();
    return n;
  })());
  // prezzi: solo da PrezzoVista
  const testoPrezzo = async (prezzo) => SENZA_TAG((await acq({ prezzo })).html.replace(/aria-label="[^"]*"/g, "")).replace("Patch Prova Alfa ", "").replace(` ${S.scheda.aggiungi}`, "");
  c("prezzo: cifra solo se è `cifra`; in controllo «…»; non verificabile «—» (mai la cifra ricordata dal browser)", ["289,00 €", "…", "—"], [await testoPrezzo({ tipo: "cifra", cent: 28900 }), await testoPrezzo({ tipo: "attesa" }), await testoPrezzo({ tipo: "assente" })]);
  c("prezzo: stessa funzione del carrello (`testoPrezzo` di vetrina-carrello)", true, ["cifra", "attesa", "assente"].every((t) => CARR.testoPrezzo({ tipo: t, cent: 100 }, EURO) === { cifra: "1,00 €", attesa: "…", assente: "—" }[t]));
  // stati del bottone
  const esa = (await acq({ esaurito: true })).html;
  c("esaurito: il bottone è disabilitato e dice «Esaurito» (bordo e testo attenuati, mai grigio pieno)", [true, true, true], [/<button[^>]*\sdisabled(=""|\s|>)/.test(esa), SENZA_TAG(esa).endsWith(S.scheda.esaurito), /disabled:border-ink\/30/.test(esa) && /disabled:text-ink-muted/.test(esa)]);
  c("esaurito: la parola è quella della scheda in testi-shop.ts", true, SENZA_TAG(esa).includes(S.scheda.esaurito));
  // E18 T5 · «Aggiunto»: dopo l'aggiunta la barra ENTRA SEMPRE e prende il passo «Vai al carrello» (pieno, un collegamento), niente più «Aggiunto» con la spunta
  const agg = (await acq({ aggiunto: true })).html;
  const barraAgg = classe(agg, "data-barra-fissa");
  c("dopo l'aggiunta: il bottone è «Vai al carrello» (testi-shop.ts), un collegamento al carrello, pieno notte 48 px", [true, true, true, false], [
    SENZA_TAG(agg).endsWith(S.scheda.vaiAlCarrello), /<a[^>]*href="\/shop\/carrello"/.test(agg), /<a[^>]*bg-\[#0A1430\]/.test(agg) && /<a[^>]*\bh-12\b/.test(agg), /<button/.test(agg),
  ]);
  c("dopo l'aggiunta: la barra è visibile (entra sempre, anche se il bottone in pagina è ancora a schermo), non inert, non nascosta", [false, false, true, false], [/\sinert/.test(barraAgg), /data-nascosta/.test(barraAgg), /translate-y-0/.test(barraAgg), /\binvisible\b/.test(barraAgg)]);
  c("dopo l'aggiunta: un solo pieno (un solo bottone/collegamento notte) e niente «Aggiungi al carrello» né «Aggiunto» nella barra", [1, false, false], [(agg.match(/bg-\[#0A1430\]/g) ?? []).length, SENZA_TAG(agg).includes(S.scheda.aggiungi), SENZA_TAG(agg).includes(S.scheda.aggiunto)]);
  c("dopo l'aggiunta il prezzo e il nome restano, e il collegamento ha l'anello di fuoco", [true, true], [SENZA_TAG(agg).includes("Patch Prova Alfa 289,00 €"), /<a[^>]*shop-anello/.test(agg)]);
  c("esaurito vince sull'aggiunta (mai «Vai al carrello» su un esaurito)", [true, false], [/<button[^>]*\sdisabled/.test((await acq({ esaurito: true, aggiunto: true })).html), (await acq({ esaurito: true, aggiunto: true })).html.includes(S.scheda.vaiAlCarrello)]);
  // E18 T5 · anteprima: la barra c'è, SPENTA (aria-disabled, nessun gestore), il titolare giudica anche lei (C-19, N-3)
  {
    let n = 0;
    const { html: sp, pagina: pSp } = await acq({ spenta: true, onAggiungi: () => { n++; } });
    const bott = (sp.match(/<button[^>]*>/) ?? [""])[0];
    c("barra spenta (anteprima): «Aggiungi al carrello» con aria-disabled=\"true\", senza `disabled` (si legge e si raggiunge col fuoco), di tipo button", [true, false, true, true], [/aria-disabled="true"/.test(bott), /\sdisabled(=""|\s|>)/.test(bott), /type="button"/.test(bott), SENZA_TAG(sp).endsWith(S.scheda.aggiungi)]);
    const gest = (() => { try { return gestore(pSp, "button", S.scheda.aggiungi); } catch { return undefined; } })();
    c("barra spenta: nessun gestore di clic, il tocco non chiama niente (nessun AddToCart possibile)", [undefined, 0], [gest, n]);
    c("barra spenta: spenta anche a vedersi (bordo e testo attenuati, fondo bianco, nemmeno al passaggio del puntatore)", [true, true, true], [/aria-disabled:border-ink\/30/.test(bott), /aria-disabled:bg-white/.test(bott) && /aria-disabled:text-ink-muted/.test(bott), /aria-disabled:hover:bg-white/.test(bott)]);
    c("barra spenta: non è il bottone «dopo l'aggiunta»: con `spenta` e `aggiunto` insieme resta spenta (nessun «Vai al carrello»)", [false, true], [(await acq({ spenta: true, aggiunto: true })).html.includes(S.scheda.vaiAlCarrello), /aria-disabled="true"/.test((await acq({ spenta: true, aggiunto: true })).html)]);
    c("barra attiva (non spenta): nessun aria-disabled=\"true\"", false, /aria-disabled="true"/.test(h));
  }
  c("senza `aggiunto` e senza `esaurito` il bottone dice «Aggiungi al carrello» ed è attivo", [true, false], [SENZA_TAG(h).endsWith(S.scheda.aggiungi), /<button[^>]*\sdisabled(=""|\s|>)/.test(h)]);
  const senzaFoto = (await acq({ foto: null })).html;
  c("senza foto: nessuna miniatura e nessun riquadro vuoto", [false, `Patch Prova Alfa 289,00 € ${S.scheda.aggiungi}`], [/<img|<span[^>]*aspect-ratio/.test(senzaFoto), SENZA_TAG(senzaFoto.replace(/aria-label="[^"]*"/g, ""))]);
  {
    const strano = (await acq({ nome: `<b>x</b> & "y"` })).html;
    c("nome con `<b>` e virgolette: nessun tag `<b>` nel disegno, il testo è scritto con le sue entità", [false, true], [/<b>/.test(strano), strano.includes("&lt;b&gt;x&lt;/b&gt; &amp; &quot;y&quot;")]);
  }

  // ── il contenitore, nei due stati ──
  const cont = async (visibile) => (await rendiComponente(radice, FILE, "ContenitoreBarra", { visibile, etichetta: "Prova", children: FIGLIO }, {})).html;
  const aperta = await cont(true), chiusa = await cont(false);
  const contAperto = classe(aperta, "data-barra-fissa"), contChiuso = classe(chiusa, "data-barra-fissa");
  c("contenitore: VISIBILE = niente inert, niente data-nascosta, al suo posto (translate-y-0)", [false, false, true, false], [/\sinert/.test(contAperto), /data-nascosta/.test(contAperto), /translate-y-0/.test(contAperto), /\binvisible\b/.test(contAperto)]);
  c("contenitore: NASCOSTO = inert + invisibile + spostato + segnato (mai raggiungibile con Tab)", [true, true, true, false], [/\sinert/.test(contChiuso), /\binvisible\b/.test(contChiuso), /data-nascosta/.test(contChiuso), /translate-y-0/.test(contChiuso)]);
  c("contenitore: lo spazio riservato c'è in entrambi i casi (la pagina non salta quando la barra compare)", [true, true], [aperta.includes("data-barra-spazio"), chiusa.includes("data-barra-spazio")]);
  c("contenitore: la transizione anima la proprietà `translate` (Tailwind 4 compila `translate-y-full` così, non come `transform`) e la visibilità", [true, false], [/transition-\[translate,visibility\]/.test(contAperto), /transition-\[transform/.test(contAperto)]);
  c("contenitore: movimento ridotto → nessuna transizione", true, /motion-reduce:transition-none/.test(contAperto));

  // ── il disegno: barra del carrello ──
  const car = async (props = {}) => (await rendiComponente(radice, FILE, "BarraCarrello", { righe: 2, totale: { tipo: "cifra", cent: 31300 }, formatta: EURO, ...props }, {})).html;
  const hc = await car();
  const barraC = classe(hc, "data-barra-fissa");
  c("barra del carrello: «Totale», la cifra e «Vai alla cassa» (testi da testi-shop.ts)", `${S.carrello.totale} 313,00 € ${S.carrello.vaiAllaCassa}`, SENZA_TAG(hc.replace(/aria-label="[^"]*"/g, "")));
  c("barra del carrello: [Vai alla cassa] è un collegamento alla cassa di oggi, pieno notte 48 px", [true, true, true], [new RegExp(`<a[^>]*href="${CARR.PERCORSO_CASSA}"`).test(hc), /bg-\[#0A1430\]/.test(hc) && /\bh-12\b/.test(hc), /shop-anello(\s|")/.test(hc)]);
  c("barra del carrello: stessa famiglia della barra d'acquisto (bianca, sotto 1024, sopra il banner, nascosta = inert, spazio riservato)", [true, true, true, true, true, true], [
    /\bbg-white\b/.test(barraC), /\blg:hidden\b/.test(barraC), /bottom-\[var\(--banner-h,0px\)\]/.test(barraC), /\sinert/.test(barraC), /data-barra-fissa="acquisto"/.test(barraC), hc.includes("data-barra-spazio"),
  ]);
  c("barra del carrello: nessuna barra di spedizione gratuita, nessun invito alla consulenza, niente blu", [false, false, false], [/gratis|gratuit/i.test(hc), /consulenza/i.test(hc), /brand/.test(hc)]);
  c("carrello vuoto (0 righe, o un numero rovinato): NESSUNA barra e NESSUNO spazio riservato", ["", "", "", ""], [await car({ righe: 0 }), await car({ righe: -1 }), await car({ righe: NaN }), await car({ righe: undefined })]);
  const tot = async (totale) => SENZA_TAG((await car({ totale })).replace(/aria-label="[^"]*"/g, "")).replace(`${S.carrello.totale} `, "").replace(` ${S.carrello.vaiAllaCassa}`, "");
  c("totale: cifra solo da `PrezzoVista` `cifra`; «…» se si sta controllando; «—» se non si sa", ["313,00 €", "…", "—"], [await tot({ tipo: "cifra", cent: 31300 }), await tot({ tipo: "attesa" }), await tot({ tipo: "assente" })]);
  c("la barra del carrello usa `barraCarrello` di T79 (nascosta col bottone del riepilogo = inert)", [true, false], [CARR.barraCarrello({ righe: 2, nascondiConBottone: true }).inert, CARR.barraCarrello({ righe: 2 }).inert]);

  // ── regole sul sorgente ──
  const src = readFileSync(join(radice, FILE), "utf8");
  const codice = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  c("prezzi solo da vetrina-carrello: nessun accesso alla memoria del browser, nessuna riga del carrello, nessun `useCart`", [false, false, false, false], [/localStorage|sessionStorage/.test(codice), /useCart|CartContext/.test(codice), /\.snap\b|prezzoCent/.test(codice), /fetch\(|supabase/i.test(codice)]);
  c("importa `testoPrezzo` e `barraCarrello` da vetrina-carrello e `spazioRiservato` da vetrina-barre", [true, true, true], [/testoPrezzo/.test(codice) && /vetrina-carrello/.test(codice), /barraCarrello/.test(codice), /spazioRiservato/.test(codice) && /vetrina-barre/.test(codice)]);
  c("non importa la barra della consulenza (V1-T8: la monta solo il guscio), né colori del blu o del rosso", [false, false, false], [/BarraConsulenza/.test(codice.replace(/\bBarra(Acquisto|Carrello)\b/g, "")), /brand-scuro|bg-brand|text-brand/.test(codice), /FF3B3B|destructive/i.test(codice)]);
  c("il margine alto della scheda è 56 (intestazione `h-14`), scritto una volta, con il commento che vale solo sotto i 1024 px; la barra lo passa a `collegaBlocchi`", [1, true, true], [(codice.match(/\b56\b/g) ?? []).length, /sotto i 1024/.test(src.slice(src.indexOf("MARGINE_ALTO_SCHEDA") - 700, src.indexOf("MARGINE_ALTO_SCHEDA") + 100)) && /72/.test(src.slice(src.indexOf("MARGINE_ALTO_SCHEDA") - 700, src.indexOf("MARGINE_ALTO_SCHEDA") + 100)), /useBlocchiCoprono\(true, MARGINE_ALTO_SCHEDA\)/.test(codice)]);
  c("la riga è alta 71 (+ 1 px di bordo = 72 del Design) in un punto solo e `--barra-h` esiste (il fuoco non finisce sotto la barra)", [1, true], [(codice.match(/\b71px\b/g) ?? []).length, /--barra-h/.test(codice)]);
}
