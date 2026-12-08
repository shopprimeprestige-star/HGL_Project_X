/** ── LA SCHEDA PRODOTTO COL CATALOGO CMS: LE DECISIONI SENZA REACT ──────────
 *  Commessa 2026-11-20-shop-completo (T20). Modulo PURO: la pagina `shop.prodotto.$slug.tsx` lo collega e basta, così
 *  si prova senza browser. Quattro cose:
 *   · `cercaScheda`: cosa mostrare. Un guasto del database NON è «Prodotto non trovato» (per Google e per il cliente):
 *     è `temporaneo`. Con il catalogo `codice` la pagina è quella di oggi; solo se lo SLUG non è del vecchio catalogo si
 *     chiede al server se è un guasto (mai per esporre un prodotto CMS con l'interruttore su `codice`) o se la chiave d'anteprima
 *     è valida (E17: a shop chiuso il titolare vede la scheda nuova solo con la chiave, mai senza).
 *  · `testataScheda`: titolo, descrizione, immagine, indirizzo canonico e JSON-LD; `noindex` e NIENTE JSON-LD in anteprima.
 *  · `datiEventoScheda`: i dati di `ViewContent` e `AddToCart` (stesso SKU, centesimi interi).
 *  · `primaVolta`: «una volta per prodotto e sessione».
 *  · `intestazioniScheda`: `no-store` per il guasto, `private, no-store` per l'anteprima.
 *  ⚠️ Mai la giacenza: arriva solo `disponibile`. */
import type { DatiEvento } from "../../lib/tracciamento/eventi";
import type { Product } from "../catalog";
import { skuDaCodice } from "./adattatore";
import { FORMA_CHIAVE } from "./anteprima";
import type { EsitoScheda } from "./catalogo.server";
import { datiStrutturatiProdotto, serializzaJsonLd } from "./json-ld";
import type { ProdottoPubblico } from "./modello";
import { eInvisibleDerm } from "./pubblico";

const MARCHIO = "Hair Genius";

/* ── cosa mostrare ── */

export type Scheda =
  | { tipo: "codice" }
  | { tipo: "cms"; prodotto: ProdottoPubblico }
  | { tipo: "non_trovato" }
  | { tipo: "temporaneo" };

export interface PorteScheda {
  /** `modalitaCatalogo()`: se non risponde (rete) si pensa `codice`, che è il sito di oggi. */
  modalita: () => Promise<"codice" | "cms">;
  /** `schedaProdotto(slug, chiave)`: può lanciare (rete del cliente). Con la chiave d'anteprima la scheda esce solo se il server la riconosce, e porta `anteprima`. */
  scheda: (slug: string, chiave: string) => Promise<EsitoScheda>;
  /** Il vecchio catalogo conosce questo indirizzo? */
  nelCodice: (slug: string) => boolean;
  /** `modalitaCertaDelServer()`: `codice`, `cms` o `incerto` (mai un errore). Serve quando `modalita()` dice `codice` ma il catalogo CMS ha il prodotto:
   *  la lettura può aver fallito una volta sola e il vero interruttore essere su `cms`. Senza questa porta non si verifica (come prima). */
  modalitaCerta?: () => Promise<"codice" | "cms" | "incerto">;
}

export async function cercaScheda(porte: PorteScheda, slug: string, chiave: string): Promise<Scheda> {
  let modo: "codice" | "cms" = "codice";
  try {
    modo = await porte.modalita();
  } catch {
    /* la rete: si prosegue come `codice` */
  }
  try {
    if (modo === "codice" && porte.nelCodice(slug)) {
      // Uno slug del vecchio catalogo SENZA una chiave della forma giusta non chiama il server, come oggi. I 33 prodotti migrati hanno lo stesso slug del codice
      // (E17): con una chiave così si chiede comunque, e se il server la riconosce si vede la scheda d'anteprima. Ogni altra risposta (non riconosciuta,
      // non trovato, guasto, rete) è la pagina di oggi.
      if (FORMA_CHIAVE.test(chiave)) {
        try {
          const r = await porte.scheda(slug, chiave);
          if (r.esito === "trovato" && r.prodotto.anteprima) return { tipo: "cms", prodotto: r.prodotto };
        } catch {
          /* la rete: la pagina di oggi */
        }
      }
      return { tipo: "codice" };
    }
    // `cms`, oppure `codice` con un indirizzo che il vecchio catalogo non conosce: un guasto potrebbe aver nascosto la modalità vera.
    // La chiave d'anteprima va al server anche con `codice`: lo shop chiuso è proprio quando il titolare prepara il catalogo (E17). Con `codice` ci va solo
    // se ha la forma di una chiave vera (un `?anteprima=` qualunque non fa partire niente di diverso da oggi); chi la VERIFICA resta il server.
    const r = await porte.scheda(slug, modo === "cms" || FORMA_CHIAVE.test(chiave) ? chiave : "");
    if (r.esito === "guasto") return { tipo: "temporaneo" };
    if (modo === "cms" && r.esito === "trovato") return { tipo: "cms", prodotto: r.prodotto };
    // `codice` e il server HA RICONOSCIUTO la chiave (la scheda porta `anteprima`, solo dopo `verificaChiaveAnteprima`): l'anteprima si vede.
    // Con una chiave assente o non valida la scheda non porta `anteprima` e si prosegue sotto come sempre: un prodotto CMS non si espone a shop chiuso.
    if (modo === "codice" && r.esito === "trovato" && r.prodotto.anteprima) return { tipo: "cms", prodotto: r.prodotto };
    // `codice` (forse per un guasto) e il prodotto CMS esiste: un 404 sarebbe un errore per Google. Si decide con la modalità CERTA:
    // `cms` → la scheda; `codice` → non trovato (l'interruttore è davvero chiuso); `incerto` o errore → guasto (500, no-store, «Riprova»).
    if (modo === "codice" && r.esito === "trovato" && porte.modalitaCerta) {
      const certa = await porte.modalitaCerta();
      if (certa === "cms") return { tipo: "cms", prodotto: r.prodotto };
      return { tipo: certa === "codice" ? "non_trovato" : "temporaneo" };
    }
    return { tipo: "non_trovato" };
  } catch {
    return { tipo: "temporaneo" };
  }
}

/* ── la testata della pagina ── */

type Meta = Record<string, string>;
export interface Testata {
  meta: Meta[];
  links: { rel: string; href: string }[];
  scripts: { type: string; children: string }[];
}

/** `anteprima`: l'indirizzo porta `?anteprima=…`, valida o no: in ogni caso `noindex` e nessun dato strutturato. */
export function testataScheda(p: ProdottoPubblico | null, anteprima: boolean, sito: string): Testata {
  const noindex: Meta[] = anteprima || !p ? [{ name: "robots", content: "noindex" }] : [];
  if (!p) return { meta: [{ title: `Prodotto non trovato | ${MARCHIO}` }, ...noindex], links: [], scripts: [] };
  const indirizzo = `${sito}/shop/prodotto/${p.slug}`;
  const titolo = p.seo.titolo || `${p.nome} | ${MARCHIO}`;
  const descrizione = p.seo.descrizione || p.descrizioneBreve;
  const principale = p.media.find((m) => m.slot === "principale")?.src?.w1600;
  const immagine = [p.seo.immagine, principale].find((u) => typeof u === "string" && u.startsWith("https://"));
  const json = anteprima ? "" : serializzaJsonLd(datiStrutturatiProdotto(p, sito));
  return {
    meta: [
      { title: titolo },
      { name: "description", content: descrizione },
      { property: "og:type", content: "product" },
      { property: "og:title", content: titolo },
      { property: "og:description", content: descrizione },
      { property: "og:url", content: indirizzo },
      ...(immagine ? [{ property: "og:image", content: immagine }] : []),
      ...noindex,
    ],
    links: [{ rel: "canonical", href: indirizzo }],
    // niente tag vuoto: in anteprima (o per un prodotto che il JSON-LD scarta) non c'è
    scripts: json ? [{ type: "application/ld+json", children: json }] : [],
  };
}

/** Le intestazioni della RISPOSTA della scheda (oltre a `no-cache, must-revalidate` della radice, che resta per tutto il resto).
 *  Un guasto (il loader ha lanciato) e l'anteprima non si fermano in nessuna memoria: né del browser né della rete. */
export function intestazioniScheda(s: { anteprima: boolean; errore: boolean }): Record<string, string> {
  if (s.errore) return { "Cache-Control": "no-store" };
  return s.anteprima ? { "Cache-Control": "private, no-store" } : {};
}

/* ── gli eventi ── */

/** Cosa raccontare a Meta, TikTok e Google di una variante: lo SKU della VARIANTE, il nome del prodotto, i centesimi. */
export function datiEventoScheda(p: ProdottoPubblico, skuVariante: string | null, quantita = 1): DatiEvento | null {
  const v = p.varianti.find((x) => x.sku === skuVariante);
  // senza prezzo (D39) non c'è evento: mai un valore 0 o NaN
  if (!v || v.prezzoCent === null || !Number.isInteger(quantita) || quantita < 1) return null;
  return { contentIds: [v.sku], contentName: p.nome, contentType: "product", valueCent: v.prezzoCent * quantita, numItems: quantita };
}

/** Lo stesso per il catalogo `codice`: lo SKU è quello che l'articolo avrà dopo l'importazione (S2), il prezzo quello di oggi. */
export function datiEventoCodice(p: Product, quantita = 1): DatiEvento | null {
  if (!Number.isInteger(quantita) || quantita < 1) return null;
  return { contentIds: [skuDaCodice(p.id)], contentName: p.name, contentType: "product", valueCent: Math.round(p.price * 100) * quantita, numItems: quantita };
}

/** Vero la PRIMA volta che si chiede per questa chiave in questa sessione. Senza archivio (o se non scrive) conta come prima: meglio un evento in più che nessuno. */
export function primaVolta(archivio: Pick<Storage, "getItem" | "setItem"> | null | undefined, chiave: string): boolean {
  try {
    if (archivio?.getItem(chiave)) return false;
    archivio?.setItem(chiave, "1");
  } catch {
    /* archivio chiuso */
  }
  return true;
}

/* ── una regola del titolare ── */

/** Invisible Derm non ha MAI un prezzo nello shop (decisione 20/11): il nome comincia così o l'indirizzo comincia con `invisible-derm` (D40, `pubblico.ts`)
 *  → niente cifra e niente «Aggiungi». */
export const senzaPrezzo = (nome: string | null | undefined, slug?: string | null): boolean => eInvisibleDerm(nome, slug);
