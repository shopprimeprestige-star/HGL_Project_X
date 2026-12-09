/** ── SCHELETRO DELLA SCHEDA (E18 · T7, SPEC C-16, V-27) ───────────────────────────────────────────────────────────
 *  Si vede mentre la rotta carica (dopo i 300 ms dello shop): ha la forma di ciò che arriva, un riquadro 1:1, tre barre (nome 60 %, apertura 90 %, prezzo 30 %)
 *  e il bottone da 56 px. Azzurro tenue che respira piano (`shop-scheletro`, `shop-respiro`: fermi con `prefers-reduced-motion`), mai grigio.
 *  Nessun testo scritto qui: l'annuncio per chi non vede è «Un attimo…» di `testi-shop.ts`. `Scheletro.tsx` (le card della categoria) non si tocca. */
import { TESTI_SHOP } from "@/landing/testi-shop";

const BLOCCO = "shop-scheletro shop-respiro";

export function ScheletroScheda() {
  return (
    <div aria-busy="true" className="mx-auto w-full max-w-7xl px-4 pb-14 min-[360px]:px-6 lg:px-10 lg:pt-10">
      <p role="status" className="sr-only">
        {TESTI_SHOP.microtesti.attesaPagina}
      </p>
      <div aria-hidden="true" className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:items-start lg:gap-x-16">
        <div className={`${BLOCCO} -mx-4 aspect-square min-[360px]:-mx-6 sm:mx-auto sm:w-full sm:max-w-[560px] sm:rounded-[14px] lg:mx-0 lg:max-w-[600px]`} />
        <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-[560px] lg:mx-0 lg:mt-0 lg:max-w-none">
          <div className={`${BLOCCO} h-7 w-3/5 rounded`} />
          <div className={`${BLOCCO} mt-4 h-5 w-[90%] rounded`} />
          <div className={`${BLOCCO} mt-5 h-6 w-[30%] rounded`} />
          <div className={`${BLOCCO} mt-8 h-14 w-full rounded-md`} />
        </div>
      </div>
    </div>
  );
}
