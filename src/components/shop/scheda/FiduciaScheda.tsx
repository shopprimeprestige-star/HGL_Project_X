/** ── FiduciaScheda · E18 · T4 ─────────────────────────────────────────────────────────────────────────────────────
 *  La riga sotto il bottone della scheda (SPEC C-17, C-18, M-4):
 *   · «Venduto da Hair Genius Labs · studio a Roma»: c'è SEMPRE, solo testo (nessuna icona: né scudo, né lucchetto, né sigillo), 14/20 peso 600;
 *   · sotto, UNA voce per riga solo se vera (reso, pagamenti, WhatsApp), 14/20 `#5C646F`, con la sola piccola icona del canale.
 *  Quali voci e in che ordine lo dice `fiduciaScheda` (da `vociFiducia`, che non si tocca); qui nessuna frase. Home e carrello usano ancora
 *  `BloccoFiducia`, che non cambia. Non acquistabile (Invisible Derm): solo «Hair Genius Labs · studio a Roma». */
import { CreditCard, MessageCircle, RotateCcw, type LucideIcon } from "lucide-react";
import type { IdVoceFiducia, VoceFiducia } from "@/shop/cms/vetrina-fiducia";
import { fiduciaScheda } from "@/shop/cms/vetrina-venduto-da";

const ICONE: Partial<Record<IdVoceFiducia, LucideIcon>> = {
  reso: RotateCcw,
  pagamenti: CreditCard,
  whatsapp: MessageCircle,
};

export function FiduciaScheda({
  voci,
  acquistabile = true,
  className = "",
}: {
  voci: readonly VoceFiducia[];
  acquistabile?: boolean;
  className?: string;
}) {
  const { riga, voci: vere } = fiduciaScheda(voci, acquistabile);
  return (
    <div className={className}>
      <p className="text-sm leading-5 font-semibold text-[#0A1430]">{riga}</p>
      {vere.length > 0 && (
        <ul role="list" className="mt-2 flex flex-col gap-2 text-sm leading-5 text-[#5C646F]">
          {vere.map((v) => {
            const Icona = ICONE[v.id];
            return (
              <li key={v.id} className="flex items-start gap-2">
                {Icona && <Icona aria-hidden className="mt-0.5 size-4 shrink-0" />}
                <span>{v.testo}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
