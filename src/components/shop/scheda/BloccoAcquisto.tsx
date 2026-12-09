/** ── BloccoAcquisto · VETRINA V1 · T87b · rifatto per la scheda nuova (E18 · T4) ───────────────────────────────────────────
 *  Il blocco d'acquisto della scheda (SPEC C-9…C-18): testata, apertura, prezzo, scelta della variante, «Aggiungi al carrello», conferma, fiducia.
 *  Due pezzi, perché la barra d'acquisto (T84a) deve fare LO STESSO gesto e leggere LO STESSO stato:
 *   · `useAcquisto(prodotto, scelta)`: il gesto (messaggio e fuoco alla scelta mancante, carrello, evento, «Aggiunto» per 2 s). La pagina lo
 *     chiama una volta e dà il risultato al blocco e alla barra (`onAggiungi={acquisto.aggiungi}`, `aggiunto`, `esaurito`).
 *  · `BloccoAcquisto`: il disegno. Non ha stato suo: la scelta (`scelta`, `onScegli`) e il gesto (`acquisto`) li tiene la pagina.
 *  Regole (SPEC, V1-S3, V1-S4, E18):
 *   · il bottone si spegne SOLO per «Esaurito»; senza scelta resta acceso e il clic porta il fuoco alla scelta mancante (`fuocoSullaScelta`);
 *   · mai una riga nel carrello senza SKU: scelta mancante, combinazione che non esiste, variante esaurita, anteprima, Invisible Derm, prezzo non valido;
 *   · nessuna variante preselezionata (la scelta parte vuota, ed è della pagina); con UNA sola variante non c'è niente da scegliere (`sceltaEffettiva`);
 *   · anteprima (bozza vista con la chiave, D94): stesso disegno della scheda vera, con il bottone disegnato SPENTO al suo posto (`aria-disabled`, nessun
 *     gestore) e sotto «Anteprima: il bottone è spento.»: il titolare giudica anche il bottone, ma niente si compra;
 *   · `ATTRIBUTO_BOTTONE` (T1) sta sul SOLO bottone, anche spento: la barra d'acquisto segue il bottone. `ATTRIBUTO_BLOCCO` resta del carrello;
 *   · il prezzo viene dal prodotto del server (variante scelta, o «Da …» se le varianti costano cifre diverse): mai dal carrello o dalla memoria del browser;
 *   · dopo l'aggiunta: «Aggiunto» per 2 s, poi di nuovo «Aggiungi al carrello» (il timer CAMBIA uno stato: T105). Telefono: il bottone diventa di
 *     CONTORNO, la striscia è di solo testo e il passo dopo sta nella barra; computer: bottone pieno e striscia con «Vai al carrello» (un solo pieno per
 *     schermo). Nessun avviso a comparsa, nessuna scorciatoia di acquisto immediato; un annuncio per chi non vede;
 *   · non acquistabile (Invisible Derm): testata, apertura, UN bottone blu «Consulenza gratuita» (se la pagina dà `onConsulenza`), «Hair Genius Labs · studio a Roma».
 *  Cosa decide e cosa no: la logica sta in `vetrina-varianti.ts`, `vetrina-scheda.ts`, `vetrina-eventi.ts`, `vetrina-interazioni.ts`, `vetrina-apertura.ts`,
 *  `vetrina-venduto-da.ts`; qui si collega e si disegna. Le parole stanno in `testi-shop.ts`. Lo monta `PaginaScheda`: il layout (colonna, sticky) è suo.
 *  shortcut: nessuna attesa né errore da raccontare («Aggiungiamo…», «Non siamo riusciti ad aggiungerlo», «non è più disponibile»): il carrello aggiunge in
 *  modo sincrono e nessun dato dice che il prodotto è sparito; quando l'aggiunta passerà da un server, qui nascono i tre stati. */
import { useEffect, useRef, useState, type RefObject } from "react";
import { Check } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { ATTRIBUTO_BOTTONE } from "@/components/shop/guscio/attributo-barra";
import { FiduciaScheda } from "@/components/shop/scheda/FiduciaScheda";
import {
  fuocoSullaScelta,
  SelettoreVariante,
  type Mancante,
} from "@/components/shop/scheda/SelettoreVariante";
import { TESTI_PROVVISORI, TESTI_SHOP, riempi } from "@/landing/testi-shop";
import { emettiEvento } from "@/lib/tracciamento/api";
import { useCart } from "@/shop/CartContext";
import type { ProdottoPubblico } from "@/shop/cms/modello";
import { cardDaPubblico, badgeProntaConsegna } from "@/shop/cms/vetrina-card";
import { hrefCategoria } from "@/shop/cms/vetrina-carrello";
import { testoApertura } from "@/shop/cms/vetrina-apertura";
import { eventoAggiungi } from "@/shop/cms/vetrina-eventi";
import { DURATA_AGGIUNTO_MS, statoAggiunta } from "@/shop/cms/vetrina-interazioni";
import type { Blocco } from "@/shop/cms/vetrina-scheda";
import type { VoceFiducia } from "@/shop/cms/vetrina-fiducia";
import {
  messaggioMancante,
  sceltaEffettiva,
  statoBottone,
  varianteScelta,
  type Scelta,
} from "@/shop/cms/vetrina-varianti";
import { accorciaNome, testoSpedizione, testoWhatsapp } from "@/shop/cms/vetrina-venduto-da";

type Variante = ProdottoPubblico["varianti"][number];

/** Cosa dice la frase accanto al bottone: la variante scelta è esaurita, oppure la scelta fatta non si può comprare (nessuna variante, o il gruppo non c'è). */
export type FraseBottone = "esaurita" | "nonDisponibile";

/** Ciò che il gesto dà a chi disegna (il blocco) e a chi ha lo stesso bottone (la barra d'acquisto). */
export interface Acquisto {
  /** Il clic su «Aggiungi al carrello»: aggiunge, oppure porta il fuoco alla scelta mancante. Mai una riga senza SKU. */
  aggiungi: () => void;
  /** La variante scelta (`varianteScelta` di T78), o `null` se manca una scelta o la combinazione non esiste. */
  variante: Variante | null;
  /** Solo questo spegne il bottone: variante scelta esaurita, o prodotto tutto esaurito (`statoBottone` di T78). */
  esaurito: boolean;
  /** «Aggiunto» sul bottone: i 2 secondi di `statoAggiunta` (T105). */
  aggiunto: boolean;
  /** La striscia «{nome} è nel carrello»: dopo l'aggiunta, per QUESTO prodotto, finché non si cambia pagina. */
  nelCarrello: boolean;
  /** La scelta mancante dopo un clic (per `SelettoreVariante`): quale gruppo mostra «Scegli …». */
  mancante: Mancante | null;
  frase: FraseBottone | null;
  /** Va data al `ref` del selettore: da qui `fuocoSullaScelta` trova il gruppo. */
  selettoreRef: RefObject<HTMLDivElement | null>;
}

/** Il clic senza aver finito la scelta: su quale prodotto, quale opzione mancava, se il fuoco non ha trovato il gruppo, e la scelta di allora. */
interface Tentativo {
  slug: string;
  opzione: string | null;
  senzaGruppo: boolean;
  chiave: string;
}

const prezzoValido = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n > 0;
const chiaveDi = (scelta: Scelta) => JSON.stringify(Object.entries(scelta ?? {}).sort());

export function useAcquisto(prodotto: ProdottoPubblico, sceltaPagina: Scelta): Acquisto {
  const { add } = useCart();
  const [aggiunta, setAggiunta] = useState<{ slug: string; il: number | null } | null>(null);
  const [tentativo, setTentativo] = useState<Tentativo | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selettoreRef = useRef<HTMLDivElement>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  // con una sola variante non c'è niente da scegliere (C-15); con più varianti la scelta è quella del cliente, mai riempita (nessuna preselezione)
  const scelta = sceltaEffettiva(prodotto, sceltaPagina);
  const vendibile = prodotto.acquistabile === true && !prodotto.anteprima;
  const variante = varianteScelta(prodotto, scelta);
  const manca = messaggioMancante(prodotto.opzioni, scelta);
  const esaurito = statoBottone(variante, prodotto.varianti) === "esaurito";
  const chiave = chiaveDi(scelta);

  // il messaggio resta finché manca QUELLA scelta (non salta alla prossima senza un nuovo clic)
  const tentato = tentativo?.slug === prodotto.slug ? tentativo : null; // un clic su un altro prodotto non parla di questo
  const mancante =
    tentato?.opzione && !tentato.senzaGruppo && manca?.opzione === tentato.opzione ? manca : null;
  const nonDisponibile =
    !!tentato &&
    (tentato.senzaGruppo
      ? manca?.opzione === tentato.opzione
      : tentato.opzione === null && tentato.chiave === chiave && !manca);
  // «provane un'altra» ha senso solo se un'altra c'è: con una sola variante esaurita parla il bottone («Esaurito»)
  const frase: FraseBottone | null = nonDisponibile
    ? "nonDisponibile"
    : variante && !variante.disponibile && prodotto.varianti.length > 1
      ? "esaurita"
      : null;

  const aggiungi = () => {
    if (!vendibile || esaurito) return;
    if (manca) {
      // shortcut: se il fuoco non trova il gruppo (opzione senza valori disegnati) la frase accanto al bottone dice «scelta non disponibile»;
      // quando ogni opzione avrà per forza dei valori il ramo si può togliere.
      setTentativo({
        slug: prodotto.slug,
        opzione: manca.opzione,
        senzaGruppo: !fuocoSullaScelta(selettoreRef.current, manca.opzione),
        chiave,
      });
      return;
    }
    // senza SKU (combinazione che non esiste) o senza un prezzo valido del server: mai una riga nel carrello
    if (!variante || !prezzoValido(variante.prezzoCent)) {
      setTentativo({ slug: prodotto.slug, opzione: null, senzaGruppo: false, chiave });
      return;
    }
    add({ id: variante.sku }, 1, undefined, {
      sku: variante.sku,
      snap: {
        nome: prodotto.nome,
        slug: prodotto.slug,
        prezzoCent: variante.prezzoCent,
        foto: prodotto.media.find((m) => m.slot === "principale")?.src ?? null,
        varianteNome: Object.keys(variante.opzioni).length ? variante.nome : null,
      },
    });
    const evento = eventoAggiungi(prodotto, variante.sku, 1);
    if (evento) emettiEvento(evento.nome, evento.dati);
    setAggiunta({ slug: prodotto.slug, il: Date.now() });
    // il timer CAMBIA lo stato (T105): rileggere soltanto l'ora potrebbe lasciare «Aggiunto» se scatta 1 ms prima
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setAggiunta((a) => a && { ...a, il: null }),
      DURATA_AGGIUNTO_MS,
    );
  };

  const questo = aggiunta?.slug === prodotto.slug;
  return {
    aggiungi,
    variante,
    esaurito,
    aggiunto: questo && statoAggiunta(aggiunta.il, Date.now()) === "aggiunto",
    nelCarrello: questo,
    mancante,
    frase,
    selettoreRef,
  };
}

type BloccoAcquistoDati = Extract<Blocco, { id: "acquisto" }>;

interface Props {
  prodotto: ProdottoPubblico;
  /** Il blocco `acquisto` di `bloccheScheda` (T78): se si compra e se la riga «Spedizione» si disegna. */
  blocco: BloccoAcquistoDati;
  scelta: Scelta;
  onScegli: (scelta: Scelta) => void;
  acquisto: Acquisto;
  /** Le voci di fiducia VERE (`vociFiducia`, T76): da qui la riga «Spedizione», le voci sotto «Venduto da…» e il testo WhatsApp sotto i campioni. */
  voci: readonly VoceFiducia[];
  /** I testi confermati dal titolare: servono solo alla pillola «Pronta consegna» (`badgeProntaConsegna`). */
  testi?: Parameters<typeof badgeProntaConsegna>[0];
  /** Centesimi → «289,00 €»: lo stesso formattatore della pagina e delle barre. */
  formatta: (cent: number) => string;
  /** La tariffa di spedizione: a costo zero la riga dice «Spedizione: gratuita.». Senza, la riga è la voce di `vociFiducia` com'è. */
  tariffa?: { stato?: string; costoCent?: number | null } | null;
  /** Apre la consulenza esistente (la pagina la passa e conta il clic come oggi): serve solo al prodotto non acquistabile. Senza, niente bottone. */
  onConsulenza?: () => void;
}

// Il ritmo di C-10 sta nei margini dei pezzi (nessun `gap` sulla radice: i pezzi che mancano non lasciano spazi fantasma).
const APERTURA = "mt-3 text-base leading-6 text-ink-muted lg:text-lg lg:leading-7";
const BOTTONE = "shop-anello flex h-14 w-full items-center justify-center gap-2 rounded-md px-6 text-base leading-6 font-semibold transition-colors";
// spento (Esaurito, anteprima): fondo bianco, testo #5C646F, bordo 2 px #7C8695 (3,6:1: il vecchio bordo dava 2,6:1)
const SPENTO = "border-2 border-[#7C8695] bg-white text-[#5C646F]";
const PIENO = "bg-[#0A1430] text-white hover:bg-[#1B2A4E]";
// telefono, dopo l'aggiunta: di contorno, perché il passo dopo è il «Vai al carrello» pieno della barra (un solo pieno per schermo)
const PIENO_COL_CONTORNO_TELEFONO = `${PIENO} max-lg:border-2 max-lg:border-[#0A1430] max-lg:bg-white max-lg:text-[#0A1430] max-lg:hover:bg-white`;

export function BloccoAcquisto({
  prodotto,
  blocco,
  scelta,
  onScegli,
  acquisto,
  voci,
  testi,
  formatta,
  tariffa,
  onConsulenza,
}: Props) {
  const t = TESTI_SHOP.scheda;
  const n = TESTI_SHOP.schedaNuova;
  const categoria = prodotto.categorie?.[0];
  const nomeCategoria = categoria?.nome?.trim();
  const { variante, esaurito, aggiunto, nelCarrello } = acquisto;

  // categoria = il «torna indietro» (area 44, freccina); senza categoria niente riga e il nome sale
  const testata = (
    <>
      {nomeCategoria && (
        <Link
          to={hrefCategoria(categoria)}
          className="shop-anello mt-2 inline-flex min-h-11 items-center gap-1 self-start text-sm leading-5 font-semibold tracking-wide text-ink-muted uppercase"
        >
          <ChevronLeft aria-hidden className="size-4 shrink-0" />
          {nomeCategoria}
        </Link>
      )}
      <h1
        className={`${nomeCategoria ? "" : "mt-5"} min-w-0 text-balance break-words text-[26px]/[30px] font-bold text-[#0A1430] lg:text-[36px]/[41px]`}
      >
        {prodotto.nome}
      </h1>
    </>
  );
  // sticky sul computer: `lg:self-start` perché in una griglia non si stiri (il layout vero lo decide la pagina)
  const radice = "flex flex-col lg:sticky lg:top-24 lg:self-start";

  // Invisible Derm e simili: nessun prezzo, spedizione o scelta; si parte dalla consulenza (l'unico blu pieno della scheda)
  if (!blocco.acquistabile)
    return (
      <div className={radice}>
        {testata}
        <p className={APERTURA}>{n.nonAcquistabileApertura}</p>
        {onConsulenza && (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={onConsulenza}
            className={`${BOTTONE} mt-5 bg-brand-scuro text-white hover:brightness-110`}
          >
            {TESTI_SHOP.header.consulenza}
          </button>
        )}
        <FiduciaScheda className="mt-4" voci={voci} acquistabile={false} />
      </div>
    );

  // il testo di apertura: la riga di presentazione, o la prima frase della descrizione breve (C-12); il resto è di «Di cosa si tratta»
  const { apertura } = testoApertura({
    rigaPresentazione: prodotto.rigaPresentazione,
    descrizioneBreve: prodotto.descrizioneBreve,
    perChi: prodotto.perChi,
  });

  // il prezzo viene dai dati del server: la variante scelta, o il «da» del prodotto (con «Da …» se le varianti costano cifre diverse)
  const card = cardDaPubblico(prodotto);
  const cent = variante ? variante.prezzoCent : prodotto.prezzoDaCent;
  const prezzo = prezzoValido(cent) ? formatta(cent) : null;
  const conDa = !variante && card.prezziDiversi;

  // anteprima (bozza vista con la chiave, D94): si vede com'è, tutta, ma non si vende: il bottone è disegnato spento al suo posto
  const anteprima = !!prodotto.anteprima;

  const spedizione = blocco.rigaSpedizione
    ? testoSpedizione(voci.find((v) => v.id === "spedizione")?.testo, tariffa)
    : null;
  const pronta = badgeProntaConsegna(
    testi,
    variante ? variante.disponibile : prodotto.varianti.some((v) => v.disponibile),
  );
  const tuttoEsaurito = !prodotto.varianti.some((v) => v.disponibile);

  return (
    <div className={radice}>
      {testata}
      {apertura && <p className={APERTURA}>{apertura}</p>}
      {prezzo && (
        <p className="mt-5 flex flex-wrap items-baseline gap-x-2">
          <span className="text-[22px]/[28px] font-semibold tabular-nums text-[#0A1430] lg:text-[26px]/[32px]">
            {conDa ? riempi(TESTI_PROVVISORI.card.da, { prezzo }) : prezzo}
          </span>
          <span className="text-sm leading-5 text-ink-muted">{TESTI_SHOP.carrello.ivaInclusa}</span>
        </p>
      )}
      {spedizione && <p className="mt-1 text-sm leading-5 text-ink-muted">{spedizione}</p>}
      {pronta && (
        <span className="mt-3 self-start rounded-full border border-ink/15 bg-white px-2.5 py-1 text-sm leading-5 font-semibold text-[#0A1430]">
          {pronta}
        </span>
      )}
      <SelettoreVariante
        prodotto={prodotto}
        scelta={scelta}
        onScegli={onScegli}
        mancante={acquisto.mancante}
        whatsapp={prodotto.tipo === "patch" ? testoWhatsapp(voci) : null}
        ref={acquisto.selettoreRef}
      />
      {anteprima ? (
        <>
          <button type="button" aria-disabled="true" {...ATTRIBUTO_BOTTONE} className={`${BOTTONE} mt-5 ${SPENTO}`}>
            {t.aggiungi}
          </button>
          <p className="mt-3 text-sm leading-5 text-ink-muted">{n.anteprimaBottoneSpento}</p>
        </>
      ) : (
        <button
          type="button"
          {...ATTRIBUTO_BOTTONE}
          onClick={acquisto.aggiungi}
          disabled={esaurito}
          className={`${BOTTONE} mt-5 ${esaurito ? `cursor-not-allowed ${SPENTO}` : nelCarrello ? PIENO_COL_CONTORNO_TELEFONO : PIENO}`}
        >
          {esaurito ? (
            t.esaurito
          ) : aggiunto ? (
            <>
              <Check aria-hidden className="shop-pop h-5 w-5" />
              {t.aggiunto}
            </>
          ) : (
            t.aggiungi
          )}
        </button>
      )}
      {/* Prodotto tutto esaurito: il bottone è spento e la pagina non resta senza uscita (testo del documento: «Continua a guardare»; verso la categoria del prodotto, o lo shop) */}
      {tuttoEsaurito && (
        <Link
          to={hrefCategoria(categoria)}
          className="shop-anello mt-3 inline-flex min-h-11 items-center self-start font-semibold text-[#0A1430] underline underline-offset-4"
        >
          {TESTI_SHOP.carrello.continua}
        </Link>
      )}
      {/* Le zone ci sono sempre, anche vuote: una regione `aria-live` o `status` che nasce con il testo dentro non viene letta. */}
      <div aria-live="polite">
        {acquisto.frase && (
          <p className="mt-3 text-sm leading-5 text-ink-muted">
            {acquisto.frase === "esaurita"
              ? TESTI_PROVVISORI.scheda.sceltaEsaurita
              : n.combinazioneNonEsiste}
          </p>
        )}
      </div>
      <div role="status" className="sr-only">
        {aggiunto && riempi(n.annuncioAggiunto, { nome: prodotto.nome })}
      </div>
      {nelCarrello && (
        <p className="mt-3 flex items-center justify-between gap-3 flex-wrap min-h-12 rounded-md border border-ink/10 bg-white px-4 text-sm leading-5 text-[#0A1430] max-lg:min-h-0 max-lg:border-0 max-lg:bg-transparent max-lg:px-0">
          <span className="min-w-0 grow basis-28 py-2">
            <span className="lg:hidden">{riempi(n.strisciaTelefono, { nome: prodotto.nome })}</span>
            <span className="max-lg:hidden">{riempi(t.nelCarrello, { nome: accorciaNome(prodotto.nome) })}</span>
          </span>
          <Link
            to="/shop/carrello"
            className="shop-anello inline-flex min-h-11 shrink-0 items-center font-semibold underline underline-offset-4 max-lg:hidden"
          >
            {t.vaiAlCarrello}
          </Link>
        </p>
      )}
      {/* La spedizione, quando c'è, sta già sotto il prezzo (la decide `blocco`): nella riga di fiducia non si ripete mai. */}
      <FiduciaScheda className="mt-4" voci={voci} />
    </div>
  );
}
