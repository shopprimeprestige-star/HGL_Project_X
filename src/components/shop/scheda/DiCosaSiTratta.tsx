/** ── DiCosaSiTratta · E18 T6a (SPEC C-24) ─────────────────────────────────────
 *  «Di cosa si tratta»: il resto della descrizione breve (dopo il testo di apertura) e «Per chi è: …». I testi li decide `bloccheScheda`
 *  (blocco `diCosaSiTratta`, con `testoApertura`: mai lo stesso testo due volte); qui si disegnano. Senza niente da mostrare non c'è né il titolo né
 *  la sezione (nessun filo orfano). Dove sta (colonna destra sul computer, dopo la fiducia sul telefono) lo decide la pagina.
 *  Le parole stanno in `testi-shop.ts`. */
import { useId } from "react";
import { TESTI_SHOP } from "@/landing/testi-shop";
import { testoPronto } from "@/shop/cms/vetrina-scheda";

const TESTO = "text-base leading-relaxed text-ink-muted";

export function DiCosaSiTratta({
  resto,
  perChi,
}: {
  resto?: string | null;
  perChi?: string | null;
}) {
  const id = useId();
  const T = TESTI_SHOP.schedaNuova;
  const testo = testoPronto(resto) ? resto.trim() : "";
  const chi = testoPronto(perChi) ? perChi.trim() : "";
  if (!testo && !chi) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-xl font-bold tracking-tight text-[#0A1430] md:text-2xl">
        {T.diCosaSiTratta}
      </h2>
      {testo && <p className={`mt-3 whitespace-pre-line ${TESTO}`}>{testo}</p>}
      {chi && (
        <p className={`mt-3 ${TESTO}`}>
          <strong className="font-semibold text-[#0A1430]">{T.perChi}</strong> {chi}
        </p>
      )}
    </section>
  );
}

export default DiCosaSiTratta;
