/** ── PaginaScheda · VETRINA V1 · T97b, rifatta per il nuovo design (E18 · T7) ────────────────────────────────────────────
 *  La pagina della scheda prodotto dello shop nuovo (SPEC §4.5.4; E18 C-1, C-10, C-19, C-20, C-21, C-26). Monta i pezzi già fatti: galleria, blocco
 *  d'acquisto con «Di cosa si tratta» sotto la fiducia, barra d'acquisto, sezioni 1 e 2, «Ti serve anche» (`CorrelatoScheda`) e pop-up d'uscita. Non decide
 *  niente di suo: quali blocchi e in che ordine lo dice `bloccheScheda`, le voci di fiducia `vociFiducia`, le parole stanno in `testi-shop.ts`.
 *  Contratto delle proprietà (fissato da `shop-scheda-v1.mjs`): `{ scheda, tariffa, testi, cassa, anteprima }`, tutte dalla rotta (T97a):
 *   · `scheda`: `Scheda` di `scheda.ts`. Si disegna SOLO con `tipo: "cms"`; con altro non si monta niente (la rotta cade sul componente di oggi);
 *   · `tariffa`: `tariffaSpedizione()`; `testi`: `contenutoShop()` (testi di pagina, foto e testi confermati); `cassa`: `cassaPubblica()`;
 *   · `anteprima`: la scheda è una bozza vista con la chiave (D94): è identica a quella vera, ma il bottone e la barra sono SPENTI (C-20): niente si compra.
 *  Regole:
 *   · `useAcquisto` UNA volta: stesso gesto e stesso stato al blocco e alla barra (un solo `AddToCart`, mai due). Il resto della pagina non emette eventi
 *     (`ViewContent` è della rotta). La pagina è montata con `key={slug}`: passando da un prodotto all'altro scelta e striscia ripartono da zero.
 *   · La barra d'acquisto NON sta qui dentro: si disegna con un portale nello slot in fondo al guscio (regola (a) di T93), anche spenta in anteprima;
 *     senza lo slot (guscio vecchio, shop chiuso) non c'è. Dopo «Aggiungi» dalla barra il fuoco va sul collegamento «Vai al carrello» (V-25).
 *   · Le sezioni stanno nell'ordine dei blocchi (C-21): ogni blocco è un pezzo della griglia. Sul computer la griglia ha due colonne (foto 600 / colonna 536,
 *     scarto 64): a sinistra, sotto la galleria, i pannelli del colore e della confezione con foto; a destra il blocco d'acquisto e «Di cosa si tratta»; tutto
 *     il resto sotto, a tutta larghezza. La colonna destra sta ferma e CENTRATA sulla foto se non ci sono miniature né pannelli a sinistra (nessun vuoto),
 *     altrimenti scorre con la pagina (`sticky`) solo se lo schermo è alto almeno 760 px (decisione 10 del piano: il 70 % non si può dire in CSS).
 *   · La lightbox (Radix, `lazy` dentro la galleria) si precarica al primo tocco o fuoco sulla galleria; se il pezzo non si scarica il confine d'errore lascia
 *     la foto principale e la scheda resta. Lo stesso confine regge il pannello della consulenza.
 *  Non verificato qui (nessun browser): disegno a 390/1440 px, sticky, barra nello slot del guscio vero, fuoco, scorrimento (collaudo, V-9, V-10, V-11). */
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FotoShop } from "@/components/shop/FotoShop";
import { BarraAcquisto } from "@/components/shop/guscio/BarreFisse";
import { BloccoAcquisto, useAcquisto } from "@/components/shop/scheda/BloccoAcquisto";
import { CorrelatoScheda } from "@/components/shop/scheda/CorrelatoScheda";
import { DiCosaSiTratta } from "@/components/shop/scheda/DiCosaSiTratta";
import { GalleriaProdotto } from "@/components/shop/scheda/GalleriaProdotto";
import { SezioniScheda1 } from "@/components/shop/scheda/SezioniScheda1";
import { SezioniScheda2 } from "@/components/shop/scheda/SezioniScheda2";
import { PopupUscita } from "@/components/landing/consulenza/PopupUscita";
import { emettiSoloContatore } from "@/lib/tracciamento/api";
import { useCart } from "@/shop/CartContext";
import type { SpedizionePubblica } from "@/shop/cassa/spedizione";
import type { ProdottoPubblico } from "@/shop/cms/modello";
import type { Scheda } from "@/shop/cms/scheda";
import { cardDaPubblico } from "@/shop/cms/vetrina-card";
import type { PrezzoVista } from "@/shop/cms/vetrina-carrello";
import { confermatiDa, mediaDi, slotUsabile, testiDi, type ContenutoShop } from "@/shop/cms/vetrina-contenuto";
import { vociFiducia, type IngressiFiducia } from "@/shop/cms/vetrina-fiducia";
import { ordinaGalleria } from "@/shop/cms/vetrina-galleria";
import { bloccheScheda, popupPuoMontarsi, type Blocco } from "@/shop/cms/vetrina-scheda";
import type { Scelta } from "@/shop/cms/vetrina-varianti";

const PannelloProblemi = lazy(() => import("@/components/landing/consulenza/PannelloProblemi"));

/** Lo slot che `GuscioShop` (T93) mette come ULTIMO figlio, dopo il piè di pagina e fuori da `main`: lì si disegna la barra d'acquisto. */
export const SLOT_BARRA_FISSA = "[data-slot-barra-fissa]";

/** Dove porta il collegamento che prende il posto di «Aggiungi» nella barra (`BarraAcquisto`): la prova controlla che sia lo stesso. */
const HREF_CARRELLO = "/shop/carrello";

/** Un pezzo sotto la zona d'acquisto: sul telefono in fila (40 px), dal computer a tutta larghezza (56 px). `empty:hidden`: un pezzo che non disegna niente non lascia margine. */
const PEZZO = "min-w-0 mt-10 empty:hidden lg:col-span-full lg:mt-14";
/** I pannelli del colore e della confezione con foto: dal computer a sinistra, sotto la galleria (e le miniature), uno per riga. */
const PEZZO_SINISTRA = ["min-w-0 mt-10 empty:hidden lg:col-start-1 lg:row-start-2 lg:mt-10", "min-w-0 mt-10 empty:hidden lg:col-start-1 lg:row-start-3 lg:mt-10"] as const;

export interface PropsPaginaScheda {
  scheda: Scheda;
  tariffa?: SpedizionePubblica | null;
  testi?: ContenutoShop | null;
  cassa?: IngressiFiducia["cassa"];
  anteprima?: boolean;
}

const EURO = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const formatta = (cent: number) => EURO.format(cent / 100);
const prezzoValido = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n > 0;

/** Un pezzo caricato in ritardo che non arriva (rete caduta, pagina aperta durante una pubblicazione) non deve buttare via la scheda. */
export class ConfineErrore extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { guasto: boolean }
> {
  state = { guasto: false };
  static getDerivedStateFromError() {
    return { guasto: true };
  }
  render() {
    return this.state.guasto ? (this.props.fallback ?? null) : this.props.children;
  }
}

/** La scelta di variante tiene solo ciò che il prodotto ha ancora: un'opzione o un valore spariti (dati nuovi, stessa pagina) non restano. */
export function ripulisciScelta(
  prodotto: Pick<ProdottoPubblico, "opzioni">,
  scelta: Scelta | null | undefined,
): Scelta {
  const fuori: Scelta = {};
  for (const o of Array.isArray(prodotto?.opzioni) ? prodotto.opzioni : []) {
    const v = scelta?.[o.nome];
    if (typeof v === "string" && o.valori.some((x) => x.valore === v)) fuori[o.nome] = v;
  }
  return fuori;
}

/** Il prezzo della barra: quello della variante scelta, dal server; senza scelta il «da» del prodotto (la barra aggiunge «Da» se le cifre sono diverse, come la pagina). */
function prezzoBarra(
  prodotto: ProdottoPubblico,
  variante: ProdottoPubblico["varianti"][number] | null,
): PrezzoVista {
  const cent = variante ? variante.prezzoCent : prodotto.prezzoDaCent;
  return prezzoValido(cent) ? { tipo: "cifra", cent } : { tipo: "assente" };
}

/** `key={slug}`: A → B → A non lascia a B la scelta, la striscia «è nel carrello» o il pannello di A. */
export function PaginaScheda(props: PropsPaginaScheda) {
  if (props?.scheda?.tipo !== "cms") return null;
  return (
    <SchedaVista key={props.scheda.prodotto.slug} {...props} prodotto={props.scheda.prodotto} />
  );
}

function SchedaVista({
  prodotto: dato,
  tariffa,
  testi,
  cassa,
  anteprima,
}: PropsPaginaScheda & { prodotto: ProdottoPubblico }) {
  // l'indirizzo con `?anteprima=` vale anche se il server non ha mandato l'elenco dei blocchi nascosti
  const prodotto = anteprima && !dato.anteprima ? { ...dato, anteprima: { nascosti: [] } } : dato;
  const inAnteprima = !!prodotto.anteprima;
  const { count } = useCart();
  const [grezza, setGrezza] = useState<Scelta>({});
  const scelta = ripulisciScelta(prodotto, grezza);
  const acquisto = useAcquisto(prodotto, scelta);
  const [slot, setSlot] = useState<Element | null>(null);
  const precaricata = useRef(false);
  const [pannelloMontato, setPannelloMontato] = useState(false);
  const [pannelloAperto, setPannelloAperto] = useState(false);
  // lo slot lo mette il guscio: si cerca dopo il montaggio (sul server non c'è un documento, e la barra non serve prima)
  useEffect(() => {
    setSlot(document.querySelector(SLOT_BARRA_FISSA));
  }, []);

  const confermati = confermatiDa(testi);
  const testiPagina = testiDi(testi);
  const mediaPagina = mediaDi(testi);
  // `contenuto`: senza, il colore comparirebbe su ogni patch (C-26: solo con foto o video veri)
  const blocchi = bloccheScheda(prodotto, { tariffa, testi: confermati, cassa, contenuto: { testi: testiPagina, media: mediaPagina } });
  const blocco = blocchi.find((b): b is Extract<Blocco, { id: "acquisto" }> => b.id === "acquisto");
  const diCosa = blocchi.find((b): b is Extract<Blocco, { id: "diCosaSiTratta" }> => b.id === "diCosaSiTratta");
  const voci = vociFiducia({ tariffa, testi: confermati, prodotto, cassa });
  const diapositive = ordinaGalleria(prodotto.media, prodotto.tipo);
  const prima = diapositive.find((d) => d.tipo === "foto");
  // foto e video già in galleria: sul telefono il pannello del colore non li ripete
  const escludi = diapositive.flatMap((d) => (d.tipo === "foto" ? [d.src.w480, d.src.w960, d.src.w1600] : [d.video, d.copertina]));
  const whatsapp = !!confermati.assistenza_whatsapp;
  // la colonna destra sta ferma e centrata sulla foto solo se a sinistra non c'è altro: né miniature né pannelli (colore, confezione con una foto)
  const confezioneConFoto = !!(prodotto.media.find((m) => m.slot === "confezione" && m.src?.w480) || slotUsabile(mediaPagina["shop.pacco"], testiPagina["shop.pacco.alt"]));
  // senza foto (un prodotto così non si pubblica: bozza o anteprima) la pagina sta su UNA colonna: niente vuoto a sinistra, niente pezzo che resta sotto a sinistra
  const unaColonna = diapositive.length === 0;
  const aSinistra = diapositive.length > 1 || blocchi.some((b) => b.id === "colore" || (b.id === "confezione" && confezioneConFoto));

  // il pezzo della lightbox si scarica al primo tocco o fuoco sulla galleria: il primo tocco su una foto non aspetta il download
  const precarica = () => {
    if (precaricata.current) return;
    precaricata.current = true;
    void import("@/components/shop/scheda/Lightbox").catch(() => {
      precaricata.current = false; // si riprova al prossimo tocco; se non arriva, ci pensa il confine d'errore
    });
  };
  // SPEC n. 22: solo contatore interno, mai alle piattaforme; in anteprima niente (nessun evento). Punti: quelli di oggi («colore»; «box» per la scheda che non si compra)
  const apriConsulenza = (punto: "colore" | "box") => {
    if (!inAnteprima) emettiSoloContatore("ClickConsulenza", { punto });
    setPannelloMontato(true);
    setPannelloAperto(true);
  };
  // «Aggiungi» dalla barra: il bottone premuto diventa il collegamento «Vai al carrello» e il fuoco cade sul corpo della pagina: lo si riporta lì (V-25).
  // Se il fuoco è altrove (manca una scelta: è andato al selettore) non si tocca.
  const daBarra = () => {
    acquisto.aggiungi();
    queueMicrotask(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      slot?.querySelector<HTMLElement>(`a[href="${HREF_CARRELLO}"]`)?.focus();
    });
  };

  const barra =
    slot && blocco?.acquistabile
      ? createPortal(
          <BarraAcquisto
            nome={prodotto.nome}
            prezzo={prezzoBarra(prodotto, acquisto.variante)}
            conDa={!acquisto.variante && cardDaPubblico(prodotto).prezziDiversi}
            formatta={formatta}
            foto={prodotto.media.find((m) => m.slot === "principale")?.src ?? null}
            esaurito={acquisto.esaurito}
            aggiunto={acquisto.nelCarrello}
            spenta={inAnteprima}
            onAggiungi={daBarra}
          />,
          slot,
        )
      : null;

  const sezioni1 = (b: readonly Blocco[], parte: "media" | "testo") => (
    <SezioniScheda1
      prodotto={prodotto}
      blocchi={b}
      testi={testiPagina}
      media={mediaPagina}
      parte={parte}
      whatsapp={whatsapp}
      escludi={escludi}
      onConsulenza={() => apriConsulenza("colore")}
    />
  );
  // I pezzi, nell'ordine dei blocchi (C-21). Ogni pezzo riceve SOLO i suoi blocchi; la confezione e la scheda tecnica si portano dietro l'una l'altra: la riga
  // «Ingredienti» della cura passa dalla scheda tecnica al contenuto (la regola è di `SezioniScheda1`, che li guarda insieme).
  const tecnica = blocchi.filter((b) => b.id === "confezione" || b.id === "schedaTecnica");
  const pezzi = blocchi.flatMap((b) => {
    switch (b.id) {
      case "colore":
        return [<div key={b.id} className={unaColonna ? PEZZO : PEZZO_SINISTRA[0]}>{sezioni1([b], "media")}</div>];
      case "confezione":
        return [<div key={b.id} className={confezioneConFoto && !unaColonna ? PEZZO_SINISTRA[1] : PEZZO}>{sezioni1(tecnica, "media")}</div>];
      case "comeSiUsa":
      case "avvertenze":
        return [<div key={b.id} className={PEZZO}>{sezioni1([b], "testo")}</div>];
      case "schedaTecnica":
        return [<div key={b.id} className={PEZZO}>{sezioni1(tecnica, "testo")}</div>];
      case "faq":
      case "descrizioneCompleta":
      case "box":
        return [<div key={b.id} className={PEZZO}><SezioniScheda2 prodotto={prodotto} blocchi={[b]} /></div>];
      case "tiServeAnche":
        return [<div key={b.id} className={PEZZO}><CorrelatoScheda correlato={b.correlato} /></div>];
      default:
        return [];
    }
  });

  return (
    // i titoli delle sezioni (h2) hanno tutti la stessa misura nei loro file: `text-xl md:text-2xl` (T102 A12)
    <div className="mx-auto w-full max-w-7xl px-4 pb-14 min-[360px]:px-6 lg:px-10 lg:pb-20 lg:pt-10">
      <div className={unaColonna ? "grid grid-cols-1" : "grid grid-cols-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:items-start lg:gap-x-16"}>
        {/* sul telefono la foto è a tutta larghezza (esce dai margini della pagina), da 640 la galleria si centra da sé (560, poi 600); senza foto non c'è */}
        {!unaColonna && (
          <div
            className="-mx-4 min-w-0 min-[360px]:-mx-6 sm:mx-0 lg:col-start-1 lg:row-start-1"
            onPointerDownCapture={precarica}
            onFocusCapture={precarica}
          >
            <ConfineErrore
              fallback={prima && <FotoShop foto={prima.src} alt={prima.alt} uso="galleria" prima />}
            >
              <GalleriaProdotto diapositive={diapositive} />
            </ConfineErrore>
          </div>
        )}
        {/* la colonna d'acquisto: ferma e centrata sulla foto (scheda povera), oppure in vista scorrendo con schermo alto almeno 760 px; tutta insieme, «Di cosa si tratta» compreso.
            `lg:[&>:first-child]:static`: il blocco d'acquisto ha un suo `lg:sticky` (T4) che qui, dentro la colonna, lo farebbe scivolare sopra «Di cosa si tratta». */}
        <div
          className={`min-w-0 sm:mx-auto sm:w-full sm:max-w-[560px] lg:[&>:first-child]:static ${
            unaColonna
              ? ""
              : `lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mx-0 lg:max-w-none ${aSinistra ? "lg:top-24 lg:self-start [@media(min-height:760px)]:lg:sticky" : "lg:self-center"}`
          }`}
        >
          {blocco && (
            <BloccoAcquisto
              prodotto={prodotto}
              blocco={blocco}
              scelta={scelta}
              onScegli={setGrezza}
              acquisto={acquisto}
              voci={voci}
              testi={confermati}
              formatta={formatta}
              tariffa={tariffa}
              onConsulenza={() => apriConsulenza("box")}
            />
          )}
          {diCosa && (
            <div data-di-cosa-si-tratta className="mt-6 border-t border-ink/10 pt-6 lg:mt-8 lg:pt-8">
              <DiCosaSiTratta resto={diCosa.resto} perChi={diCosa.perChi} />
            </div>
          )}
        </div>
        {pezzi}
      </div>
      {pannelloMontato && (
        <ConfineErrore>
          <Suspense fallback={null}>
            <PannelloProblemi
              aperto={pannelloAperto}
              onApertoChange={setPannelloAperto}
              provenienza="stock"
              punto="pannello"
              prodotto={prodotto.nome}
            />
          </Suspense>
        </ConfineErrore>
      )}
      {!inAnteprima && popupPuoMontarsi(prodotto, count === 0) && (
        <PopupUscita aspetto="shop" prodotto={prodotto.nome} />
      )}
      {barra}
    </div>
  );
}
