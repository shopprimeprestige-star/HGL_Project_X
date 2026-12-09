/** ── SezioniScheda2 · VETRINA V1 · T88b, E18 T6a ──────────────────────────────
 *  Le sezioni in fondo alla scheda: domande frequenti, «Descrizione completa», box «Non è il prodotto giusto per te?», «Ti serve anche».
 *  Cosa disegnare e in che ordine lo decide `bloccheScheda` (T78): qui si riceve l'elenco dei blocchi e si disegnano SOLO i propri
 *  (`faq`, `descrizioneCompleta`, `box`, `tiServeAnche`); gli altri sono di altri componenti e qui si saltano. Disegna nell'ordine in cui riceve i
 *  blocchi: la pagina può darli tutti insieme o un pezzo alla volta (le sezioni di `SezioniScheda1` stanno in mezzo). Un elenco assente o sbagliato
 *  non disegna niente, senza lanciare.
 *  · FAQ e «Descrizione completa»: righe da accordion (riga da 56 px, titolo 18/600, freccia 20 px che gira in 200 ms, filo sopra e sotto). La prima
 *    domanda parte aperta, la descrizione chiusa; il contenuto chiuso resta nel disegno (`hidden`). Una domanda senza testo, o non ancora pronta
 *    (segnaposto, testo provvisorio del CRM), non si mostra; se non ne resta nessuna non c'è nemmeno il titolo.
 *  · Box: quello della landing con `variante="chiara"` (card chiara con bordo, bottone di contorno); il blocco `box` c'è solo su una patch in vendita.
 *  · «Ti serve anche»: `TiServeAnche` (T85), che da `correlato` (SKU e «si compra con un clic», T88b, `pubblico.ts`) fa da sé la card.
 *    L'evento di aggiunta e il carrello sono della card: qui non si emette né si tocca niente.
 *  · «Cosa contiene» del kit (blocco `confezione`) è di `SezioniScheda1` (T88a): qui il blocco `confezione` non produce niente.
 *  · Sotto la piega: `content-visibility:auto`, così il browser non disegna ciò che non si vede ancora.
 *  Nessuna sezione recensioni (non esistono in questa commessa). Le parole stanno in `testi-shop.ts`. */
import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { BoxProdottoGiusto } from "@/components/landing/consulenza/BoxProdottoGiusto";
import { TiServeAnche } from "@/components/shop/TiServeAnche";
import { TESTI_SHOP } from "@/landing/testi-shop";
import type { ProdottoPubblico } from "@/shop/cms/modello";
import { eInvisibleDerm } from "@/shop/cms/pubblico";
import { testoPronto, type Blocco } from "@/shop/cms/vetrina-scheda";

/** Sotto la piega: il browser salta il disegno finché la sezione è lontana; 480 px è la misura di riserva (nessun salto allo scorrere).
 *  `content-visibility:auto` ritaglia ciò che esce dal contenitore: i 4 px di spazio (`p-1`, compensati da `-m-1`) lasciano vedere l'anello del fuoco. */
const SOTTO_LA_PIEGA = "-m-1 p-1 [content-visibility:auto] [contain-intrinsic-size:auto_480px]";
const CLASSI_TITOLO = "text-xl font-bold tracking-tight text-[#0A1430] md:text-2xl";
/** Il filo sottile sopra e sotto l'elenco di righe (sopra ogni riga, sotto l'ultima). */
const FILO = "border-[#0A1430]/15";

/** Una riga da accordion: titolo dentro un titolo (H2 o H3) con un solo bottone, riga alta almeno 56 px, freccia che gira (ferma con movimento ridotto).
 *  Il pannello chiuso resta nel disegno (`hidden`) e si apre con il bottone. L'anello del fuoco è quello dello shop: 2 px, scarto 2, azzurro. */
export function RigaAccordion({ titolo, livello, aperta = false, children }: { titolo: string; livello: 2 | 3; aperta?: boolean; children: ReactNode }) {
  const id = useId();
  const [aperto, setAperto] = useState(aperta);
  const Titolo = livello === 2 ? "h2" : "h3";
  return (
    <div className={`border-t ${FILO}`}>
      <Titolo className="text-lg font-semibold leading-snug text-[#0A1430]">
        <button
          type="button"
          aria-expanded={aperto}
          aria-controls={id}
          onClick={() => setAperto(!aperto)}
          className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006CC4]"
        >
          <span>{titolo}</span>
          <ChevronDown aria-hidden="true" className={`h-5 w-5 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${aperto ? "rotate-180" : ""}`} />
        </button>
      </Titolo>
      <div id={id} hidden={!aperto} className="whitespace-pre-line pb-4 text-base leading-relaxed text-ink-muted">
        {children}
      </div>
    </div>
  );
}

function Faq({ faq }: { faq: ProdottoPubblico["faq"] }) {
  const id = useId();
  const voci = (Array.isArray(faq) ? faq : []).filter((f) => testoPronto(f?.d) && testoPronto(f?.r));
  if (voci.length === 0) return null;
  return (
    <section aria-labelledby={id} className={`flex flex-col gap-3 ${SOTTO_LA_PIEGA}`}>
      <h2 id={id} className={CLASSI_TITOLO}>
        {TESTI_SHOP.scheda.faq}
      </h2>
      <div className={`border-b ${FILO}`}>
        {voci.map((f, i) => (
          <RigaAccordion key={i} titolo={f.d} livello={3} aperta={i === 0}>
            {f.r}
          </RigaAccordion>
        ))}
      </div>
    </section>
  );
}

export function SezioniScheda2({
  prodotto,
  blocchi,
}: {
  prodotto: ProdottoPubblico;
  blocchi: readonly Blocco[] | null | undefined;
}) {
  const elenco = Array.isArray(blocchi) ? blocchi : [];
  const sezioni = elenco.flatMap((b, i) => {
    switch (b?.id) {
      case "faq":
        return [<Faq key={i} faq={prodotto.faq} />];
      case "descrizioneCompleta":
        // il testo lo decide `bloccheScheda`; qui un secondo controllo, perché un blocco passato a mano non porti un testo vuoto o non pronto
        if (!testoPronto(b.testo)) return [];
        return [
          <div key={i} className={SOTTO_LA_PIEGA}>
            <div className={`border-b ${FILO}`}>
              <RigaAccordion titolo={TESTI_SHOP.schedaNuova.descrizioneCompleta} livello={2}>
                {b.testo}
              </RigaAccordion>
            </div>
          </div>,
        ];
      case "box":
        return [
          <div key={i} className={SOTTO_LA_PIEGA}>
            <BoxProdottoGiusto prodotto={prodotto.nome} variante="chiara" />
          </div>,
        ];
      case "tiServeAnche": {
        // secondo cancello (il primo è di `bloccheScheda`): senza prezzo e per Invisible Derm la card non c'è, e nemmeno il suo contenitore
        const c = b.correlato;
        if (!c || c.prezzoDaCent === null || eInvisibleDerm(c.nome, c.slug)) return [];
        return [
          <div key={i} className={SOTTO_LA_PIEGA}>
            <TiServeAnche correlato={c} />
          </div>,
        ];
      }
      default:
        return [];
    }
  });
  if (sezioni.length === 0) return null;
  return <div className="flex flex-col gap-8 sm:gap-10">{sezioni}</div>;
}

export default SezioniScheda2;
