/** ── Lightbox · VETRINA V1 · T86 · E18 T3 ────────────────────────────────────────────────────────────────────
 *  La foto a tutto schermo (SPEC §4.5.4 n. 1; E18 C-6): fondo #EFF2F5 (LO STESSO del riquadro della foto, così la fusione `multiply` della foto isolata
 *  continua a funzionare: un fondo scuro la romperebbe), foto intera al massimo 92 % × 86 % dello schermo, contatore, frecce e chiusura da 44 px
 *  (notte su bianco). Radix Dialog (D82): il fuoco resta dentro, Esc chiude, i lettori di schermo la annunciano come finestra. Il file si scarica
 *  solo al primo tocco su una foto (`lazy` in `GalleriaProdotto`), così Radix non pesa sulla prima pagina; per questo l'esportazione di default.
 *  · Senza stato proprio: l'indice e la chiusura sono della galleria (riduttore `lightbox` di T105); qui frecce, Inizio e Fine passano di foto
 *    con `comandoDaTasto` e si fermano ai bordi. Una foto sola = solo la X (`controlliGalleria`).
 *  · Lo zoom con le dita è del browser: `touch-action: pinch-zoom` e nessun codice (D82). Perciò il passaggio fra le foto sul telefono sta nelle frecce.
 *    shortcut: il tetto di 3× del documento lo dà il browser (di solito di più, e in nessun caso meno), non un limite nostro; cambiarlo con `zoom-passi`
 *    solo se il collaudo su telefono vero lo chiede.
 *  · La foto di scena (scala, foto 2-5) è «scena»: nessuna fusione. Alla chiusura Radix NON sposta il fuoco: si chiama `onRendiFuoco` e la galleria
 *    lo rimette sulla diapositiva giusta. */
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { FotoShop } from "@/components/shop/FotoShop";
import { TESTI_PROVVISORI, TESTI_SHOP, riempi } from "@/landing/testi-shop";
import type { Diapositiva } from "@/shop/cms/vetrina-galleria";
import { trattamentoPerSlot } from "@/shop/cms/vetrina-foto";
import { comandoDaTasto, controlliGalleria, stepGalleria, type ComandoGalleria } from "@/shop/cms/vetrina-interazioni";

const G = TESTI_PROVVISORI.galleria;
const CHIUDI = TESTI_SHOP.schedaNuova.chiudiIngrandimento;

/** Tondo da 44 px, notte su bianco, bordo sottile, nessuna ombra (come le frecce della galleria). `aria-disabled` e non `disabled`: al bordo il fuoco non si perde. */
const CLASSI_BOTTONE =
  "shop-anello inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/15 bg-white text-[#0A1430] transition-colors hover:bg-ink/5 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-white";

export interface LightboxProps {
  aperto: boolean;
  /** Radix chiede di cambiare lo stato (X, Esc). */
  onApertoChange: (aperto: boolean) => void;
  /** Le sole foto (il video ha il suo bottone nella galleria). */
  foto: readonly Extract<Diapositiva, { tipo: "foto" }>[] | null | undefined;
  /** La foto mostrata; fuori campo si porta dentro. */
  indice: number;
  onVai: (comando: ComandoGalleria) => void;
  /** La finestra si è chiusa: la galleria rimette il fuoco sulla diapositiva giusta. */
  onRendiFuoco: () => void;
}

export function Lightbox({ aperto, onApertoChange, foto, indice, onVai, onRendiFuoco }: LightboxProps) {
  const lista = Array.isArray(foto) ? foto : [];
  if (lista.length === 0) return null;
  const attiva = stepGalleria({ indice, totale: lista.length }, { vai: indice }).indice;
  const { mostra, haPrecedente, haSuccessivo } = controlliGalleria({ indice: attiva, totale: lista.length });
  const questa = lista[attiva];

  return (
    <Dialog.Root open={aperto} onOpenChange={onApertoChange}>
      <Dialog.Portal>
        <Dialog.Content
          // niente descrizione: il titolo basta (e Radix non protesta)
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            onRendiFuoco();
          }}
          onKeyDown={(e) => {
            const comando = mostra ? comandoDaTasto(e.key) : null;
            if (!comando) return;
            e.preventDefault();
            onVai(comando);
          }}
          className="shop-dissolvi fixed inset-0 z-[55] flex flex-col bg-[#EFF2F5] text-[#0A1430] focus:outline-none"
        >
          <Dialog.Title className="sr-only">{G.titoloLightbox}</Dialog.Title>
          {mostra && (
            <p role="status" className="absolute left-4 top-3 flex h-11 items-center text-sm font-medium tabular-nums min-[360px]:left-6">
              <span className="sr-only">{riempi(G.numero, { n: attiva + 1, m: lista.length })}</span>
              <span aria-hidden="true">{riempi(G.contatore, { n: attiva + 1, m: lista.length })}</span>
            </p>
          )}
          <Dialog.Close aria-label={CHIUDI} className={`${CLASSI_BOTTONE} absolute right-4 top-3 min-[360px]:right-6`}>
            <X aria-hidden="true" className="h-6 w-6" />
          </Dialog.Close>

          {/* Il posto della foto: sotto la riga della chiusura (56) e sopra le frecce; la foto è intera, ≤ 92 % × 86 % dello schermo. */}
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto px-4 pt-14 [touch-action:pinch-zoom] min-[360px]:px-6">
            <FotoShop
              foto={questa.src}
              alt={questa.alt}
              uso="galleria"
              sizes="100vw"
              prima
              trattamento={trattamentoPerSlot(questa.slot)}
              className="w-[min(92vw,86dvh,calc(100dvh-10rem))]"
            />
          </div>

          {mostra && (
            <div className="flex shrink-0 items-center justify-center gap-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
              <button type="button" aria-label={G.precedente} aria-disabled={!haPrecedente} onClick={() => onVai("indietro")} className={CLASSI_BOTTONE}>
                <ChevronLeft aria-hidden="true" className="h-6 w-6" />
              </button>
              <button type="button" aria-label={G.successiva} aria-disabled={!haSuccessivo} onClick={() => onVai("avanti")} className={CLASSI_BOTTONE}>
                <ChevronRight aria-hidden="true" className="h-6 w-6" />
              </button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default Lightbox;
