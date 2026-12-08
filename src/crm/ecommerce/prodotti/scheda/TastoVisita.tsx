/** ── «VISITA PAGINA» (scheda/TastoVisita.tsx) ────────────────────────────────
 *  Commessa 2026-11-25-editor-prodotti, E17. Apre la pagina del prodotto in una NUOVA scheda del browser, accanto ad «Anteprima».
 *  · `percorso` (pubblicato + shop aperto, da `indirizzoPubblico`): un vero link `/shop/prodotto/<slug>` con `target="_blank" rel="noopener noreferrer"`.
 *  · altrimenti (bozza, shop chiuso, stato dello shop non letto): l'anteprima con la chiave, preparata dal guscio come per «Anteprima» (`ottieniLink`:
 *    salva, chiede la chiave; nessuna chiamata in più). La scheda si apre SUBITO, vuota, e si riempie dopo: se si aprisse dopo l'attesa il browser potrebbe
 *    bloccarla. Per lo stesso motivo di `noopener`, la nuova scheda perde il suo `opener` prima di andare all'indirizzo.
 *  ⚠️ Nessuna rete qui: salvataggio e chiave le fa il guscio. */
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CLASSI_TASTO } from "./polaris";

export function TastoVisita({
  percorso,
  spento,
  ottieniLink,
  lavora,
  errore,
}: {
  percorso: string | null;
  spento: boolean;
  /** Il link d'anteprima (24 ore) già salvato, o `null` se il guscio ha già detto cosa non va. */
  ottieniLink: () => Promise<string | null>;
  /** Il guscio: una sola operazione alla volta, `occupato` per tutta la durata. */
  lavora: (f: () => Promise<void>) => Promise<void>;
  errore: (testo: string) => void;
}) {
  const icona = <ExternalLink className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />;
  if (percorso)
    return (
      <Button type="button" variant="outline" className={CLASSI_TASTO} asChild>
        <a href={percorso} target="_blank" rel="noopener noreferrer">
          {icona}
          Visita pagina
        </a>
      </Button>
    );
  const visita = () =>
    lavora(async () => {
      const finestra = window.open("", "_blank");
      const url = await ottieniLink();
      if (!url || !finestra) {
        finestra?.close();
        if (url) errore("Il browser ha bloccato la nuova scheda: consentila, oppure usa «Anteprima».");
        return;
      }
      finestra.opener = null;
      finestra.location.href = url;
    });
  return (
    <Button type="button" variant="outline" className={CLASSI_TASTO} disabled={spento} onClick={() => void visita()}>
      {icona}
      Visita pagina
    </Button>
  );
}
