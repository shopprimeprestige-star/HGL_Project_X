/** ── L'AVVISO «IL PONTE È FERMO» (la fascia in cima alla chat) ──────────────
 *
 *  Commessa 2026-10-29-ponte-whatsapp-baileys, compito T8. Una fascia sottile
 *  sotto l'intestazione della chat, SOLO se qualcosa non va: con il ponte
 *  collegato, o senza ponte, non c'è e la pagina resta quella di sempre.
 *  La regola e le frasi stanno in ./avvisoPonte; la lettura in ./usaStatoPonte.
 *  Non si può chiudere: sparisce da sola quando il ponte riparte.
 *  Il significato non sta nel solo colore: c'è sempre un'icona diversa e la frase.
 *  `role="status"` perché non è un'emergenza della pagina ma un'informazione che
 *  cambia nel tempo. */
import { AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AvvisoPonte, GravitaPonte, VoceScatola } from "./avvisoPonte";
import { useStatoPonte } from "./usaStatoPonte";
import { RicollegaPonte } from "./RicollegaPonte";

const STILE: Record<Exclude<GravitaPonte, "nessuna">, string> = {
  grave: "border-red-200 bg-red-50 text-red-900",
  attenzione: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-border bg-muted text-foreground",
};

/** Solo il disegno: la prova lo mostra con avvisi finti. */
export function FasciaPonte({ avviso, scatola = [] }: { avviso: AvvisoPonte; scatola?: VoceScatola[] }) {
  if (!avviso.mostra || avviso.gravita === "nessuna") return null;
  const Icona = avviso.gravita === "info" ? Info : AlertTriangle;
  return (
    <div
      role="status"
      data-gravita={avviso.gravita}
      className={cn(
        "flex shrink-0 items-start gap-2 border-b px-3 py-2 text-[13px] leading-snug md:px-4",
        STILE[avviso.gravita],
      )}
    >
      <Icona className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-pretty">{avviso.frase}</p>
        {scatola.length > 0 && (
          <details className="mt-1">
            <summary className="cursor-pointer select-none text-[12px] font-medium underline underline-offset-2">
              Scatola nera: cosa sta succedendo
            </summary>
            <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[12px]">
              {scatola.map((v) => (
                <div key={v.etichetta} className="contents">
                  <dt className="opacity-75">{v.etichetta}</dt>
                  <dd className="min-w-0 [overflow-wrap:anywhere]">{v.valore}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
        {avviso.ricollegabile && <RicollegaPonte codiceNuovo={!!avviso.codiceNuovo} />}
      </div>
    </div>
  );
}

export function StatoPonte() {
  //  Una sola lettura al minuto: l'avviso porta con sé anche la scatola nera.
  const avviso = useStatoPonte();
  return <FasciaPonte avviso={avviso} scatola={avviso.scatola} />;
}
