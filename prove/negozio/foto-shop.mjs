/** ── VETRINA V1 · T74 · LE FOTO DELLO SHOP E GLI STILI COMUNI ────────────────
 *  `src/shop/cms/vetrina-foto.ts` (srcset, sizes, misure, loading/fetchpriority, alt), `src/components/shop/FotoShop.tsx`
 *  (disegnato davvero con esbuild + react-dom/server) e il blocco di `src/styles.css` sotto `[data-shop-v1]` (D100).
 *  Cosa deve valere (V1-T4, V1-T5, V1-T14 sulle immagini, V1-T11/T12):
 *   · srcset 480/960/1600 dalle misure del CMS, ma mai una misura oltre la prima che copre il DOPPIO del riquadro;
 *   · width/height sempre presenti; solo la foto `prima` è eager + fetchpriority high, le altre lazy + async;
 *   · senza `alt` lancia in sviluppo e in produzione disegna alt=""; senza foto e con `nascondiSeVuoto` non c'è nessun nodo;
 *   · le foto globali (un solo file) hanno le misure di D99; lo sfondo è `brand-velo-10`, mai grigio;
 *   · lo stile sta tutto sotto `[data-shop-v1]` e contiene `prefers-reduced-motion`. Dati inventati, nessuna rete. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const requireQui = createRequire(import.meta.url);

const FOTO = { w480: "https://m.prova.test/a-480.jpg", w960: "https://m.prova.test/a-960.jpg", w1600: "https://m.prova.test/a-1600.jpg" };

/** Disegna `FotoShop` con `props` (esbuild + react-dom/server). `produzione` imposta `import.meta.env.PROD` come farebbe Vite. */
const pacchetti = new Map(); // un solo pacchetto per ambiente (sviluppo/produzione): le prove di E18 disegnano decine di volte
async function disegna(radice, props, { produzione = false } = {}) {
  if (pacchetti.has(produzione)) return pacchetti.get(produzione)(props);
  const esbuild = requireQui("esbuild");
  const dir = mkdtempSync(join(tmpdir(), "prova-foto-"));
  try {
    const entrata = join(dir, "entrata.tsx");
    writeFileSync(
      entrata,
      `import { renderToStaticMarkup } from "react-dom/server";
       import React from "react";
       import { FotoShop } from "@/components/shop/FotoShop";
       export const html = (p) => renderToStaticMarkup(React.createElement(FotoShop, p));`,
    );
    const r = await esbuild.build({
      entryPoints: [entrata], bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic",
      alias: { "@": join(radice, "src") }, absWorkingDir: radice, nodePaths: [join(radice, "node_modules")], logLevel: "silent",
      define: { "import.meta.env.PROD": String(produzione), "import.meta.env.DEV": String(!produzione) },
    });
    const file = join(dir, "foto.cjs");
    writeFileSync(file, r.outputFiles[0].text);
    const { html } = requireQui(file);
    pacchetti.set(produzione, html);
    return html(props);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
/** Il markup di OGGI (prima di E18), preso dal codice di partenza con le stesse `FOTO`: la card di home e categoria, il carrello e la ricerca non devono
 *  cambiare di un carattere (N-8). L'unica riga cambiata di proposito è `galleria`: solo il `sizes` (la foto della scheda è 600/560/100vw). */
const OGGI = {
  card: "<span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] \" style=\"aspect-ratio:1 / 1\"><img src=\"https://m.prova.test/a-480.jpg\" srcSet=\"https://m.prova.test/a-480.jpg 480w, https://m.prova.test/a-960.jpg 960w\" sizes=\"(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw\" alt=\"Foto di prova\" width=\"960\" height=\"960\" loading=\"lazy\" decoding=\"async\" class=\"absolute inset-0 h-full w-full object-cover\"/></span>",
  galleria: "<span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] \" style=\"aspect-ratio:1 / 1\"><img src=\"https://m.prova.test/a-480.jpg\" srcSet=\"https://m.prova.test/a-480.jpg 480w, https://m.prova.test/a-960.jpg 960w, https://m.prova.test/a-1600.jpg 1600w\" sizes=\"(min-width: 1024px) 600px, (min-width: 640px) 560px, 100vw\" alt=\"Foto di prova\" width=\"1600\" height=\"1600\" loading=\"lazy\" decoding=\"async\" class=\"absolute inset-0 h-full w-full object-cover\"/></span>",
  miniatura: "<span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] \" style=\"aspect-ratio:1 / 1\"><img src=\"https://m.prova.test/a-480.jpg\" srcSet=\"https://m.prova.test/a-480.jpg 480w\" sizes=\"96px\" alt=\"Foto di prova\" width=\"480\" height=\"480\" loading=\"lazy\" decoding=\"async\" class=\"absolute inset-0 h-full w-full object-cover\"/></span>",
  hero: "<span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] \" style=\"aspect-ratio:4 / 5\"><img src=\"https://m.prova.test/a-480.jpg\" srcSet=\"https://m.prova.test/a-480.jpg 480w, https://m.prova.test/a-960.jpg 960w\" sizes=\"(min-width: 768px) 440px, 100vw\" alt=\"Foto di prova\" width=\"768\" height=\"960\" loading=\"lazy\" decoding=\"async\" class=\"absolute inset-0 h-full w-full object-cover\"/></span>",
  ritratto: "<span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] \" style=\"aspect-ratio:1 / 1\"><img src=\"https://m.prova.test/a-480.jpg\" srcSet=\"https://m.prova.test/a-480.jpg 480w\" sizes=\"72px\" alt=\"Foto di prova\" width=\"480\" height=\"480\" loading=\"lazy\" decoding=\"async\" class=\"absolute inset-0 h-full w-full object-cover\"/></span>",
  pacco: "<span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] \" style=\"aspect-ratio:4 / 3\"><img src=\"https://m.prova.test/a-480.jpg\" srcSet=\"https://m.prova.test/a-480.jpg 480w, https://m.prova.test/a-960.jpg 960w\" sizes=\"(min-width: 768px) 480px, 100vw\" alt=\"Foto di prova\" width=\"960\" height=\"720\" loading=\"lazy\" decoding=\"async\" class=\"absolute inset-0 h-full w-full object-cover\"/></span>",
  colori: "<span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] \" style=\"aspect-ratio:4 / 3\"><img src=\"https://m.prova.test/a-480.jpg\" srcSet=\"https://m.prova.test/a-480.jpg 480w, https://m.prova.test/a-960.jpg 960w\" sizes=\"(min-width: 768px) 480px, 100vw\" alt=\"Foto di prova\" width=\"960\" height=\"720\" loading=\"lazy\" decoding=\"async\" class=\"absolute inset-0 h-full w-full object-cover\"/></span>",
  poster: "<span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] \" style=\"aspect-ratio:4 / 5\"><img src=\"https://m.prova.test/a-480.jpg\" srcSet=\"https://m.prova.test/a-480.jpg 480w, https://m.prova.test/a-960.jpg 960w\" sizes=\"(min-width: 768px) 480px, 100vw\" alt=\"Foto di prova\" width=\"768\" height=\"960\" loading=\"lazy\" decoding=\"async\" class=\"absolute inset-0 h-full w-full object-cover\"/></span>",
  cardPrima: "<link rel=\"preload\" as=\"image\" imageSrcSet=\"https://m.prova.test/a-480.jpg 480w, https://m.prova.test/a-960.jpg 960w\" imageSizes=\"(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw\" fetchPriority=\"high\"/><span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] rounded-full\" style=\"aspect-ratio:1 / 1\"><img src=\"https://m.prova.test/a-480.jpg\" srcSet=\"https://m.prova.test/a-480.jpg 480w, https://m.prova.test/a-960.jpg 960w\" sizes=\"(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw\" alt=\"Foto di prova\" width=\"960\" height=\"960\" loading=\"eager\" fetchPriority=\"high\" class=\"absolute inset-0 h-full w-full object-cover\"/></span>",
  ritrattoSrc: "<span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] rounded-full\" style=\"aspect-ratio:1 / 1\"><img src=\"https://m.prova.test/t.jpg\" alt=\"Il titolare\" width=\"240\" height=\"240\" loading=\"lazy\" decoding=\"async\" class=\"absolute inset-0 h-full w-full object-cover\"/></span>",
  vuotoRiquadro: "<span class=\"relative block overflow-hidden bg-[var(--brand-velo-10)] \" style=\"aspect-ratio:1 / 1\" aria-hidden=\"true\"></span>",
};
const lancia = (f) => { try { f(); return "non lancia"; } catch (e) { return e.message; } };
const attr = (html, nome) => (html.match(new RegExp(`\\s${nome}="([^"]*)"`, "i")) ?? [])[1];
const larghezze = (srcset) => srcset.split(",").map((x) => Number(x.trim().split(/\s+/)[1].replace("w", "")));

export async function prove(mod, { c, gruppo, radice }) {
  const V = mod["shop/cms/vetrina-foto"];
  gruppo("VETRINA V1 · T74 · FOTO E STILI COMUNI (23/11/2026)");

  // ── srcset: 480/960/1600, e mai oltre la prima misura che copre il doppio del riquadro ──
  c("srcset della galleria (riquadro 600 → serve 1200): tutte e tre le misure, in ordine", [480, 960, 1600], larghezze(V.srcsetDa(FOTO, V.USI.galleria.riquadro)));
  c("srcset senza riquadro: tutte e tre, ognuna col suo URL", `${FOTO.w480} 480w, ${FOTO.w960} 960w, ${FOTO.w1600} 1600w`, V.srcsetDa(FOTO));
  c("srcset della card (riquadro 300 → serve 600): 480 e 960, la 1600 non si offre", [480, 960], larghezze(V.srcsetDa(FOTO, 300)));
  c("srcset della miniatura (riquadro 96 → serve 192): solo 480", [480], larghezze(V.srcsetDa(FOTO, 96)));
  c("con le sole misure che esistono (campione: solo 480) il srcset ha solo quella", [480], larghezze(V.srcsetDa({ w480: FOTO.w480 })));
  c("con 480 e 960 (card leggera) niente 1600 inventata", [480, 960], larghezze(V.srcsetDa({ w480: FOTO.w480, w960: FOTO.w960 })));
  c("senza foto il srcset è vuoto", ["", ""], [V.srcsetDa(null), V.srcsetDa({})]);
  // il criterio V1-T14 in forma di regola: nessuna misura dopo la prima che arriva a 2 × riquadro
  const sfori = [];
  for (const [uso, u] of Object.entries(V.USI)) {
    const w = larghezze(V.srcsetDa(FOTO, u.riquadro));
    const oltre = w.filter((x, i) => i > 0 && w[i - 1] >= 2 * u.riquadro);
    if (oltre.length) sfori.push(`${uso}: ${w}`);
  }
  c("per ogni uso nessuna misura del srcset viene dopo una che già copre il doppio del riquadro", [], sfori);

  // ── sizes ──
  c("sizes della card: 2 colonne sul telefono, 3 e 4 più su", "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw", V.sizesPer("card"));
  c("ogni uso ha un sizes non vuoto", [], Object.keys(V.USI).filter((u) => !V.sizesPer(u)));
  c("un uso che non esiste lancia (non si indovina)", "FotoShop: uso sconosciuto «tavolo»", lancia(() => V.sizesPer("tavolo")));

  // ── proporzioni e misure dichiarate ──
  c("proporzioni: prodotto 1:1, persone 4:5, studio e pacco 4:3", { quadrata: [1, 1], persona: [4, 5], studio: [4, 3] }, V.proporzioni);
  c("D99: lato massimo delle foto globali (hero 1100, ritratto 240, pacco/colori/poster 960)", [1100, 240, 960, 960, 960], ["hero", "ritratto", "pacco", "colori", "poster"].map((u) => V.USI[u].lato));
  c("D99: le foto globali con proporzione (4:5 → 880×1100, 1:1 → 240×240, 4:3 → 960×720, 4:5 → 768×960)", [[880, 1100], [240, 240], [960, 720], [960, 720], [768, 960]],
    ["hero", "ritratto", "pacco", "colori", "poster"].map((u) => { const a = V.attributiImg({ src: "https://m.prova.test/x.jpg", alt: "x", uso: u }); return [a.width, a.height]; }));

  // ── attributiImg ──
  const card = V.attributiImg({ foto: FOTO, alt: "Patch di prova", uso: "card" });
  c("card: width e height quadrati dell'ultima misura offerta (960), src = la più piccola", [960, 960, FOTO.w480], [card.width, card.height, card.src]);
  c("card: srcset di 480 e 960 e sizes della card", [[480, 960], V.sizesPer("card")], [larghezze(card.srcSet), card.sizes]);
  c("di norma lazy + async, nessuna priorità", ["lazy", "async", undefined], [card.loading, card.decoding, card.fetchPriority]);
  const prima = V.attributiImg({ foto: FOTO, alt: "Patch di prova", uso: "galleria", prima: true });
  c("la prima foto: eager + fetchpriority high", ["eager", "high"], [prima.loading, prima.fetchPriority]);
  c("…e la prima non ha decoding async (D98 lo vuole solo sulle altre)", undefined, prima.decoding);
  c("`sizes` passato da chi la usa vince su quello dell'uso", "100vw", V.attributiImg({ foto: FOTO, alt: "x", uso: "card", sizes: "100vw" }).sizes);
  const globale = V.attributiImg({ src: "https://m.prova.test/hero.jpg", alt: "Il titolare al lavoro", uso: "hero", prima: true });
  c("foto globale (un solo file): nessun srcset né sizes, src com'è", [undefined, undefined, "https://m.prova.test/hero.jpg"], [globale.srcSet, globale.sizes, globale.src]);
  c("senza foto e senza src non c'è niente da disegnare (null)", [null, null, null], [V.attributiImg({ alt: "x", uso: "card" }), V.attributiImg({ src: "", alt: "x", uso: "hero" }), V.attributiImg({ foto: null, src: null, alt: "x", uso: "card" })]);

  // ── alt mancante ──
  const senzaAlt = (alt, sviluppo) => lancia(() => V.attributiImg({ foto: FOTO, alt, uso: "card", sviluppo }));
  c("alt mancante in sviluppo: lancia (undefined e null)", ["FotoShop: manca l'alt della foto", "FotoShop: manca l'alt della foto"], [senzaAlt(undefined, true), senzaAlt(null, true)]);
  c("alt mancante in produzione: non lancia e disegna alt=\"\"", ["", "", ""], [V.attributiImg({ foto: FOTO, uso: "card", sviluppo: false }).alt, V.attributiImg({ foto: FOTO, alt: null, uso: "card", sviluppo: false }).alt, V.attributiImg({ foto: FOTO, alt: 7, uso: "card", sviluppo: false }).alt]);
  c("un alt vero resta com'è, anche in produzione", "Patch di prova", V.attributiImg({ foto: FOTO, alt: "Patch di prova", uso: "card", sviluppo: false }).alt);
  c("senza foto non serve l'alt: niente da disegnare, niente errore", null, V.attributiImg({ foto: null, uso: "card", sviluppo: true }));

  // ── il componente disegnato davvero ──
  const hCard = await disegna(radice, { foto: FOTO, alt: "Patch di prova", uso: "card" });
  c("disegno: un solo <img> con alt, width e height", [1, "Patch di prova", "960", "960"], [(hCard.match(/<img\b/g) ?? []).length, attr(hCard, "alt"), attr(hCard, "width"), attr(hCard, "height")]);
  c("disegno: lazy + async, nessun fetchpriority, srcset e sizes della card", ["lazy", "async", undefined, `${FOTO.w480} 480w, ${FOTO.w960} 960w`, V.sizesPer("card")], [attr(hCard, "loading"), attr(hCard, "decoding"), attr(hCard, "fetchpriority"), attr(hCard, "srcset"), attr(hCard, "sizes")]);
  const hPrima = await disegna(radice, { foto: FOTO, alt: "Patch di prova", uso: "galleria", prima: true });
  c("disegno: la prima è eager con fetchpriority high", ["eager", "high"], [attr(hPrima, "loading"), attr(hPrima, "fetchpriority")]);
  c("disegno: lo sfondo mentre arriva è brand-velo-10, mai grigio", [true, false], [/brand-velo-10/.test(hCard), /gray|grey|slate|zinc|neutral|bg-muted/.test(hCard)]);
  c("disegno: nessuna ombra, nessun gradiente, nessuna animazione sul riquadro", false, /shadow|gradient|animate-/.test(hCard));
  const hVuoto = await disegna(radice, { foto: null, src: "", alt: "x", uso: "card" });
  c("disegno: senza foto con `nascondiSeVuoto` (di norma) non c'è nessun nodo", "", hVuoto);
  const hVuoto2 = await disegna(radice, { foto: { w480: "" }, alt: "x", uso: "card", nascondiSeVuoto: true });
  c("disegno: anche una misura vuota conta come vuota", "", hVuoto2);
  const hRiquadro = await disegna(radice, { alt: "x", uso: "card", nascondiSeVuoto: false });
  c("disegno: con `nascondiSeVuoto={false}` resta il solo riquadro di sfondo, senza <img>", [true, false], [/brand-velo-10/.test(hRiquadro), /<img/.test(hRiquadro)]);
  const hGlob = await disegna(radice, { src: "https://m.prova.test/titolare.jpg", alt: "Il titolare", uso: "ritratto", className: "rounded-full" });
  c("disegno: ritratto da un solo file, 240×240, senza srcset, la classe del chiamante nel riquadro", ["240", "240", undefined, true], [attr(hGlob, "width"), attr(hGlob, "height"), attr(hGlob, "srcset"), /rounded-full/.test(hGlob)]);
  const hSenzaAlt = await disegna(radice, { foto: FOTO, uso: "card" }, { produzione: true });
  c("disegno in produzione senza alt: alt=\"\" presente, la pagina non si rompe", ["", 1], [attr(hSenzaAlt, "alt"), (hSenzaAlt.match(/<img\b/g) ?? []).length]);
  let sviluppoLancia;
  try { await disegna(radice, { foto: FOTO, uso: "card" }, { produzione: false }); sviluppoLancia = "non lancia"; } catch (e) { sviluppoLancia = e.message; }
  c("disegno in sviluppo senza alt: lancia", "FotoShop: manca l'alt della foto", sviluppoLancia);

  // ── sorgente: nessun segnaposto, nessun eager scritto a mano ──
  const sorg = readFileSync(join(radice, "src/components/shop/FotoShop.tsx"), "utf8");
  c("FotoShop non importa segnaposti (V1-T4)", false, /PlaceholderBox|HairSystemVisual|ProductVisual|ShopVisual/.test(sorg));
  c("`eager` non è scritto a mano nel componente: viene solo da `prima`", false, /["']eager["']/.test(sorg));

  // ── gli stili sotto [data-shop-v1] ──
  const css = readFileSync(join(radice, "src/styles.css"), "utf8");
  const inizio = css.indexOf("/* ── SHOP V1 · T74");
  const blocco = inizio < 0 ? "" : css.slice(inizio);
  c("il blocco di T74 c'è, è l'ultimo del file e c'è una sola intestazione", [true, 1], [inizio > 0, (css.match(/\/\* ── SHOP V1 · T74/g) ?? []).length]);
  // ogni regola ha il selettore che inizia per [data-shop-v1]; solo @keyframes (nomi `shop-*`) e @media fuori da una regola
  const senzaCommenti = blocco.replace(/\/\*[\s\S]*?\*\//g, "");
  const selettori = [];
  const leggi = (testo) => {
    let i = 0;
    while (i < testo.length) {
      const a = testo.indexOf("{", i);
      if (a < 0) break;
      const testa = testo.slice(i, a).trim();
      let prof = 1, j = a + 1;
      while (j < testo.length && prof) { if (testo[j] === "{") prof++; else if (testo[j] === "}") prof--; j++; }
      const dentro = testo.slice(a + 1, j - 1);
      if (testa.startsWith("@media")) leggi(dentro);
      else if (testa.startsWith("@keyframes")) selettori.push(testa);
      else selettori.push(testa);
      i = j;
    }
  };
  leggi(senzaCommenti);
  const fuori = selettori.filter((s) => !s.startsWith("@keyframes shop-") && !s.split(",").every((p) => p.trim().startsWith("[data-shop-v1]")));
  c("ogni selettore del blocco comincia per [data-shop-v1] (i @keyframes si chiamano shop-*)", [], fuori);
  c("il blocco contiene prefers-reduced-motion (animazioni a zero, transizioni 0,01 ms, scroll-behavior auto)", [true, true, true, true], [/@media \(prefers-reduced-motion: reduce\)/.test(blocco), /animation:\s*none\s*!important/.test(blocco), /transition-duration:\s*0\.01ms\s*!important/.test(blocco), /scroll-behavior:\s*auto\s*!important/.test(blocco)]);
  c("scroll-padding: 72 px sopra, la barra + 16 px sotto", [true, true], [/scroll-padding-top:\s*72px/.test(blocco), /scroll-padding-bottom:\s*calc\(var\(--barra-h,\s*0px\)\s*\+\s*16px\)/.test(blocco)]);
  c("le classi di D100 ci sono tutte", [], ["shop-anello", "shop-anello-scuro", "shop-respiro", "shop-foglio", "shop-dissolvi", "shop-pop", "shop-scheletro"].filter((k) => !new RegExp(`\\.${k}(?![\\w-])`).test(blocco)));
  c("fuoco: 2 px, scarto 2 px, #006CC4 su chiaro e bianco su scuro", [true, true], [/\.shop-anello:focus-visible\s*\{[^}]*outline:\s*2px solid #006CC4;[^}]*outline-offset:\s*2px/.test(blocco), /\.shop-anello-scuro:focus-visible\s*\{[^}]*outline:\s*2px solid #fff;[^}]*outline-offset:\s*2px/.test(blocco)]);
  c("respiro 0,55 ↔ 1 in 1,6 s; foglio 200 ms; dissolvi 150 ms; pop 0,8 → 1 in 200 ms", [true, true, true, true], [/animation:\s*shop-respiro 1\.6s/.test(blocco) && /opacity:\s*0\.55/.test(blocco), /animation:\s*shop-foglio 200ms/.test(blocco), /animation:\s*shop-dissolvi 150ms/.test(blocco), /animation:\s*shop-pop 200ms/.test(blocco) && /scale\(0\.8\)/.test(blocco)]);
  c("lo scheletro è brand-velo-10", true, /\.shop-scheletro\s*\{[^}]*var\(--brand-velo-10\)/.test(blocco));
  c("nessun nuovo fondo, gradiente, ombra, font o testo sfumato nel blocco", false, /gradient|box-shadow|@font-face|font-family|background-clip|backdrop-/.test(blocco));
  c("una sola animazione infinita nel blocco: il respiro dello scheletro", 1, (blocco.match(/infinite/g) ?? []).length);

  // ══ E18 · T2 · I TRATTAMENTI DELLA FOTO DELLA SCHEDA (09/12/2026) ══════════════════════════════════════════════════════════════════
  gruppo("E18 · T2 · FOTO DELLA SCHEDA: ISOLATA, SCENA E LA CARD DI OGGI (09/12/2026)");
  const FOTO_ALT = { foto: FOTO, alt: "Foto di prova" };
  const USI_DI_OGGI = ["card", "galleria", "miniatura", "hero", "ritratto", "pacco", "colori", "poster"];

  // (1) il default è il markup di oggi, carattere per carattere, per ogni uso che esisteva (home, categoria, carrello, ricerca: N-8)
  const diversiAssente = [], diversiCard = [];
  for (const uso of USI_DI_OGGI) {
    if ((await disegna(radice, { ...FOTO_ALT, uso })) !== OGGI[uso]) diversiAssente.push(uso);
    if ((await disegna(radice, { ...FOTO_ALT, uso, trattamento: "card" })) !== OGGI[uso]) diversiCard.push(uso);
  }
  c("senza `trattamento` il markup è identico a oggi per tutti gli usi esistenti (N-8)", [], diversiAssente);
  c("con `trattamento=\"card\"` esplicito è lo stesso markup di oggi", [], diversiCard);
  c("identico a oggi anche con `prima` + classe del chiamante, con un solo file (ritratto) e col solo riquadro vuoto", [true, true, true], [
    (await disegna(radice, { ...FOTO_ALT, uso: "card", prima: true, className: "rounded-full" })) === OGGI.cardPrima,
    (await disegna(radice, { src: "https://m.prova.test/t.jpg", alt: "Il titolare", uso: "ritratto", className: "rounded-full" })) === OGGI.ritrattoSrc,
    (await disegna(radice, { alt: "x", uso: "card", nascondiSeVuoto: false })) === OGGI.vuotoRiquadro,
  ]);
  c("`card` è il vecchio fondo brand-velo-10 e object-cover: nessuna tinta nuova, nessuna fusione, nessuna maschera", [true, false, false, false], [
    /brand-velo-10/.test(OGGI.galleria) && /object-cover/.test(OGGI.galleria), /light-panel|object-contain/.test(OGGI.galleria),
    /mix-blend/.test(OGGI.galleria), /mask/.test(OGGI.galleria)]);

  // (2) gli usi: quelli di prima non si toccano (tranne la galleria, di proposito), quelli nuovi ci sono
  const U = V.USI;
  c("USI.miniatura è com'è oggi (lo usano carrello, categoria, ricerca, barre, selettore: N-8)", { prop: [1, 1], riquadro: 96, lato: 480, sizes: "96px" }, U.miniatura);
  c("USI.card, hero, ritratto, pacco, colori, poster: invariati", [[300, 960, "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"], [440, 1100], [72, 240], [480, 960], [480, 960], [480, 960]], [
    [U.card.riquadro, U.card.lato, U.card.sizes], [U.hero.riquadro, U.hero.lato], [U.ritratto.riquadro, U.ritratto.lato], [U.pacco.riquadro, U.pacco.lato], [U.colori.riquadro, U.colori.lato], [U.poster.riquadro, U.poster.lato]]);
  c("USI.galleria: riquadro 600 (la foto del computer è 600 × 600) e sizes 600 / 560 / tutta larghezza (C-1)", [600, 1600, "(min-width: 1024px) 600px, (min-width: 640px) 560px, 100vw", [1, 1]], [U.galleria.riquadro, U.galleria.lato, U.galleria.sizes, U.galleria.prop]);
  c("usi nuovi: miniaturaGalleria 72, miniaturaBarra 48, correlato 72, quadrati, file da 480", [[72, "72px"], [48, "48px"], [72, "72px"], [[1, 1], [1, 1], [1, 1]], [480, 480, 480]], [
    [U.miniaturaGalleria.riquadro, U.miniaturaGalleria.sizes], [U.miniaturaBarra.riquadro, U.miniaturaBarra.sizes], [U.correlato.riquadro, U.correlato.sizes],
    [U.miniaturaGalleria.prop, U.miniaturaBarra.prop, U.correlato.prop], [U.miniaturaGalleria.lato, U.miniaturaBarra.lato, U.correlato.lato]]);
  c("margine del palco isolato: 6 % nel riquadro grande, 4 % in miniatura (galleria e barra) e nel correlato", [6, 6, 6, 6, 4, 4, 4], ["galleria", "card", "miniatura", "hero", "miniaturaGalleria", "miniaturaBarra", "correlato"].map((u) => V.margineDelPalco(u)));

  // (3) il trattamento lo decide il ruolo già nel database (C-2)
  const slotTrattamenti = Object.fromEntries(["principale", "confezione", "foto2", "foto3", "foto4", "foto5", "scala", "video", "campione", "colori", "pacco", "boh"].map((s) => [s, V.trattamentoPerSlot(s)]));
  c("principale e confezione = isolata; scala, foto 2-5, video, campione e le foto globali (colori, pacco) = scena; il resto = scena", {
    principale: "isolata", confezione: "isolata", foto2: "scena", foto3: "scena", foto4: "scena", foto5: "scena", scala: "scena", video: "scena", campione: "scena", colori: "scena", pacco: "scena", boh: "scena" }, slotTrattamenti);

  // (4) il markup RESO: le classi di fusione e di sfumatura ci sono davvero (non solo nelle costanti), e valgono per la sola foto isolata
  const reso = {};
  for (const uso of ["galleria", "miniaturaGalleria", "miniaturaBarra", "correlato"]) for (const t of ["isolata", "scena"]) reso[`${uso}/${t}`] = await disegna(radice, { ...FOTO_ALT, uso, trattamento: t });
  const classiDi = (html) => [...html.matchAll(/\sclass="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter(Boolean);
  const SF = [
    "[--sfuma:linear-gradient(to_right,transparent,#000_4%,#000_96%,transparent),linear-gradient(to_bottom,transparent,#000_4%,#000_96%,transparent)]",
    "supports-[mask-image:linear-gradient(#000,#000)]:[mask-image:var(--sfuma)]",
    "supports-[mask-image:linear-gradient(#000,#000)]:[mask-composite:intersect]",
    "supports-[-webkit-mask-image:linear-gradient(#000,#000)]:[-webkit-mask-image:var(--sfuma)]",
    "supports-[-webkit-mask-image:linear-gradient(#000,#000)]:[-webkit-mask-composite:source-in]",
  ];
  const hIso = reso["galleria/isolata"], hScena = reso["galleria/scena"];
  const clIso = classiDi(hIso);
  c("isolata, nel markup reso: fusione multiply, adattamento contain e la sfumatura scritta una volta (--sfuma) e le quattro regole (standard e -webkit-, dentro supports-)", [true, true, []], [
    clIso.includes("mix-blend-multiply"), clIso.includes("object-contain"), SF.filter((k) => !clIso.includes(k))]);
  const forma = (u) => classiDi(reso[`${u}/isolata`]).filter((k) => /^(inset|max-h|max-w)-\[\d+%\]$/.test(k));
  c("isolata: margine del 6 % (la foto al più 88 % del riquadro) nel riquadro grande, del 4 % (92 %) in miniatura e nel correlato", [["inset-[6%]", "max-h-[88%]", "max-w-[88%]"], ["inset-[4%]", "max-h-[92%]", "max-w-[92%]"], ["inset-[4%]", "max-h-[92%]", "max-w-[92%]"], ["inset-[4%]", "max-h-[92%]", "max-w-[92%]"]],
    ["galleria", "miniaturaGalleria", "miniaturaBarra", "correlato"].map(forma));
  c("isolata: l'immagine ha la SUA forma, centrata (m-auto h-auto w-auto) e NON la scatola quadrata del palco (niente h-[88%]/w-[88%]/h-full/w-full)", [true, [], []], [
    ["m-auto", "h-auto", "w-auto"].every((k) => clIso.includes(k)), clIso.filter((k) => /^(h|w)-(full|\[\d+%\])$/.test(k)), classiDi(reso["miniaturaGalleria/isolata"]).filter((k) => /^(h|w)-(full|\[\d+%\])$/.test(k))]);
  // la maschera e la fusione stanno sull'ELEMENTO <img> (il bordo vero del file), non sul contenitore (gruppo: spezzerebbe `multiply`)
  const elementi = (html) => ({ riquadro: (html.match(/<span\b[^>]*\sclass="([^"]*)"/) ?? [])[1] ?? "", img: (html.match(/<img\b[^>]*\sclass="([^"]*)"/) ?? [])[1] ?? "" });
  const eIso = elementi(hIso);
  const dellaSfumatura = /mask|supports-|--sfuma|mix-blend|isolate/;
  c("isolata: maschera, sfumatura e fusione sono sull'<img> e NON sul riquadro che la contiene", [true, true, false], [
    SF.every((k) => eIso.img.split(/\s+/).includes(k)) && eIso.img.split(/\s+/).includes("mix-blend-multiply"), eIso.img.includes("m-auto"), dellaSfumatura.test(eIso.riquadro)]);
  c("…in ogni uso della scheda (grande, miniatura galleria, miniatura barra, correlato)", [], ["galleria", "miniaturaGalleria", "miniaturaBarra", "correlato"].filter((u) => {
    const e = elementi(reso[`${u}/isolata`]);
    return !(SF.every((k) => e.img.split(/\s+/).includes(k)) && e.img.includes("mix-blend-multiply") && !dellaSfumatura.test(e.riquadro));
  }));
  c("isolata: sulla tinta del pannello (#EFF2F5 = --light-panel, senza la griglia di .bg-light-panel), mai object-cover né brand-velo-10", [true, false, false, false], [
    clIso.includes("bg-[var(--light-panel)]"), clIso.includes("bg-light-panel"), /object-cover/.test(hIso), /brand-velo/.test(hIso)]);
  const clScena = classiDi(hScena);
  c("scena, nel markup reso: tinta, contain a riquadro pieno, NESSUNA fusione e NESSUNA sfumatura", [true, true, true, false, false], [
    clScena.includes("bg-[var(--light-panel)]"), clScena.includes("object-contain"), clScena.includes("inset-0"), /mix-blend|mask|supports-/.test(hScena), /object-cover|brand-velo/.test(hScena)]);
  const vietate = /(^|:)(opacity|transform|translate|scale|rotate|skew|filter|blur|brightness|contrast|grayscale|saturate|sepia|invert|drop-shadow|backdrop|will-change|shadow|animate|transition)/;
  const conVietate = Object.entries(reso).flatMap(([k, h]) => classiDi(h).filter((x) => vietate.test(x) || /^\[(opacity|filter|transform)/.test(x)).map((x) => `${k}: ${x}`));
  const stili = Object.entries(reso).flatMap(([k, h]) => [...h.matchAll(/\sstyle="([^"]*)"/g)].map((m) => m[1]).filter((x) => x !== "aspect-ratio:1 / 1").map((x) => `${k}: ${x}`));
  c("nel palco niente opacità, trasformazioni, filtri, ombre né animazioni (spezzerebbero la fusione), né in classi né in `style`", [[], []], [conVietate, stili]);
  c("nessun <img> in più e nessun div intermedio: riquadro + una sola foto, con alt, width e height", [true, true], [
    Object.values(reso).every((h) => (h.match(/<img\b/g) ?? []).length === 1 && (h.match(/<span\b/g) ?? []).length === 1 && !/<div/.test(h)),
    Object.values(reso).every((h) => attr(h, "alt") === "Foto di prova" && Number(attr(h, "width")) > 0 && Number(attr(h, "height")) > 0)]);
  const hPrimaIso = await disegna(radice, { ...FOTO_ALT, uso: "galleria", prima: true, trattamento: "isolata" });
  c("C-8: la prima foto isolata è eager + priorità alta con larghezza e altezza; la seconda è lazy + async", [["eager", "high", "1600", "1600"], ["lazy", "async", undefined]], [
    [attr(hPrimaIso, "loading"), attr(hPrimaIso, "fetchpriority"), attr(hPrimaIso, "width"), attr(hPrimaIso, "height")],
    [attr(hIso, "loading"), attr(hIso, "decoding"), attr(hIso, "fetchpriority")]]);
  const hVuotoIso = await disegna(radice, { alt: "x", uso: "galleria", trattamento: "isolata" });
  c("senza foto, isolata e scena non disegnano niente (nessun riquadro vuoto)", ["", ""], [hVuotoIso, await disegna(radice, { alt: "x", uso: "galleria", trattamento: "scena" })]);
  c("senza foto con `nascondiSeVuoto={false}` il riquadro è sulla tinta e non ha fusione", [true, false], [
    /light-panel/.test(await disegna(radice, { alt: "x", uso: "galleria", trattamento: "isolata", nascondiSeVuoto: false })),
    /mix-blend|mask/.test(await disegna(radice, { alt: "x", uso: "galleria", trattamento: "isolata", nascondiSeVuoto: false }))]);

  // (5) le classi del markup reso fanno davvero CSS, fuori da [data-shop-v1] (N-4: valgono anche nel guscio vecchio dell'anteprima)
  const { compile } = await import("tailwindcss");
  const daClassi = (classi) => compile("@tailwind utilities;").then((r) => r.build(classi));
  const cssIso = await daClassi(clIso);
  const cssScena = await daClassi(clScena);
  c("Tailwind, sulle classi dell'isolata: mix-blend-mode multiply, object-fit contain, la sfumatura in --sfuma, maschera standard e -webkit- con intersezione, ognuna dentro un @supports", [true, true, true, true, true, true, true], [
    /mix-blend-mode:\s*multiply/.test(cssIso), /object-fit:\s*contain/.test(cssIso), /--sfuma:\s*linear-gradient\(to right,transparent,#000 4%,#000 96%,transparent\),linear-gradient\(to bottom,transparent,#000 4%,#000 96%,transparent\)/.test(cssIso),
    /@supports \(mask-image:linear-gradient\(#000,#000\)\)\s*\{\s*mask-image:\s*var\(--sfuma\)/.test(cssIso),
    /@supports \(mask-image:linear-gradient\(#000,#000\)\)\s*\{\s*mask-composite:\s*intersect/.test(cssIso),
    /@supports \(-webkit-mask-image:linear-gradient\(#000,#000\)\)\s*\{\s*-webkit-mask-image:\s*var\(--sfuma\)/.test(cssIso),
    /@supports \(-webkit-mask-image:linear-gradient\(#000,#000\)\)\s*\{\s*-webkit-mask-composite:\s*source-in/.test(cssIso)]);
  c("…senza [data-shop-v1] davanti (nessun selettore dentro l'attributo) e la scena non produce né fusione né maschera né cover", [false, false, false], [/data-shop-v1/.test(cssIso), /mix-blend|mask|object-fit:\s*cover/.test(cssScena), /data-shop-v1/.test(cssScena)]);
  // lo scanner di Tailwind legge il SORGENTE (non il markup): se un nome non è scritto per intero nel file, la classe non esiste nel CSS vero
  const { Scanner } = requireQui("@tailwindcss/oxide");
  const trovate = new Set(new Scanner({ sources: [{ base: radice, pattern: "src/components/shop/FotoShop.tsx", negated: false }] }).scan());
  c("lo scanner di Tailwind trova nel sorgente di FotoShop tutte le classi dell'isolata (anche con la sfumatura in --sfuma)", [], [...clIso, ...clScena].filter((k) => !trovate.has(k)));
  const stili_css = readFileSync(join(radice, "src/styles.css"), "utf8");
  c("`styles.css` non ha né `multiply` né `mask-image`: gli stili della foto stanno solo nei componenti (regola 13 di vetrina-regole)", false, /multiply|mask-image/.test(stili_css));
  const sorgFoto = readFileSync(join(radice, "src/components/shop/FotoShop.tsx"), "utf8");
  const codiceFoto = sorgFoto.replace(/\/\*[\s\S]*?\*\//g, "");
  c("FotoShop: il default è `card` e `object-cover` compare una volta sola, nel ramo `card` (mai su una foto isolata o di scena)", [true, 1, true], [
    /trattamento = "card"/.test(codiceFoto), (codiceFoto.match(/object-cover/g) ?? []).length, /:\s*"absolute inset-0 h-full w-full object-cover"/.test(codiceFoto)]);
}
